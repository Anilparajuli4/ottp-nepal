import { Router } from 'express';
import crypto from 'crypto';
import multer from 'multer';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { uploadBufferToCloudinary } from '../lib/cloudinary';
import { decryptPayload } from '../lib/crypto';
import { generateOrderQr } from '../lib/qr';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.use(requireAuth);

interface OrderInputItem {
  planId: string;
  quantity?: number;
  customerTargetEmail?: string;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function resolveOrderItems(input: {
  planId?: string;
  customerTargetEmail?: string;
  items?: OrderInputItem[];
}) {
  const requestedItems: OrderInputItem[] =
    Array.isArray(input.items) && input.items.length > 0
      ? input.items
      : input.planId
        ? [{ planId: input.planId, quantity: 1, customerTargetEmail: input.customerTargetEmail }]
        : [];

  if (requestedItems.length === 0) {
    throw new HttpError(400, 'At least one item is required');
  }

  const planIds = [...new Set(requestedItems.map((i) => i.planId))];
  const plans = await prisma.plan.findMany({
    where: { id: { in: planIds } },
    include: { product: true },
  });
  const planMap = new Map(plans.map((p) => [p.id, p]));

  const orderItemsData: Array<{ planId: string; customerTargetEmail: string | null }> = [];
  const normalizedItems: Array<{ planId: string; quantity: number; customerTargetEmail?: string }> = [];
  let totalPaisa = 0;

  for (const entry of requestedItems) {
    const plan = planMap.get(entry.planId);
    if (!plan || !plan.product.isActive) {
      throw new HttpError(404, `Plan not found: ${entry.planId}`);
    }
    const qty = Math.max(1, Math.min(20, Number(entry.quantity) || 1));
    const targetEmail = entry.customerTargetEmail?.trim() || undefined;
    if (plan.product.fulfillmentType === 'manual' && !targetEmail) {
      throw new HttpError(400, `Target email required for ${plan.product.name}`);
    }
    totalPaisa += plan.pricePaisa * qty;
    normalizedItems.push({
      planId: plan.id,
      quantity: qty,
      ...(targetEmail ? { customerTargetEmail: targetEmail } : {}),
    });
    for (let i = 0; i < qty; i++) {
      orderItemsData.push({
        planId: plan.id,
        customerTargetEmail: targetEmail || null,
      });
    }
  }

  return { totalPaisa, orderItemsData, normalizedItems };
}

// Step 1: Validate items & generate QR preview WITHOUT creating an order in DB
router.post('/prepare-qr', async (req, res) => {
  try {
    const { totalPaisa, normalizedItems } = await resolveOrderItems(
      req.body as { planId?: string; customerTargetEmail?: string; items?: OrderInputItem[] }
    );
    const remarksCode = `SP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const { qrImageUrl, qrMode, qrLabel, qrOptions } = await generateOrderQr(totalPaisa, remarksCode);

    res.json({
      order: { remarksCode, totalPaisa },
      items: normalizedItems,
      qrImageUrl,
      qrMode,
      qrLabel,
      qrOptions,
    });
  } catch (err: unknown) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    throw err;
  }
});

// Step 2: Create order + payment ONLY when customer submits Transaction ID & screenshot
router.post('/submit', upload.single('receipt'), async (req, res) => {
  const { gatewayRefId, remarksCode, itemsJson, gateway } = req.body as {
    gatewayRefId?: string;
    remarksCode?: string;
    itemsJson?: string;
    gateway?: string;
  };
  const validGateway = gateway === 'khalti' || gateway === 'esewa' ? gateway : 'manual_qr';

  if (!gatewayRefId?.trim()) {
    return res.status(400).json({ error: 'Transaction / Reference ID is required' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'Payment screenshot is required' });
  }

  const existingRef = await prisma.payment.findUnique({
    where: { gatewayRefId: gatewayRefId.trim() },
    select: { id: true },
  });
  if (existingRef) {
    return res.status(409).json({ error: 'This Transaction ID has already been submitted' });
  }

  let parsedItems: OrderInputItem[] = [];
  try {
    parsedItems = itemsJson ? (JSON.parse(itemsJson) as OrderInputItem[]) : [];
  } catch {
    return res.status(400).json({ error: 'Invalid order items payload' });
  }

  let resolved: Awaited<ReturnType<typeof resolveOrderItems>>;
  try {
    resolved = await resolveOrderItems({ items: parsedItems });
  } catch (err: unknown) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    throw err;
  }

  const receiptUrl = await uploadBufferToCloudinary(req.file.buffer, 'ottp/receipts');
  const requestedCode = remarksCode?.trim().toUpperCase();
  const codeExists = requestedCode
    ? await prisma.order.findUnique({ where: { remarksCode: requestedCode }, select: { id: true } })
    : null;
  const finalRemarksCode =
    requestedCode && !codeExists
      ? requestedCode
      : `SP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  try {
    const order = await prisma.order.create({
      data: {
        userId: req.user!.id,
        remarksCode: finalRemarksCode,
        status: 'pending_verification',
        totalPaisa: resolved.totalPaisa,
        items: { create: resolved.orderItemsData },
        payments: {
          create: {
            gateway: validGateway,
            gatewayRefId: gatewayRefId.trim(),
            receiptUrl,
            amountPaisa: resolved.totalPaisa,
            status: 'pending',
          },
        },
      },
      include: {
        items: { include: { plan: { include: { product: true } } } },
        payments: true,
      },
    });

    return res.status(201).json({ order, payment: order.payments[0] });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002') {
      return res.status(409).json({ error: 'This Transaction ID has already been submitted' });
    }
    throw err;
  }
});

// Keep legacy endpoint for re-submitting proof on an existing rejected order
router.post('/:id/payment-proof', upload.single('receipt'), async (req, res) => {
  const orderId = String(req.params.id);
  const { gatewayRefId } = req.body as { gatewayRefId?: string };

  if (!gatewayRefId?.trim()) {
    return res.status(400).json({ error: 'Transaction / Reference ID is required' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'Payment screenshot is required' });
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.userId !== req.user!.id) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (order.status !== 'rejected') {
    return res.status(400).json({ error: `Cannot submit proof for order in ${order.status} state` });
  }

  const receiptUrl = await uploadBufferToCloudinary(req.file.buffer, 'ottp/receipts');

  try {
    const [payment, updatedOrder] = await prisma.$transaction([
      prisma.payment.create({
        data: {
          orderId: order.id,
          gateway: 'manual_qr',
          gatewayRefId: gatewayRefId.trim(),
          receiptUrl,
          amountPaisa: order.totalPaisa,
          status: 'pending',
        },
      }),
      prisma.order.update({
        where: { id: order.id },
        data: { status: 'pending_verification' },
      }),
    ]);

    return res.status(201).json({ payment, order: updatedOrder });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002') {
      return res.status(409).json({ error: 'This Transaction ID has already been submitted' });
    }
    throw err;
  }
});

router.get('/mine', async (req, res) => {
  const orders = await prisma.order.findMany({
    where: {
      userId: req.user!.id,
      status: { not: 'pending_payment' },
    },
    include: {
      items: { include: { plan: { include: { product: true } } } },
      payments: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ orders });
});

router.get('/items/:itemId/credentials', async (req, res) => {
  const itemId = String(req.params.itemId);
  const item = await prisma.orderItem.findUnique({
    where: { id: itemId },
    include: { order: true, inventoryItem: true },
  });

  if (!item || item.order.userId !== req.user!.id) {
    return res.status(404).json({ error: 'Subscription item not found' });
  }
  if (item.order.status !== 'fulfilled') {
    return res.status(400).json({ error: 'Credentials not yet available' });
  }

  const credentials = item.inventoryItem
    ? decryptPayload(item.inventoryItem.encryptedPayload)
    : { targetEmail: item.customerTargetEmail, note: item.adminNote || 'Activated on your email' };

  res.json({
    credentials,
    assignedSlot: item.assignedSlot,
    startsAt: item.startsAt,
    endsAt: item.endsAt,
  });
});

export default router;
