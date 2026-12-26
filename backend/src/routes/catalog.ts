import { Router } from 'express';
import { prisma } from '../lib/prisma';

const router = Router();

router.get('/products', async (_req, res) => {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: {
      plans: {
        orderBy: { pricePaisa: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ products });
});

router.post('/visit', async (req, res) => {
  const { visitorId, path } = req.body as { visitorId?: string; path?: string };
  const vid = typeof visitorId === 'string' ? visitorId.trim().slice(0, 64) : '';
  const cleanPath = typeof path === 'string' && path.startsWith('/') ? path.slice(0, 120) : '/';
  if (!vid) return res.status(400).json({ error: 'visitorId required' });
  await prisma.siteVisit.create({ data: { visitorId: vid, path: cleanPath } });
  res.status(204).end();
});

export default router;

