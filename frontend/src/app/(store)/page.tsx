import { fetchServerCatalog } from '@/lib/api';
import { Product } from '@/components/ProductCard';
import { StoreHomeClient } from '@/components/StoreHomeClient';

export const revalidate = 60;

export default async function StorePage() {
  const products = await fetchServerCatalog<Product>();
  return <StoreHomeClient initialProducts={products} />;
}
