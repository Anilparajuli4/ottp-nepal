'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Plan, Product, ProductCard } from '@/components/ProductCard';
import { BuyNowModal } from '@/components/BuyNowModal';

export function ProductsClient({ initialProducts }: { initialProducts: Product[] }) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(initialProducts.length === 0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState<'default' | 'low' | 'high'>('default');
  const [checkout, setCheckout] = useState<{ product: Product; plan: Plan } | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const initialCat = new URLSearchParams(window.location.search).get('category');
    if (initialCat) setCategory(initialCat);
    apiFetch<{ products: Product[] }>('/api/catalog/products')
      .then((d) => setProducts(d.products))
      .catch((e) => {
        if (products.length === 0) setMessage(e.message);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category)))];

  const visible = products
    .filter((p) => (category === 'All' ? true : p.category === category))
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase().trim()))
    .sort((a, b) => {
      const pa = a.plans[0]?.pricePaisa ?? 0;
      const pb = b.plans[0]?.pricePaisa ?? 0;
      if (sort === 'low') return pa - pb;
      if (sort === 'high') return pb - pa;
      return 0;
    });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#172554]">All Products</h1>
        <p className="mt-1 text-sm text-slate-500">
          Streaming, AI tools, music &amp; software subscriptions priced in NPR.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E6F5] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? 'bg-[#0B5CFF] text-white shadow-xs'
                  : 'bg-[#F5F7FF] text-[#0F172A] hover:bg-[#E2E8F8]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="search"
            placeholder="Search catalog..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-3 py-1.5 text-xs text-[#172554] focus:border-[#3F51A8] focus:bg-white focus:outline-none sm:w-52"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'default' | 'low' | 'high')}
            className="rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-2.5 py-1.5 text-xs font-medium text-[#172554] focus:border-[#3F51A8] focus:bg-white focus:outline-none"
          >
            <option value="default">Sort: Featured</option>
            <option value="low">Price: Low to High</option>
            <option value="high">Price: High to Low</option>
          </select>
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {message}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading products...</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-slate-500">No matching products found.</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onBuyNow={(prod, plan) => setCheckout({ product: prod, plan })}
            />
          ))}
        </div>
      )}

      <BuyNowModal
        target={checkout}
        onClose={() => setCheckout(null)}
        onSuccess={(msg) => setMessage(msg)}
      />
    </div>
  );
}

