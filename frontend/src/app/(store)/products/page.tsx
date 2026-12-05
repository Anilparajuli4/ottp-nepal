import { fetchServerCatalog } from '@/lib/api';
import { Product } from '@/components/ProductCard';
import { ProductsClient } from '@/components/ProductsClient';

export const revalidate = 60;

export default async function ProductsPage() {
  const products = await fetchServerCatalog<Product>();
  return <ProductsClient initialProducts={products} />;
}
