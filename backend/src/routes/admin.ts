import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma';
import { encryptPayload } from '../lib/crypto';
import { uploadBufferToCloudinary } from '../lib/cloudinary';
import { requireAdmin, requireAuth } from '../middleware/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } });

router.use(requireAuth, requireAdmin);

// Financials & Overview
router.get('/overview', async (_req, res) => {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    verifiedPayments,
    pendingAgg,
    fulfilledOrdersCount,
    activeSubscriptionsCount,
    customersCount,
    plans,
    recentPayments,
    todayVisitGroups,
    monthVisitGroups,
    totalVisitGroups,
    totalPageViews,
  ] =
    await Promise.all([
      prisma.payment.findMany({
        where: { status: 'verified' },
        select: {
          amountPaisa: true,
          createdAt: true,
          order: {
            select: {
              items: { select: { plan: { select: { costPaisa: true } } } },
            },
          },
        },
      }),
      prisma.payment.aggregate({
        where: { status: 'pending' },
        _sum: { amountPaisa: true },
        _count: true,
      }),
      prisma.order.count({ where: { status: 'fulfilled' } }),
      prisma.orderItem.count({
        where: { status: 'active', endsAt: { gt: now } },
      }),
      prisma.user.count({ where: { role: 'customer' } }),
      prisma.plan.findMany({
        include: {
          product: { select: { name: true, fulfillmentType: true, isActive: true } },
          inventoryItems: {
            where: { status: 'available' },
            select: { maxSlots: true, usedSlots: true },
          },
        },
      }),
      prisma.payment.findMany({
        take: 15,
        orderBy: { createdAt: 'desc' },
        include: {
          order: {
            select: {
              remarksCode: true,
              status: true,
              user: { select: { email: true } },
            },
          },
        },
      }),
      prisma.siteVisit.groupBy({ by: ['visitorId'], where: { createdAt: { gte: startOfDay } } }),
      prisma.siteVisit.groupBy({ by: ['visitorId'], where: { createdAt: { gte: startOfMonth } } }),
      prisma.siteVisit.groupBy({ by: ['visitorId'] }),
      prisma.siteVisit.count(),
    ]);

  let totalRevenuePaisa = 0;
  let todayRevenuePaisa = 0;
  let monthRevenuePaisa = 0;
  let estimatedCostPaisa = 0;

  for (const p of verifiedPayments) {
    totalRevenuePaisa += p.amountPaisa;
    if (p.createdAt >= startOfDay) todayRevenuePaisa += p.amountPaisa;
    if (p.createdAt >= startOfMonth) monthRevenuePaisa += p.amountPaisa;
    for (const item of p.order.items) {
      estimatedCostPaisa += item.plan.costPaisa;
    }
  }

  const lowStockPlans = plans
    .filter((pl) => pl.product.isActive && pl.product.fulfillmentType !== 'manual')
    .map((pl) => {
      const availableSlots = pl.inventoryItems.reduce(
        (sum, inv) => sum + Math.max(0, inv.maxSlots - inv.usedSlots),
        0
      );
      return {
        planId: pl.id,
        productName: pl.product.name,
        planName: pl.name,
        availableSlots,
      };
    })
    .filter((pl) => pl.availableSlots < 3);

  res.json({
    metrics: {
      totalRevenuePaisa,
      todayRevenuePaisa,
      monthRevenuePaisa,
      estimatedCostPaisa,
      netProfitPaisa: totalRevenuePaisa - estimatedCostPaisa,
      pendingVerificationPaisa: pendingAgg._sum.amountPaisa ?? 0,
      pendingCount: pendingAgg._count,
      fulfilledOrdersCount,
      activeSubscriptionsCount,
      customersCount,
      todayVisitors: todayVisitGroups.length,
      monthVisitors: monthVisitGroups.length,
      totalVisitors: totalVisitGroups.length,
      totalPageViews,
    },
    lowStockPlans,
    recentPayments,
  });
});

