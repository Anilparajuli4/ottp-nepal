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

export default router;

