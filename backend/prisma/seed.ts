import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PRODUCTS = [
  {
    name: 'Netflix 4K UHD',
    slug: 'netflix-4k',
    category: 'Streaming',
    fulfillmentType: 'account_slot' as const,
    imageUrl: '/images/netflix-4k.jpg',
    plans: [
      { name: '1 Month (1 Profile)', durationDays: 30, pricePaisa: 45000, costPaisa: 30000 },
      { name: '3 Months (1 Profile)', durationDays: 90, pricePaisa: 125000, costPaisa: 85000 },
      { name: '1 Month (Private 5-Screen)', durationDays: 30, pricePaisa: 185000, costPaisa: 145000 },
    ],
  },
  {
    name: 'ChatGPT Plus',
    slug: 'chatgpt-plus',
    category: 'AI Tools',
    fulfillmentType: 'manual' as const,
    imageUrl: '/images/chatgpt-plus.jpg',
    plans: [
      { name: '1 Month (Own Email)', durationDays: 30, pricePaisa: 295000, costPaisa: 265000 },
      { name: '1 Month (Shared)', durationDays: 30, pricePaisa: 85000, costPaisa: 50000 },
    ],
  },
  {
    name: 'Amazon Prime Video',
    slug: 'amazon-prime',
    category: 'Streaming',
    fulfillmentType: 'account_slot' as const,
    imageUrl: '/images/amazon-prime.jpg',
    plans: [
      { name: '1 Month (1 Screen)', durationDays: 30, pricePaisa: 25000, costPaisa: 15000 },
      { name: '6 Months (Private)', durationDays: 180, pricePaisa: 140000, costPaisa: 95000 },
    ],
  },
  {
    name: 'Spotify Premium',
    slug: 'spotify-premium',
    category: 'Music',
    fulfillmentType: 'manual' as const,
    imageUrl: '/images/spotify-premium.jpg',
    plans: [
      { name: '3 Months (Individual)', durationDays: 90, pricePaisa: 75000, costPaisa: 50000 },
      { name: '1 Year (Individual)', durationDays: 365, pricePaisa: 240000, costPaisa: 170000 },
    ],
  },
  {
    name: 'Canva Pro',
    slug: 'canva-pro',
    category: 'Design & Software',
    fulfillmentType: 'manual' as const,
    imageUrl: '/images/canva-pro.jpg',
    plans: [
      { name: '1 Year (Edu/Team Invite)', durationDays: 365, pricePaisa: 55000, costPaisa: 20000 },
    ],
  },
  {
    name: 'Microsoft 365 + 1TB OneDrive',
    slug: 'microsoft-365',
    category: 'Design & Software',
    fulfillmentType: 'key' as const,
    imageUrl: '/images/microsoft-365.jpg',
    plans: [
      { name: '1 Year License Key', durationDays: 365, pricePaisa: 195000, costPaisa: 135000 },
    ],
  },
];

async function main() {
  const adminHash = await bcrypt.hash('admin123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@ottp.np' },
    update: {},
    create: {
      email: 'admin@ottp.np',
      phone: '+977-9800000000',
      passwordHash: adminHash,
      role: 'admin',
    },
  });

  for (const p of PRODUCTS) {
    const existing = await prisma.product.findUnique({ where: { slug: p.slug } });
    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: { imageUrl: p.imageUrl },
      });
      continue;
    }
    await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        category: p.category,
        fulfillmentType: p.fulfillmentType,
        imageUrl: p.imageUrl,
        plans: { create: p.plans },
      },
    });
  }

  console.log('Seeded products with images and admin@ottp.np');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
