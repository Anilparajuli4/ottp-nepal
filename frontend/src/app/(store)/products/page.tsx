import type { Metadata } from 'next';
import { fetchServerCatalog } from '@/lib/api';
import { Product } from '@/components/ProductCard';
import { ProductsClient } from '@/components/ProductsClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'All Products & NPR Plans',
  description:
    'Browse all verified OTT, AI, and SaaS subscriptions on SubPasal Nepal. Pay in NPR with Khalti or eSewa QR.',
  alternates: { canonical: '/products' },
};

export default async function ProductsPage() {
  const products = await fetchServerCatalog<Product>();
  return <ProductsClient initialProducts={products} />;
}