// Pending QR Payments
router.get('/payments/pending', async (_req, res) => {
  const payments = await prisma.payment.findMany({
    where: { status: 'pending' },
    include: {
      order: {
        include: {
          user: { select: { id: true, email: true, phone: true } },
          items: { include: { plan: { include: { product: true } } } },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ payments });
});

async function assignInventorySlot(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  item: { id: string; planId: string; plan: { durationDays: number } },
  now: Date
): Promise<boolean> {
  const rows = await tx.$queryRaw<
    Array<{ id: string; usedSlots: number; maxSlots: number }>
  >`
    SELECT id, "usedSlots", "maxSlots"
    FROM "InventoryItem"
    WHERE "planId" = ${item.planId}
      AND "usedSlots" < "maxSlots"
      AND status = 'available'
    ORDER BY "createdAt" ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  `;

  if (rows.length === 0) return false;

  const inv = rows[0];
  const nextUsed = inv.usedSlots + 1;
  await tx.inventoryItem.update({
    where: { id: inv.id },
    data: {
      usedSlots: nextUsed,
      status: nextUsed >= inv.maxSlots ? 'exhausted' : 'available',
    },
  });

  const endsAt = new Date(now.getTime() + item.plan.durationDays * 86400_000);
  await tx.orderItem.update({
    where: { id: item.id },
    data: {
      inventoryItemId: inv.id,
      assignedSlot: nextUsed,
      startsAt: now,
      endsAt,
    },
  });

  return true;
}

router.post('/payments/:paymentId/verify', async (req, res) => {
  const paymentId = String(req.params.paymentId);
  const { action, rejectionReason } = req.body as {
    action?: 'approve' | 'reject';
    rejectionReason?: string;
  };

  if (action !== 'approve' && action !== 'reject') {
    return res.status(400).json({ error: 'action must be approve or reject' });
  }

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        order: {
          include: {
            items: { include: { plan: { include: { product: true } } } },
          },
        },
      },
    });

    if (!payment || payment.status !== 'pending') {
      return { status: 404 as const, body: { error: 'Pending payment not found' } };
    }

    if (action === 'reject') {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'rejected',
          rejectionReason: rejectionReason || 'Payment not verified',
          verifiedByAdminId: req.user?.id ?? null,
        },
      });
      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: 'rejected' },
      });
      return { status: 200 as const, body: { status: 'rejected' } };
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: 'verified', verifiedByAdminId: req.user?.id ?? null },
    });

    let allFulfilled = true;
    const now = new Date();

    for (const item of payment.order.items) {
      if (item.plan.product.fulfillmentType === 'manual') {
        allFulfilled = false;
        continue;
      }

      const assigned = await assignInventorySlot(tx, item, now);
      if (!assigned) {
        allFulfilled = false;
      }
    }

    const orderStatus = allFulfilled ? 'fulfilled' : 'paid_pending_stock';
    await tx.order.update({
      where: { id: payment.orderId },
      data: { status: orderStatus },
    });

    return { status: 200 as const, body: { status: orderStatus } };
  });

  res.status(result.status).json(result.body);
});

// Orders & Manual Fulfillment
router.get('/orders', async (_req, res) => {
  const orders = await prisma.order.findMany({
    where: { status: { not: 'pending_payment' } },
    take: 50,
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { email: true, phone: true } },
      items: { include: { plan: { include: { product: true } } } },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });
  res.json({ orders });
});

router.post('/orders/items/:itemId/fulfill-manual', async (req, res) => {
  const itemId = String(req.params.itemId);
  const { adminNote, email, password, pin, maxSlots, useStock } = req.body as {
    adminNote?: string;
    email?: string;
    password?: string;
    pin?: string;
    maxSlots?: number;
    useStock?: boolean;
  };

  const item = await prisma.orderItem.findUnique({
    where: { id: itemId },
    include: { plan: { include: { product: true } }, order: { include: { items: true } } },
  });
  if (!item) return res.status(404).json({ error: 'Order item not found' });

  const now = new Date();
  const endsAt = new Date(now.getTime() + item.plan.durationDays * 86400_000);

  if (item.plan.product.fulfillmentType !== 'manual' && !useStock) {
    if (!email?.trim() || !password?.trim()) {
      return res.status(400).json({ error: 'Enter account email and password, or click Use Stock' });
    }
  }

  const out = await prisma.$transaction(async (tx) => {
    if (useStock) {
      const assigned = await assignInventorySlot(tx, item, now);
      if (!assigned) {
        return { status: 409 as const, body: { error: 'No available stock in Inventory for this plan' } };
      }
    } else if (email?.trim() && password?.trim()) {
      const totalSlots = Math.max(1, Number(maxSlots) || 1);
      const inv = await tx.inventoryItem.create({
        data: {
          planId: item.planId,
          encryptedPayload: encryptPayload({
            email: email.trim(),
            password: password.trim(),
            ...(pin?.trim() ? { pin: pin.trim() } : {}),
          }),
          maxSlots: totalSlots,
          usedSlots: 1,
          status: totalSlots <= 1 ? 'exhausted' : 'available',
        },
      });
      await tx.orderItem.update({
        where: { id: item.id },
        data: {
          inventoryItemId: inv.id,
          assignedSlot: 1,
          startsAt: now,
          endsAt,
        },
      });
    } else {
      await tx.orderItem.update({
        where: { id: item.id },
        data: {
          startsAt: now,
          endsAt,
          adminNote: adminNote?.trim() || 'Activated by admin',
        },
      });
    }

    const siblings = await tx.orderItem.findMany({ where: { orderId: item.orderId } });
    const allReady = siblings.every((s) => s.id === item.id || s.startsAt !== null);
    if (allReady) {
      await tx.order.update({
        where: { id: item.orderId },
        data: { status: 'fulfilled' },
      });
    }
    return { status: 200 as const, body: { ok: true } };
  });

  res.status(out.status).json(out.body);
});

