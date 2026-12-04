'use client';

import { useState } from 'react';
import { apiFetch, formatNpr, getToken, getWhatsAppUrl } from '@/lib/api';
import { Plan, Product } from '@/components/ProductCard';
import { CreatedQrOrder, QrPaymentForm } from '@/components/QrPaymentForm';
import { Spinner } from '@/components/Spinner';

export function BuyNowModal({
  target,
  onClose,
  onSuccess,
}: {
  target: { product: Product; plan: Plan } | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [targetEmail, setTargetEmail] = useState('');
  const [createdOrder, setCreatedOrder] = useState<CreatedQrOrder | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  if (!target) return null;

  async function startOrder() {
    if (!target) return;
    if (!getToken()) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    if (target.product.fulfillmentType === 'manual' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail.trim())) {
      setError('Please enter a valid account email to activate.');
      return;
    }
    setError('');
    setCreating(true);
    try {
      const data = await apiFetch<CreatedQrOrder>('/api/orders/prepare-qr', {
        method: 'POST',
        body: JSON.stringify({
          planId: target.plan.id,
          customerTargetEmail: target.product.fulfillmentType === 'manual' ? targetEmail.trim() : undefined,
        }),
      });
      setCreatedOrder(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to create order');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E6F5] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#172554]">{target.product.name}</h3>
            <p className="text-xs text-slate-500">{target.plan.name}</p>
          </div>
          <button
            onClick={() => {
              setCreatedOrder(null);
              setError('');
              onClose();
            }}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        {error && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}

        {!createdOrder ? (
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-[#F8F9FF] px-3.5 py-3 text-sm ring-1 ring-[#E2E6F5]">
              <span className="font-medium text-[#172554]">Total payable</span>
              <span className="font-mono font-bold tabular-nums text-[#3F51A8]">
                {formatNpr(target.plan.pricePaisa)}
              </span>
            </div>
            {target.product.description && (
              <ul className="space-y-1 rounded-xl border border-[#E2E6F5] bg-white p-3 text-xs text-slate-600">
                {target.product.description
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line) => (
                    <li key={line} className="flex items-start gap-1.5">
                      <span className="text-[#8B5CF6]">✓</span>
                      <span>{line}</span>
                    </li>
                  ))}
              </ul>
            )}
            {target.product.fulfillmentType === 'manual' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Account email to activate
                </label>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E6F5] bg-white px-3 py-2 text-sm text-[#172554] focus:border-[#3F51A8] focus:outline-none"
                />
              </div>
            )}
            <button
              onClick={startOrder}
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3F51A8] py-2.5 text-sm font-semibold text-white hover:bg-[#334391] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating && <Spinner />}
              {creating ? 'Creating Order...' : 'Continue to QR Payment'}
            </button>
            <a
              href={getWhatsAppUrl(
                `Hi SubPasal, I want to buy ${target.product.name} (${target.plan.name} - ${formatNpr(target.plan.pricePaisa)}).`
              )}
              target="_blank"
              rel="noreferrer"
              className="block w-full rounded-lg border border-emerald-200 bg-emerald-50 py-2 text-center text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              Or message on WhatsApp to order
            </a>
          </div>
        ) : (
          <div className="mt-4">
            <QrPaymentForm
              createdOrder={createdOrder}
              onError={setError}
              onSubmitted={() => {
                setCreatedOrder(null);
                onClose();
                onSuccess('Payment proof submitted. Track verification under My Orders.');
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
