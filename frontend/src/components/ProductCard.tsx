'use client';

import { useState } from 'react';
import { formatNpr, getWhatsAppUrl } from '@/lib/api';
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

const BRAND_STAGE: Record<string, { stage: string; badge: string; code: string }> = {
  'capcut-pro': {
    stage: 'from-slate-900 via-slate-800 to-cyan-950',
    badge: 'bg-cyan-500/15 text-cyan-700',
    code: 'CapCut',
  },
  'zoom-pro': {
    stage: 'from-blue-600 via-blue-500 to-sky-400',
    badge: 'bg-blue-50 text-blue-700',
    code: 'Zoom',
  },
  'apple-music': {
    stage: 'from-rose-600 via-pink-500 to-red-400',
    badge: 'bg-rose-50 text-rose-700',
    code: 'Apple Music',
  },
  'adobe-creative-cloud-pro': {
    stage: 'from-rose-500 via-amber-500 to-indigo-600',
    badge: 'bg-orange-50 text-orange-700',
    code: 'Adobe CC',
  },
  'prime-video': {
    stage: 'from-sky-950 via-blue-900 to-cyan-700',
    badge: 'bg-sky-50 text-sky-700',
    code: 'Prime Video',
  },
  'replit-core': {
    stage: 'from-orange-600 via-orange-500 to-amber-400',
    badge: 'bg-orange-50 text-orange-700',
    code: 'Replit',
  },
  'surfshark-vpn': {
    stage: 'from-teal-700 via-teal-600 to-emerald-400',
    badge: 'bg-teal-50 text-teal-700',
    code: 'Surfshark',
  },
  'chatgpt-plus': {
    stage: 'from-emerald-700 via-teal-600 to-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700',
    code: 'ChatGPT+',
  },
  'netflix-4k': {
    stage: 'from-neutral-950 via-red-950 to-red-700',
    badge: 'bg-red-50 text-red-700',
    code: 'NETFLIX',
  },
};

export function BrandBanner({ product }: { product: Product }) {
  const theme = BRAND_STAGE[product.slug] || {
    stage: 'from-[#0B5CFF] via-[#3F51A8] to-indigo-600',
    badge: 'bg-indigo-50 text-indigo-700',
    code: product.name.split(' ').slice(0, 2).join(' '),
  };

  return (
    <div className={`relative flex h-full w-full items-center justify-center bg-gradient-to-br ${theme.stage} p-5`}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.22),transparent_55%)]" />
      {product.imageUrl ? (
        <div className="relative flex h-32 w-full max-w-[230px] items-center justify-center rounded-2xl bg-white/95 p-4 shadow-md ring-1 ring-black/5 transition duration-300 group-hover:scale-[1.03]">
          <img
            src={product.imageUrl}
            alt={product.name}
            decoding="async"
            className="max-h-full max-w-full object-contain"
          />
        </div>
      ) : (
        <span className="relative text-2xl font-bold tracking-tight text-white">{theme.code}</span>
      )}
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

  const deliveryBadge =
    product.fulfillmentType === 'manual'
      ? { label: 'Own Email', cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/15' }
      : product.fulfillmentType === 'key'
        ? { label: 'License Key', cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/15' }
        : { label: 'Account ID', cls: 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/15' };

  const featureLines = product.description
    ? product.description
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    : [];
  const visibleFeatures = featureLines.slice(0, 4);
  const extraCount = Math.max(0, featureLines.length - visibleFeatures.length);

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DCE3F7] bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#0B5CFF]/40 hover:shadow-lg">
      <div>
        <div className="h-44 w-full overflow-hidden">
          <BrandBanner product={product} />
        </div>

        <div className="px-4 pt-4">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span className="text-slate-500">{product.category}</span>
            <span className={`rounded-full px-2.5 py-0.5 ${deliveryBadge.cls}`}>
              {deliveryBadge.label}
            </span>
          </div>

          <h3 className="mt-1.5 text-base font-bold tracking-tight text-[#0F172A]">{product.name}</h3>
          {plan && (
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-extrabold tabular-nums text-[#0B5CFF]">
                {formatNpr(plan.pricePaisa)}
              </span>
              <span className="text-xs font-medium text-slate-400">
                / {plan.durationDays} days
              </span>
            </div>
          )}

          {visibleFeatures.length > 0 && (
            <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs leading-snug text-slate-600">
              {visibleFeatures.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[10px] font-bold text-emerald-600">
                    ✓
                  </span>
                  <span>{line}</span>
                </li>
              ))}
              {extraCount > 0 && (
                <li className="pl-6 text-[11px] font-medium text-[#0B5CFF]">
                  +{extraCount} more included (click Buy now to view all)
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-2.5 px-4 pb-4">
        {product.plans.length > 0 && (
          <select
            value={plan?.id || ''}
            onChange={(e) => setSelectedPlanId(e.target.value)}
            aria-label={`Select plan for ${product.name}`}
            className="w-full rounded-xl border border-[#DCE3F7] bg-[#F8FAFF] px-3 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#0B5CFF] focus:bg-white focus:outline-none"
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
            className="rounded-xl border border-[#DCE3F7] bg-white py-2.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#0B5CFF]/40 hover:bg-[#F4F8FF] hover:text-[#0B5CFF] disabled:opacity-40"
          >
            Add to cart
          </button>
          <button
            disabled={!plan}
            onClick={() => plan && onBuyNow(product, plan)}
            className="rounded-xl bg-gradient-to-r from-[#0B5CFF] to-[#3F51A8] py-2.5 text-xs font-semibold text-white shadow-xs transition hover:from-[#094AD4] hover:to-[#334391] disabled:opacity-40"
          >
            Buy now
          </button>
        </div>

        {plan && (
          <a
            href={getWhatsAppUrl(
              `Hi SubPasal, I want to buy ${product.name} (${plan.name} - ${formatNpr(plan.pricePaisa)}).`
            )}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
          >
            <span>Order via WhatsApp</span>
          </a>
        )}
      </div>
    </div>
  );
}