// Products & Plans CRUD
router.get('/products', async (_req, res) => {
  const products = await prisma.product.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      plans: {
        orderBy: { pricePaisa: 'asc' },
        include: {
          inventoryItems: {
            where: { status: 'available' },
            select: { maxSlots: true, usedSlots: true },
          },
        },
      },
    },
  });

  const formatted = products.map((p) => ({
    ...p,
    plans: p.plans.map((pl) => ({
      id: pl.id,
      productId: pl.productId,
      name: pl.name,
      durationDays: pl.durationDays,
      pricePaisa: pl.pricePaisa,
      costPaisa: pl.costPaisa,
      availableSlots: pl.inventoryItems.reduce(
        (sum, inv) => sum + Math.max(0, inv.maxSlots - inv.usedSlots),
        0
      ),
    })),
  }));

  res.json({ products: formatted });
});

router.post('/products', upload.single('image'), async (req, res) => {
  const { name, slug, category, fulfillmentType, description, plansJson, initialStockJson } = req.body as {
    name?: string;
    slug?: string;
    category?: string;
    fulfillmentType?: 'key' | 'account_slot' | 'manual';
    description?: string;
    plansJson?: string;
    initialStockJson?: string;
  };
  if (!name?.trim() || !slug?.trim() || !category?.trim() || !fulfillmentType) {
    return res.status(400).json({ error: 'Product name, slug, category, and fulfillment type are required' });
  }

  const cleanSlug = slug.toLowerCase().trim();
  const existingSlug = await prisma.product.findUnique({ where: { slug: cleanSlug } });
  if (existingSlug) {
    return res.status(409).json({ error: `A product with slug "${cleanSlug}" already exists. Use a different slug.` });
  }

  const imageUrl = req.file
    ? await uploadBufferToCloudinary(req.file.buffer, 'ottp/products')
    : null;

  const plans = plansJson
    ? (JSON.parse(plansJson) as Array<{
        name: string;
        durationDays: number;
        pricePaisa: number;
        costPaisa?: number;
      }>)
    : [];

  for (const pl of plans) {
    if (!pl.name?.trim() || Number(pl.durationDays) <= 0 || Number(pl.pricePaisa) <= 0) {
      return res.status(400).json({ error: 'Plan name, duration (> 0 days), and selling price (> 0) are required' });
    }
  }

  const initialStock = initialStockJson
    ? (JSON.parse(initialStockJson) as {
        maxSlots?: number;
        items?: Array<Record<string, unknown>>;
      })
    : null;

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        name: name.trim(),
        slug: cleanSlug,
        category: category.trim(),
        fulfillmentType,
        description: description?.trim() || null,
        imageUrl,
        plans: {
          create: plans.map((pl) => ({
            name: pl.name,
            durationDays: Number(pl.durationDays),
            pricePaisa: Number(pl.pricePaisa),
            costPaisa: Number(pl.costPaisa ?? 0),
          })),
        },
      },
      include: { plans: true },
    });

    const firstPlanId = created.plans[0]?.id;
    if (firstPlanId && initialStock?.items?.length) {
      await tx.inventoryItem.createMany({
        data: initialStock.items.map((payload) => ({
          planId: firstPlanId,
          encryptedPayload: encryptPayload(payload),
          maxSlots: Number(initialStock.maxSlots) || 1,
        })),
      });
    }

    return created;
  });

  res.status(201).json({ product });
});

router.patch('/products/:id', upload.single('image'), async (req, res) => {
  const id = String(req.params.id);
  const { name, category, fulfillmentType, description, isActive } = req.body as {
    name?: string;
    category?: string;
    fulfillmentType?: 'key' | 'account_slot' | 'manual';
    description?: string;
    isActive?: string | boolean;
  };

  const imageUrl = req.file
    ? await uploadBufferToCloudinary(req.file.buffer, 'ottp/products')
    : undefined;

  const product = await prisma.product.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(fulfillmentType !== undefined ? { fulfillmentType } : {}),
      ...(description !== undefined ? { description: description.trim() || null } : {}),
      ...(isActive !== undefined ? { isActive: isActive === true || isActive === 'true' } : {}),
      ...(imageUrl !== undefined ? { imageUrl } : {}),
    },
    include: { plans: true },
  });

  res.json({ product });
});

