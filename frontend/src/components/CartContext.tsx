'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, formatNpr, getToken } from '@/lib/api';
import { CreatedQrOrder, QrPaymentForm } from '@/components/QrPaymentForm';
import { Spinner } from '@/components/Spinner';

export interface CartItem {
  planId: string;
  productName: string;
  planName: string;
  durationDays: number;
  pricePaisa: number;
  fulfillmentType: 'key' | 'account_slot' | 'manual';
  quantity: number;
  customerTargetEmail?: string;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, 'quantity'>) => void;
  updateQty: (planId: string, delta: number) => void;
  updateEmail: (planId: string, email: string) => void;
  removeItem: (planId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<CreatedQrOrder | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('ottp_cart');
      if (saved) setItems(JSON.parse(saved));
    } catch {
      // ignore invalid storage
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('ottp_cart', JSON.stringify(items));
  }, [items]);

  function addItem(newItem: Omit<CartItem, 'quantity'>) {
    setItems((prev) => {
      const existing = prev.find((i) => i.planId === newItem.planId);
      if (existing) {
        return prev.map((i) =>
          i.planId === newItem.planId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...newItem, quantity: 1 }];
    });
    setCreatedOrder(null);
    setStatusMsg('');
    setError('');
    setIsOpen(true);
  }

  function updateQty(planId: string, delta: number) {
    setItems((prev) =>
      prev
        .map((i) => (i.planId === planId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  }

  function updateEmail(planId: string, email: string) {
    setItems((prev) =>
      prev.map((i) => (i.planId === planId ? { ...i, customerTargetEmail: email } : i))
    );
  }

  function removeItem(planId: string) {
    setItems((prev) => prev.filter((i) => i.planId !== planId));
  }

  function clearCart() {
    setItems([]);
  }

  const totalPaisa = items.reduce((sum, i) => sum + i.pricePaisa * i.quantity, 0);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);

  async function checkoutCart() {
    if (!getToken()) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    const missingEmail = items.find(
      (i) => i.fulfillmentType === 'manual' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((i.customerTargetEmail || '').trim())
    );
    if (missingEmail) {
      setError(`Please enter a valid target email for ${missingEmail.productName}.`);
      return;
    }
    setError('');
    setCheckingOut(true);
    try {
      const data = await apiFetch<CreatedQrOrder>('/api/orders/prepare-qr', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((i) => ({
            planId: i.planId,
            quantity: i.quantity,
            customerTargetEmail: i.customerTargetEmail?.trim(),
          })),
        }),
      });
      setCreatedOrder(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <CartContext.Provider
      value={{ items, count, isOpen, setIsOpen, addItem, updateQty, updateEmail, removeItem, clearCart }}
    >
      {children}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#E2E6F5] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-sm font-bold text-[#172554]">Your Cart ({count})</h2>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {error && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}
            {statusMsg && <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-700">{statusMsg}</p>}

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {createdOrder ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedOrder(null);
                      setError('');
                    }}
                    className="text-xs font-semibold text-[#3F51A8] hover:underline"
                  >
                    ← Back to cart
                  </button>
                  <QrPaymentForm
                    createdOrder={createdOrder}
                    onError={setError}
                    onSubmitted={() => {
                      clearCart();
                      setCreatedOrder(null);
                      setStatusMsg('Payment proof submitted. Track verification under My Orders.');
                    }}
                  />
                </div>
              ) : items.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">Your cart is empty.</p>
              ) : (
                items.map((item) => (
                  <div key={item.planId} className="rounded-xl border border-[#E2E6F5] p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#172554]">{item.productName}</p>
                        <p className="text-xs text-slate-500">{item.planName} · {item.durationDays}d</p>
                      </div>
                      <button
                        onClick={() => removeItem(item.planId)}
                        className="text-xs text-slate-400 hover:text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                    {item.fulfillmentType === 'manual' && (
                      <input
                        type="email"
                        required
                        placeholder="Target email to upgrade"
                        value={item.customerTargetEmail || ''}
                        onChange={(e) => updateEmail(item.planId, e.target.value)}
                        className="mt-2.5 w-full rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-2.5 py-1.5 text-xs text-[#172554] focus:border-[#3F51A8] focus:bg-white focus:outline-none"
                      />
                    )}
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateQty(item.planId, -1)}
                          className="h-6 w-6 rounded border border-[#E2E6F5] text-xs font-medium hover:bg-slate-100"
                        >
                          −
                        </button>
                        <span className="w-4 text-center font-mono text-xs">{item.quantity}</span>
                        <button
                          onClick={() => updateQty(item.planId, 1)}
                          className="h-6 w-6 rounded border border-[#E2E6F5] text-xs font-medium hover:bg-slate-100"
                        >
                          +
                        </button>
                      </div>
                      <span className="font-mono text-sm font-bold tabular-nums text-[#3F51A8]">
                        {formatNpr(item.pricePaisa * item.quantity)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {!createdOrder && items.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <div className="mb-3 flex items-center justify-between text-sm">
                  <span className="text-slate-500">Total</span>
                  <span className="font-mono text-base font-bold tabular-nums text-[#3F51A8]">
                    {formatNpr(totalPaisa)}
                  </span>
                </div>
                <button
                  onClick={checkoutCart}
                  disabled={checkingOut}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3F51A8] py-2.5 text-sm font-semibold text-white hover:bg-[#334391] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {checkingOut && <Spinner />}
                  {checkingOut ? 'Creating Order...' : `Checkout (${count})`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}

export function CartButton() {
  const { count, setIsOpen } = useCart();
  return (
    <button
      onClick={() => setIsOpen(true)}
      className="flex items-center gap-1.5 rounded-lg border border-[#E2E6F5] bg-white px-3 py-1.5 text-xs font-medium text-[#172554] transition hover:bg-[#F8F9FF]"
    >
      <span>Cart</span>
      {count > 0 && (
        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8B5CF6] px-1 font-mono text-[10px] font-semibold text-white">
          {count}
        </span>
      )}
    </button>
  );
}
