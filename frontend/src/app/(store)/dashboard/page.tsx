'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, formatNpr, getToken } from '@/lib/api';
import { Spinner } from '@/components/Spinner';

interface Order {
  id: string;
  remarksCode: string;
  status: string;
  totalPaisa: number;
  createdAt: string;
  items: Array<{
    id: string;
    endsAt: string | null;
    assignedSlot: number | null;
    plan: { name: string; product: { name: string } };
  }>;
}

export default function DashboardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [revealed, setRevealed] = useState<
    Record<string, { credentials: Record<string, string | null | undefined>; assignedSlot: number | null; endsAt: string | null }>
  >({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!getToken()) {
      setNeedsAuth(true);
      setLoading(false);
      return;
    }
    apiFetch<{ user: { role: 'customer' | 'admin' } }>('/api/auth/me')
      .then((me) => {
        if (me.user.role === 'admin') {
          window.location.href = '/admin';
          return null;
        }
        return apiFetch<{ orders: Order[] }>('/api/orders/mine');
      })
      .then((d) => {
        if (d) setOrders(d.orders);
      })
      .catch((e) => {
        if (e.message?.toLowerCase().includes('auth') || e.message?.toLowerCase().includes('token')) {
          localStorage.removeItem('ottp_token');
          setNeedsAuth(true);
        } else {
          setError(e.message);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function revealCredentials(itemId: string) {
    setError('');
    setRevealingId(itemId);
    try {
      const data = await apiFetch<{
        credentials: Record<string, string | null | undefined>;
        assignedSlot: number | null;
        endsAt: string | null;
      }>(`/api/orders/items/${itemId}/credentials`);
      setRevealed((prev) => ({ ...prev, [itemId]: data }));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to reveal');
    } finally {
      setRevealingId(null);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-sm text-slate-500 sm:px-6">
        Loading your orders...
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-[#E2E6F5] bg-white p-6 text-center shadow-xs">
          <h1 className="text-lg font-bold text-[#172554]">Sign in to view your orders</h1>
          <p className="mt-1.5 text-xs text-slate-500">
            Access your payment status, active subscriptions, and encrypted credentials.
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <Link
              href="/login?next=/dashboard"
              className="rounded-lg bg-[#3F51A8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#334391]"
            >
              Sign in
            </Link>
            <Link
              href="/register?next=/dashboard"
              className="rounded-lg border border-[#E2E6F5] bg-white px-4 py-2 text-xs font-semibold text-[#172554] hover:bg-[#F8F9FF]"
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function logout() {
    localStorage.removeItem('ottp_token');
    window.location.href = '/';
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172554]">My Orders</h1>
          <p className="mt-1 text-sm text-slate-500">Track QR verification and reveal subscription credentials.</p>
        </div>
        <button
          onClick={logout}
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          Logout
        </button>
      </div>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {orders.length === 0 && !error && (
        <div className="rounded-xl border border-[#E2E6F5] bg-white p-6 text-center">
          <p className="text-sm text-slate-500">No orders yet.</p>
          <Link
            href="/products"
            className="mt-3 inline-block rounded-lg bg-[#3F51A8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#334391]"
          >
            Browse products
          </Link>
        </div>
      )}

      <div className="space-y-4">
        {orders.map((order) => (
          <div key={order.id} className="rounded-xl border border-[#E2E6F5] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <span className="font-mono text-xs font-bold text-[#3F51A8]">{order.remarksCode}</span>
              <span className="rounded-md bg-[#8B5CF6]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#8B5CF6]">
                {order.status.replace(/_/g, ' ')}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-[#172554]">
                {formatNpr(order.totalPaisa)}
              </span>
            </div>
            <div className="mt-4 space-y-2.5">
              {order.items.map((item) => (
                <div key={item.id} className="rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#172554]">
                      {item.plan.product.name} — {item.plan.name}
                    </span>
                    {order.status === 'fulfilled' && (
                      <button
                        onClick={() => revealCredentials(item.id)}
                        disabled={revealingId === item.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F51A8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#334391] disabled:opacity-60"
                      >
                        {revealingId === item.id && <Spinner className="h-3 w-3" />}
                        {revealingId === item.id ? 'Decrypting...' : 'Reveal credentials'}
                      </button>
                    )}
                  </div>
                  {Boolean(revealed[item.id]) && (
                    <div className="mt-3 grid gap-2 rounded-lg border border-[#E2E6F5] bg-white p-3 text-xs sm:grid-cols-2">
                      {Object.entries(revealed[item.id].credentials)
                        .filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
                        .map(([key, val]) => (
                          <div key={key}>
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                              {key.replace(/([A-Z])/g, ' $1')}
                            </span>
                            <p className="font-mono font-semibold text-[#172554] break-all">{String(val)}</p>
                          </div>
                        ))}
                      {revealed[item.id].assignedSlot && (
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Assigned Slot / Profile
                          </span>
                          <p className="font-mono font-semibold text-[#172554]">#{revealed[item.id].assignedSlot}</p>
                        </div>
                      )}
                      {revealed[item.id].endsAt && (
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Valid Until
                          </span>
                          <p className="font-mono font-semibold text-[#172554]">
                            {new Date(revealed[item.id].endsAt!).toLocaleDateString()}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
