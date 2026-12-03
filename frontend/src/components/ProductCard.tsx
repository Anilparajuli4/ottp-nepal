'use client';

import { useState } from 'react';
import { formatNpr } from '@/lib/api';
import { useCart } from '@/components/CartContext';

export interface Plan {
  id: string;
  name: string;
  durationDays: number;
  pricePaisa: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  fulfillmentType: 'key' | 'account_slot' | 'manual';
  description?: string | null;
  imageUrl: string | null;
  plans: Plan[];
}

const BRAND_TONE: Record<string, { bg: string; fg: string; code: string }> = {
  'netflix-4k': { bg: 'bg-[#141414]', fg: 'text-[#E50914]', code: 'NETFLIX' },
  'chatgpt-plus': { bg: 'bg-[#0f172a]', fg: 'text-[#10a37f]', code: 'OpenAI' },
  'amazon-prime': { bg: 'bg-[#002855]', fg: 'text-[#38bdf8]', code: 'prime video' },
  'spotify-premium': { bg: 'bg-[#121212]', fg: 'text-[#1DB954]', code: 'Spotify' },
  'canva-pro': { bg: 'bg-[#2e1065]', fg: 'text-[#38bdf8]', code: 'Canva Pro' },
  'microsoft-365': { bg: 'bg-[#0369a1]', fg: 'text-white', code: 'Microsoft 365' },
};

export function BrandBanner({ product }: { product: Product }) {
  if (product.imageUrl) {
    return (
      <img
        src={product.imageUrl}
        alt={product.name}
        className="h-full w-full object-contain p-6 transition duration-300 group-hover:scale-[1.04]"
      />
    );
  }
  const tone = BRAND_TONE[product.slug] || {
    bg: 'bg-indigo-950',
    fg: 'text-indigo-200',
    code: product.name.split(' ').slice(0, 2).join(' '),
  };
  return (
    <div className={`flex h-full w-full items-center justify-center ${tone.bg} px-4`}>
      <span className={`text-xl font-bold tracking-tight ${tone.fg}`}>{tone.code}</span>
    </div>
  );
}

export function ProductCard({
  product,
  onBuyNow,
}: {
  product: Product;
  onBuyNow: (product: Product, plan: Plan) => void;
}) {
  const { addItem } = useCart();
  const [selectedPlanId, setSelectedPlanId] = useState(product.plans[0]?.id || '');
  const plan = product.plans.find((p) => p.id === selectedPlanId) || product.plans[0];

  const deliveryLabel =
    product.fulfillmentType === 'manual'
      ? 'Own Email'
      : product.fulfillmentType === 'key'
        ? 'License Key'
        : 'Account Slot';

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E6F5] bg-white shadow-2xs transition hover:border-[#8B5CF6]/50 hover:shadow-md">
      <div>
        <div className="h-56 w-full overflow-hidden border-b border-[#E2E6F5] bg-[#F8F9FF]">
          <BrandBanner product={product} />
        </div>

        <div className="px-4 pt-3.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
            <span className="text-slate-500">{product.category}</span>
            <span className="rounded-md bg-[#8B5CF6]/10 px-2 py-0.5 text-[#8B5CF6]">{deliveryLabel}</span>
          </div>

          <h3 className="mt-1.5 text-sm font-semibold text-[#172554]">{product.name}</h3>
          {plan && (
            <p className="mt-1 font-mono text-base font-bold tabular-nums text-[#3F51A8]">
              {formatNpr(plan.pricePaisa)}
              <span className="ml-1.5 font-sans text-xs font-normal text-slate-400">
                / {plan.durationDays} days
              </span>
            </p>
          )}
          {product.description && (
            <ul className="mt-2.5 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] leading-snug text-slate-600">
              {product.description
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line) => (
                  <li key={line} className="flex items-start gap-1.5">
                    <span className="mt-0.5 text-[#8B5CF6]">✓</span>
                    <span>{line}</span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-2 px-4 pb-4">
        {product.plans.length > 0 && (
          <select
            value={plan?.id || ''}
            onChange={(e) => setSelectedPlanId(e.target.value)}
            aria-label={`Select plan for ${product.name}`}
            className="w-full rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-2.5 py-1.5 text-xs font-medium text-[#172554] focus:border-[#3F51A8] focus:bg-white focus:outline-none"
          >
            {product.plans.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.name} — {formatNpr(pl.pricePaisa)}
              </option>
            ))}
          </select>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            disabled={!plan}
            onClick={() => {
              if (!plan) return;
              addItem({
                planId: plan.id,
                productName: product.name,
                planName: plan.name,
                durationDays: plan.durationDays,
                pricePaisa: plan.pricePaisa,
                fulfillmentType: product.fulfillmentType,
              });
            }}
            className="rounded-lg border border-[#E2E6F5] bg-white py-2 text-xs font-semibold text-[#172554] transition hover:bg-[#F8F9FF] hover:text-[#3F51A8] disabled:opacity-40"
          >
            Add to cart
          </button>
          <button
            disabled={!plan}
            onClick={() => plan && onBuyNow(product, plan)}
            className="rounded-lg bg-[#3F51A8] py-2 text-xs font-semibold text-white transition hover:bg-[#334391] disabled:opacity-40"
          >
            Buy now
          </button>
        </div>
      </div>
    </div>
  );
}