router.post('/products/:id/plans', async (req, res) => {
  const productId = String(req.params.id);
  const { name, durationDays, pricePaisa, costPaisa } = req.body as {
    name?: string;
    durationDays?: number;
    pricePaisa?: number;
    costPaisa?: number;
  };
  if (!name || !durationDays || !pricePaisa) {
    return res.status(400).json({ error: 'name, durationDays, and pricePaisa are required' });
  }
  const plan = await prisma.plan.create({
    data: {
      productId,
      name,
      durationDays: Number(durationDays),
      pricePaisa: Number(pricePaisa),
      costPaisa: Number(costPaisa ?? 0),
    },
  });
  res.status(201).json({ plan });
});

router.patch('/plans/:planId', async (req, res) => {
  const planId = String(req.params.planId);
  const { name, durationDays, pricePaisa, costPaisa } = req.body as {
    name?: string;
    durationDays?: number;
    pricePaisa?: number;
    costPaisa?: number;
  };
  const plan = await prisma.plan.update({
    where: { id: planId },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(durationDays !== undefined ? { durationDays: Number(durationDays) } : {}),
      ...(pricePaisa !== undefined ? { pricePaisa: Number(pricePaisa) } : {}),
      ...(costPaisa !== undefined ? { costPaisa: Number(costPaisa) } : {}),
    },
  });
  res.json({ plan });
});

router.delete('/plans/:planId', async (req, res) => {
  const planId = String(req.params.planId);
  const usedCount = await prisma.orderItem.count({ where: { planId } });
  if (usedCount > 0) {
    return res.status(409).json({ error: 'Cannot delete plan that already has orders' });
  }
  await prisma.plan.delete({ where: { id: planId } });
  res.json({ ok: true });
});

// Inventory Stock Management
router.get('/inventory', async (_req, res) => {
  const items = await prisma.inventoryItem.findMany({
    take: 100,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      maxSlots: true,
      usedSlots: true,
      status: true,
      createdAt: true,
      plan: {
        select: {
          id: true,
          name: true,
          product: { select: { name: true } },
        },
      },
    },
  });
  res.json({ items });
});

router.post('/inventory', async (req, res) => {
  const { planId, payload, maxSlots } = req.body as {
    planId?: string;
    payload?: Record<string, unknown>;
    maxSlots?: number;
  };
  if (!planId || !payload) {
    return res.status(400).json({ error: 'planId and payload are required' });
  }
  const hasKey = typeof payload.key === 'string' && payload.key.trim().length > 0;
  const hasCreds =
    typeof payload.email === 'string' &&
    payload.email.trim().length > 0 &&
    typeof payload.password === 'string' &&
    payload.password.trim().length > 0;
  if (!hasKey && !hasCreds) {
    return res.status(400).json({ error: 'Enter either a license key or both account email and password' });
  }
  if (Number(maxSlots) < 1) {
    return res.status(400).json({ error: 'Max slots must be at least 1' });
  }

  const item = await prisma.inventoryItem.create({
    data: {
      planId,
      encryptedPayload: encryptPayload(payload),
      maxSlots: Number(maxSlots) || 1,
    },
  });

  res.status(201).json({ id: item.id, planId: item.planId, maxSlots: item.maxSlots });
});

router.patch('/inventory/:id', async (req, res) => {
  const id = String(req.params.id);
  const { status } = req.body as { status?: 'available' | 'exhausted' | 'flagged' };
  if (!status) return res.status(400).json({ error: 'status is required' });
  const item = await prisma.inventoryItem.update({
    where: { id },
    data: { status },
    select: { id: true, status: true },
  });
  res.json({ item });
});

// Customers List
router.get('/customers', async (_req, res) => {
  const users = await prisma.user.findMany({
    where: { role: 'customer' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      phone: true,
      createdAt: true,
      orders: {
        select: {
          status: true,
          totalPaisa: true,
        },
      },
    },
  });

  const customers = users.map((u) => ({
    id: u.id,
    email: u.email,
    phone: u.phone,
    createdAt: u.createdAt,
    orderCount: u.orders.length,
    totalSpentPaisa: u.orders
      .filter((o) => o.status === 'fulfilled' || o.status === 'paid_pending_stock')
      .reduce((sum, o) => sum + o.totalPaisa, 0),
  }));

  res.json({ customers });
});

export default router;
