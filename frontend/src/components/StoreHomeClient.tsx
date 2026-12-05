'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Plan, Product, ProductCard } from '@/components/ProductCard';
import { BuyNowModal } from '@/components/BuyNowModal';

export function StoreHomeClient({ initialProducts }: { initialProducts: Product[] }) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(initialProducts.length === 0);
  const [activeCategory, setActiveCategory] = useState('All');
  const [checkout, setCheckout] = useState<{ product: Product; plan: Plan } | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    apiFetch<{ products: Product[] }>('/api/catalog/products')
      .then((d) => setProducts(d.products))
      .catch((e) => {
        if (products.length === 0) setMessage(e.message);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category)))];
  const filtered = activeCategory === 'All' ? products : products.filter((p) => p.category === activeCategory);

  return (
    <div className="space-y-12 pb-8">
      {/* Clean Top Bar */}
      <section className="border-b border-[#DCE3F7] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              SubPasal — Digital subscriptions in Nepal
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Pay in NPR with Khalti or eSewa QR — fast delivery &amp; full warranty.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#5C2D91] px-2.5 py-1 text-[11px] font-semibold text-white">
              Khalti
            </span>
            <span className="rounded-md bg-[#60BB46] px-2.5 py-1 text-[11px] font-semibold text-white">
              eSewa
            </span>
            <Link
              href="/products"
              className="rounded-lg bg-[#0B5CFF] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#094AD4]"
            >
              All products ({products.length || '...'})
            </Link>
          </div>
        </div>
      </section>

      {message && (
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {message}
          </div>
        </div>
      )}

      {/* Products Immediately Visible */}
      <section id="products" className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0F172A] sm:text-xl">
              Available Plans
            </h2>
            <p className="text-xs text-slate-500">Pick a product below and pay in NPR</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeCategory === cat
                    ? 'bg-[#0B5CFF] text-white shadow-xs'
                    : 'border border-[#DCE3F7] bg-white text-slate-600 hover:border-[#0B5CFF]/40 hover:text-[#0B5CFF]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl border border-[#DCE3F7] bg-white p-4" />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onBuyNow={(prod, plan) => setCheckout({ product: prod, plan })}
              />
            ))}
          </div>
        )}
      </section>

      {/* Why SubPasal */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-blue-200/70 bg-gradient-to-br from-blue-50 to-white p-5">
            <span className="inline-block rounded-lg bg-[#0B5CFF] px-2.5 py-1 text-[11px] font-bold text-white">
              Khalti &amp; eSewa
            </span>
            <h3 className="mt-3 text-sm font-bold text-[#0F172A]">Pay in NPR without dollar cards</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Scan either our Khalti or eSewa QR and submit your transaction ID in seconds.
            </p>
          </div>
          <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50 to-white p-5">
            <span className="inline-block rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white">
              AES-256 Encrypted
            </span>
            <h3 className="mt-3 text-sm font-bold text-[#0F172A]">Safe credential delivery</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Account logins &amp; activation details stay encrypted and unlock inside My Orders.
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50 to-white p-5">
            <span className="inline-block rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
              Full Warranty
            </span>
            <h3 className="mt-3 text-sm font-bold text-[#0F172A]">Guaranteed replacement</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Stable accounts with quick support and replacement during your plan validity.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl bg-[#172554] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight sm:text-xl">
                How ordering works
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                Quick 3-step NPR payment and delivery
              </p>
            </div>
            <Link
              href="/dashboard"
              className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#0F172A] transition hover:bg-slate-100"
            >
              My Orders →
            </Link>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {[
              { step: '1. Choose plan', title: 'Select your subscription', desc: 'Click Buy now and enter your activation email if required.' },
              { step: '2. Pay via QR', title: 'Scan Khalti or eSewa', desc: 'Send the exact NPR amount with your SP code, then upload screenshot + Ref ID.' },
              { step: '3. Get access', title: 'Reveal in My Orders', desc: 'Once verified, your login details or activation status appear in your dashboard.' },
            ].map((s) => (
              <div key={s.step} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="text-[11px] font-semibold text-sky-300">{s.step}</span>
                <h3 className="mt-1 text-sm font-bold text-white">{s.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <BuyNowModal
        target={checkout}
        onClose={() => setCheckout(null)}
        onSuccess={(msg) => setMessage(msg)}
      />
    </div>
  );
}

