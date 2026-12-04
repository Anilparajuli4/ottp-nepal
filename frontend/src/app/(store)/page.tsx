'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, formatNpr } from '@/lib/api';
import { useCart } from '@/components/CartContext';
import { BrandBanner, Plan, Product, ProductCard } from '@/components/ProductCard';
import { BuyNowModal } from '@/components/BuyNowModal';

export default function StorePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const { addItem } = useCart();
  const [activeCategory, setActiveCategory] = useState('All');
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [checkout, setCheckout] = useState<{ product: Product; plan: Plan } | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    apiFetch<{ products: Product[] }>('/api/catalog/products')
      .then((d) => setProducts(d.products))
      .catch((e) => setMessage(e.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category)))];
  const filtered = activeCategory === 'All' ? products : products.filter((p) => p.category === activeCategory);
  const featured = products[featuredIdx];

  return (
    <div className="space-y-16 pb-8">
      {/* #F8F9FF Hero */}
      <section className="border-b border-[#E2E6F5] bg-gradient-to-b from-[#F8F9FF] to-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-[#8B5CF6]/10 px-3 py-1 text-xs font-semibold text-[#8B5CF6] ring-1 ring-[#8B5CF6]/20">
              Nepal Digital Marketplace · NPR Checkout
            </span>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#172554] sm:text-5xl">
              OTT subscriptions &amp; software licenses,{' '}
              <span className="text-[#3F51A8]">billed in NPR.</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Buy ChatGPT Plus, CapCut Pro, Adobe Creative Cloud, Replit Core, Zoom Pro, Surfshark VPN, Apple Music, and Prime Video without an international dollar card. Pay via Khalti or eSewa QR.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/products"
                className="rounded-lg bg-[#3F51A8] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#334391]"
              >
                Browse products
              </Link>
              <a
                href="#how-it-works"
                className="rounded-lg border border-[#E2E6F5] bg-white px-5 py-2.5 text-sm font-semibold text-[#172554] transition hover:bg-[#F8F9FF]"
              >
                How verification works
              </a>
            </div>
          </div>

          <div className="mt-12 grid gap-4 border-t border-[#E2E6F5] pt-8 sm:grid-cols-3">
            {[
              { tag: 'QR & Wallets', tone: 'bg-[#3F51A8]/10 text-[#3F51A8]', title: 'Local NPR payments', desc: 'Scan QR using Fonepay, eSewa, Khalti, or any Nepali mobile banking app.' },
              { tag: 'Encrypted', tone: 'bg-[#8B5CF6]/10 text-[#8B5CF6]', title: 'Fast verified delivery', desc: 'Account credentials and keys are encrypted at rest and unlocked in your dashboard.' },
              { tag: 'Protected', tone: 'bg-emerald-50 text-emerald-700', title: 'Full-term warranty', desc: 'Prompt slot or key replacement if any subscription stops working.' },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-[#E2E6F5] bg-white p-4 shadow-2xs">
                <span className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold ${item.tone}`}>
                  {item.tag}
                </span>
                <h3 className="mt-2.5 text-sm font-semibold text-[#172554]">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {message && (
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {message}
          </div>
        </div>
      )}

      {/* Featured + Catalog Grid */}
      <section id="products" className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#172554] sm:text-2xl">
              Popular subscriptions
            </h2>
            <p className="mt-1 text-sm text-slate-500">Select a plan duration and pay in NPR</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${activeCategory === cat
                    ? 'bg-[#3F51A8] text-white'
                    : 'border border-[#E2E6F5] bg-white text-slate-600 hover:bg-[#F8F9FF]'
                  }`}
              >
                {cat}
              </button>
            ))}
            <Link
              href="/products"
              className="ml-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#8B5CF6] hover:underline"
            >
              View all →
            </Link>
          </div>
        </div>

        {/* Spotlight */}
        {featured && featured.plans[0] && (
          <div className="rounded-2xl border border-[#E2E6F5] bg-white p-6 shadow-2xs">
            <div className="grid items-center gap-8 md:grid-cols-2">
              <div className="h-72 w-full overflow-hidden rounded-xl border border-[#E2E6F5] bg-[#F8F9FF] sm:h-80">
                <BrandBanner product={featured} />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-md bg-[#8B5CF6]/10 px-2 py-0.5 font-semibold text-[#8B5CF6]">Featured</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-medium text-slate-500">{featured.category}</span>
                </div>
                <h3 className="mt-2.5 text-2xl font-bold tracking-tight text-[#172554]">{featured.name}</h3>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#3F51A8]">
                  {formatNpr(featured.plans[0].pricePaisa)}
                  <span className="ml-2 font-sans text-sm font-normal text-slate-500">
                    / {featured.plans[0].name}
                  </span>
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  {featured.description ? (
                    featured.description
                      .split('\n')
                      .map((line) => line.trim())
                      .filter(Boolean)
                      .map((line) => <li key={line}>• {line}</li>)
                  ) : (
                    <>
                      <li>• Unique remarks code tracking on every QR order</li>
                      <li>• {featured.plans[0].durationDays}-day coverage &amp; support</li>
                    </>
                  )}
                </ul>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <button
                    onClick={() => setCheckout({ product: featured, plan: featured.plans[0] })}
                    className="rounded-lg bg-[#3F51A8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#334391]"
                  >
                    Buy now
                  </button>
                  <button
                    onClick={() =>
                      addItem({
                        planId: featured.plans[0].id,
                        productName: featured.name,
                        planName: featured.plans[0].name,
                        durationDays: featured.plans[0].durationDays,
                        pricePaisa: featured.plans[0].pricePaisa,
                        fulfillmentType: featured.fulfillmentType,
                      })
                    }
                    className="rounded-lg border border-[#E2E6F5] bg-white px-4 py-2 text-xs font-semibold text-[#172554] hover:bg-[#F8F9FF]"
                  >
                    Add to cart
                  </button>
                </div>
              </div>
            </div>

            {products.length > 1 && (
              <div className="mt-6 flex flex-wrap gap-1.5 border-t border-[#E2E6F5] pt-4">
                  {
                    products.map((p, i) => (
                      <button
                        key={p.id}
                        onClick={() => setFeaturedIdx(i)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${i === featuredIdx
                            ? 'bg-[#3F51A8] text-white'
                            : 'bg-[#F8F9FF] text-slate-700 hover:bg-[#E2E6F5]'
                          }`}
                      >
                        {p.name}
                      </button>
                    ))
                  }
              </div>
            )}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-500">Loading catalog...</p>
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

      {/* Categories */}
      <section id="categories" className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="text-xl font-bold tracking-tight text-[#172554]">Browse by category</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.filter((c) => c !== 'All').map((cat) => (
            <Link
              key={cat}
              href={`/products?category=${encodeURIComponent(cat)}`}
              className="flex items-center justify-between rounded-xl border border-[#E2E6F5] bg-white px-4 py-4 text-left shadow-2xs transition hover:border-[#8B5CF6] hover:bg-[#8B5CF6]/5"
            >
              <span className="text-sm font-semibold text-[#172554]">{cat}</span>
              <span className="text-xs font-semibold text-[#3F51A8]">→</span>
            </Link>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="text-xl font-bold tracking-tight text-[#172554]">How checkout works</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { num: '01', title: 'Select plan', desc: 'Choose your service and subscription duration.' },
            { num: '02', title: 'Scan QR in NPR', desc: 'Pay using eSewa, Khalti, or bank QR with your remarks code.' },
            { num: '03', title: 'Upload receipt', desc: 'Submit the Transaction ID and payment screenshot.' },
            { num: '04', title: 'Access credentials', desc: 'Once verified, reveal your login or key under My Orders.' },
          ].map((step) => (
            <div key={step.num} className="rounded-xl border border-[#E2E6F5] bg-white p-5 shadow-2xs">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#8B5CF6]/10 font-mono text-xs font-bold text-[#8B5CF6]">
                {step.num}
              </span>
              <h3 className="mt-3 text-sm font-semibold text-[#172554]">{step.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{step.desc}</p>
            </div>
          ))}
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
