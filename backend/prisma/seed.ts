import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PRODUCTS = [
  {
    name: 'CapCut Pro',
    slug: 'capcut-pro',
    category: 'Video Editing',
    fulfillmentType: 'account_slot' as const,
    imageUrl: '/images/capcut-pro.png',
    description: [
      'Premium Video Editing',
      'No Watermark',
      'Pro Effects & Filters',
      'Premium Templates',
      'Trending Transitions',
      'Full HD & 4K Export',
      'Perfect for Reels & Shorts',
      'ID & Password Provided (Password Changeable)',
    ].join('\n'),
    plans: [
      { name: '1 Month', durationDays: 30, pricePaisa: 70000, costPaisa: 0 },
    ],
  },
  {
    name: 'Zoom Pro',
    slug: 'zoom-pro',
    category: 'Meetings & Productivity',
    fulfillmentType: 'account_slot' as const,
    imageUrl: '/images/zoom-pro.jpg',
    description: [
      'HD Video Meetings',
      'Up to 100 Participants',
      '10 GB Cloud Storage',
      'Cloud Recording',
      'Extended Meeting Duration',
      'Premium Meeting Features',
    ].join('\n'),
    plans: [
      { name: '1 Month (28 Days)', durationDays: 28, pricePaisa: 60000, costPaisa: 0 },
    ],
  },
  {
    name: 'Apple Music',
    slug: 'apple-music',
    category: 'Music',
    fulfillmentType: 'manual' as const,
    imageUrl: '/images/apple-music.png',
    description: [
      'Validity: 6 Months · Full Warranty*',
      'Activated on Your Email',
      'Ad-free Listening',
      'Personalized Playlists',
      'High-Quality Streaming',
      'Offline Mode',
      'Collaborative Playlists',
    ].join('\n'),
    plans: [
      { name: '6 Months', durationDays: 180, pricePaisa: 69900, costPaisa: 0 },
    ],
  },
  {
    name: 'Adobe Creative Cloud Pro',
    slug: 'adobe-creative-cloud-pro',
    category: 'Design & Software',
    fulfillmentType: 'manual' as const,
    imageUrl: '/images/adobe-creative-cloud.png',
    description: [
      '50+ Adobe Apps (Photoshop, Illustrator, Premiere Pro, After Effects & More)',
      'Official License · Activated on Your Personal Email',
      '1TB Cloud Storage*',
      '4000 AI Generative Fill Credits',
      'Bonus: Adobe Stock Access (Images & Vectors)',
    ].join('\n'),
    plans: [
      { name: '4 Months', durationDays: 120, pricePaisa: 89900, costPaisa: 0 },
    ],
  },
  {
    name: 'Prime Video',
    slug: 'prime-video',
    category: 'Streaming',
    fulfillmentType: 'account_slot' as const,
    imageUrl: '/images/prime-video.png',
    description: null,
    plans: [
      { name: '1 Month', durationDays: 30, pricePaisa: 15000, costPaisa: 0 },
    ],
  },
  {
    name: 'Replit Core',
    slug: 'replit-core',
    category: 'Developer Tools',
    fulfillmentType: 'account_slot' as const,
    imageUrl: '/images/replit-core.png',
    description: [
      'Built for Developers, Students & Indie Hackers',
      '1 Month Access',
      'Full Replit Core Features',
      'Advanced AI Coding Assistance',
      'Faster & More Powerful Workspace',
      'Deploy & Host Projects Easily',
      'Private Repls & Cloud Storage',
      'Priority Access to New Features',
      'Smooth Performance & Zero Setup Hassle',
    ].join('\n'),
    plans: [
      { name: '1 Month Access', durationDays: 30, pricePaisa: 95000, costPaisa: 0 },
    ],
  },
  {
    name: 'Surfshark VPN',
    slug: 'surfshark-vpn',
    category: 'Security & VPN',
    fulfillmentType: 'account_slot' as const,
    imageUrl: '/images/surfshark-vpn.png',
    description: [
      '2 Months Validity',
      'Log in via Code',
    ].join('\n'),
    plans: [
      { name: '2 Months', durationDays: 60, pricePaisa: 37500, costPaisa: 0 },
    ],
  },
  {
    name: 'ChatGPT Plus',
    slug: 'chatgpt-plus',
    category: 'AI Tools',
    fulfillmentType: 'manual' as const,
    imageUrl: '/images/chatgpt-plus.png',
    description: [
      'Validity: 1 Month',
      'Access: On Your Email',
      '25-Day Warranty (Replacement Guaranteed)',
      'Stable Account · Instant Setup',
      'Bulk Orders Welcome (High-Volume Discounts)',
    ].join('\n'),
    plans: [
      { name: '1 Month', durationDays: 30, pricePaisa: 200000, costPaisa: 0 },
    ],
  },
  {
    name: 'Netflix 4K',
    slug: 'netflix-4k',
    category: 'Streaming',
    fulfillmentType: 'account_slot' as const,
    imageUrl: '/images/netflix-4k.png',
    description: [
      'Shared Profile Access',
      'Full 4K UHD Video Quality',
    ].join('\n'),
    plans: [
      { name: '1 Month (Shared)', durationDays: 30, pricePaisa: 35000, costPaisa: 0 },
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

  const keepSlugs = PRODUCTS.map((p) => p.slug);

  // Remove any orders tied to old removed products so foreign keys never block cleanup
  await prisma.order.deleteMany({
    where: {
      items: {
        some: {
          plan: { product: { slug: { notIn: keepSlugs } } },
        },
      },
    },
  });

  // Remove all previous products
  await prisma.product.deleteMany({
    where: { slug: { notIn: keepSlugs } },
  });

  for (const p of PRODUCTS) {
    const existing = await prisma.product.findUnique({
      where: { slug: p.slug },
      include: { plans: true },
    });

    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: p.name,
          category: p.category,
          fulfillmentType: p.fulfillmentType,
          description: p.description,
          imageUrl: p.imageUrl,
          isActive: true,
        },
      });
      if (existing.plans.length === 0) {
        await prisma.plan.createMany({
          data: p.plans.map((pl) => ({ ...pl, productId: existing.id })),
        });
      }
      continue;
    }

    await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        category: p.category,
        fulfillmentType: p.fulfillmentType,
        description: p.description,
        imageUrl: p.imageUrl,
        plans: { create: p.plans },
      },
    });
  }

  console.log('Seeded 9 products + admin@ottp.np');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
