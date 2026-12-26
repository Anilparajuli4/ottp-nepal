'use client';

import { useEffect, useState } from 'react';
import { apiFetch, formatNpr, getToken } from '@/lib/api';
import { AdminProduct, AdminProductsTab } from '@/components/admin/AdminProductsTab';
import { AdminInventoryTab, InventoryRow } from '@/components/admin/AdminInventoryTab';
import { Spinner } from '@/components/Spinner';

interface OverviewData {
  metrics: {
    totalRevenuePaisa: number;
    todayRevenuePaisa: number;
    monthRevenuePaisa: number;
    estimatedCostPaisa: number;
    netProfitPaisa: number;
    pendingVerificationPaisa: number;
    pendingCount: number;
    fulfilledOrdersCount: number;
    activeSubscriptionsCount: number;
    customersCount: number;
    todayVisitors: number;
    monthVisitors: number;
    totalVisitors: number;
    totalPageViews: number;
  };
  lowStockPlans: Array<{ planId: string; productName: string; planName: string; availableSlots: number }>;
  recentPayments: Array<{
    id: string;
    gatewayRefId: string;
    amountPaisa: number;
    status: string;
    createdAt: string;
    order: { remarksCode: string; status: string; user: { email: string } };
  }>;
}

interface PendingPayment {
  id: string;
  gateway: string;
  gatewayRefId: string;
  receiptUrl: string | null;
  amountPaisa: number;
  order: {
    remarksCode: string;
    user: { email: string; phone: string | null };
    items: Array<{ plan: { name: string; product: { name: string } } }>;
  };
}

interface AdminOrder {
  id: string;
  remarksCode: string;
  status: string;
  totalPaisa: number;
  createdAt: string;
  user: { email: string; phone: string | null };
  items: Array<{
    id: string;
    planId: string;
    customerTargetEmail: string | null;
    startsAt: string | null;
    plan: { name: string; product: { name: string; fulfillmentType: string } };
  }>;
}

interface CustomerRow {
  id: string;
  email: string;
  phone: string | null;
  orderCount: number;
  totalSpentPaisa: number;
  createdAt: string;
}

type Tab = 'overview' | 'payments' | 'products' | 'inventory' | 'customers';

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === 'verified' || status === 'fulfilled'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
      : status === 'rejected'
        ? 'bg-red-50 text-red-700 ring-red-600/20'
        : 'bg-amber-50 text-amber-700 ring-amber-600/20';
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ${tone}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export default function AdminPage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<Tab>('overview');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [payments, setPayments] = useState<PendingPayment[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [manualNotes, setManualNotes] = useState<Record<string, string>>({});
  const [itemCreds, setItemCreds] = useState<
    Record<string, { email: string; password: string; pin: string; maxSlots: string }>
  >({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function loadAll(showSpinner = false) {
    setError('');
    if (showSpinner) setBusyKey('refresh');
    try {
      const [ov, pay, ord, prod, inv, cust] = await Promise.all([
        apiFetch<OverviewData>('/api/admin/overview'),
        apiFetch<{ payments: PendingPayment[] }>('/api/admin/payments/pending'),
        apiFetch<{ orders: AdminOrder[] }>('/api/admin/orders'),
        apiFetch<{ products: AdminProduct[] }>('/api/admin/products'),
        apiFetch<{ items: InventoryRow[] }>('/api/admin/inventory'),
        apiFetch<{ customers: CustomerRow[] }>('/api/admin/customers'),
      ]);
      setOverview(ov);
      setPayments(pay.payments);
      setOrders(ord.orders);
      setProducts(prod.products);
      setInventory(inv.items);
      setCustomers(cust.customers);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load admin data');
    } finally {
      if (showSpinner) setBusyKey(null);
    }
  }

  useEffect(() => {
    if (!getToken()) {
      window.location.href = '/login?next=/admin';
      return;
    }
    apiFetch<{ user: { role: 'customer' | 'admin' } }>('/api/auth/me')
      .then((d) => {
        if (d.user.role !== 'admin') {
          window.location.href = '/dashboard';
          return;
        }
        setCheckingAuth(false);
        loadAll();
      })
      .catch(() => {
        localStorage.removeItem('ottp_token');
        localStorage.removeItem('ottp_admin_token');
        window.location.href = '/login?next=/admin';
      });
  }, []);

  async function verifyPayment(paymentId: string, action: 'approve' | 'reject') {
    setError('');
    setBusyKey(`verify:${paymentId}:${action}`);
    try {
      await apiFetch(`/api/admin/payments/${paymentId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setMessage(`Payment ${action}d.`);
      await loadAll();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Verification failed');
    } finally {
      setBusyKey(null);
    }
  }

  async function fulfillManual(itemId: string, opts?: { useStock?: boolean; isAccount?: boolean }) {
    setError('');
    const creds = itemCreds[itemId];
    if (opts?.isAccount && !opts.useStock && (!creds?.email?.trim() || !creds?.password?.trim())) {
      setError('Enter both account email and password, or click Use Stock.');
      return;
    }
    setBusyKey(`fulfill:${itemId}`);
    try {
      const body = opts?.useStock
        ? { useStock: true }
        : opts?.isAccount
          ? {
              email: creds?.email?.trim(),
              password: creds?.password?.trim(),
              pin: creds?.pin?.trim() || undefined,
              maxSlots: Number(creds?.maxSlots) || 1,
            }
          : { adminNote: manualNotes[itemId] || '' };
      await apiFetch(`/api/admin/orders/items/${itemId}/fulfill-manual`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setMessage(opts?.isAccount || opts?.useStock ? 'Credentials encrypted & delivered.' : 'Manual subscription activated.');
      await loadAll();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Fulfillment failed');
    } finally {
      setBusyKey(null);
    }
  }

  function logoutAdmin() {
    localStorage.removeItem('ottp_token');
    localStorage.removeItem('ottp_admin_token');
    window.location.href = '/login';
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FF] px-4 text-sm text-slate-500">
        Checking admin access...
      </div>
    );
  }

  const navItems: Array<{ id: Tab; label: string; badge?: number }> = [
    { id: 'overview', label: 'Overview & Financials' },
    { id: 'payments', label: 'Payments & Orders', badge: payments.length },
    { id: 'products', label: 'Products & Plans', badge: products.length },
    { id: 'inventory', label: 'Inventory Stock', badge: inventory.length },
    { id: 'customers', label: 'Customers', badge: customers.length },
  ];

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* #172554 Midnight Navy Sidebar */}
      <aside className="flex w-full flex-col justify-between bg-[#172554] p-4 text-slate-200 md:w-60 md:shrink-0">
        <div>
          <div className="border-b border-white/10 pb-4">
            <div className="inline-flex rounded-lg bg-white px-2.5 py-1.5 shadow-xs">
              <img
                src="/images/logo.png"
                alt="SubPasal"
                className="h-7 w-auto object-contain"
              />
            </div>
            <p className="mt-2 text-[11px] font-medium text-indigo-200">Admin Console · Nepal</p>
          </div>

          <nav className="mt-4 flex gap-1 overflow-x-auto md:flex-col">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                  tab === item.id
                    ? 'bg-[#3F51A8] text-white shadow-xs'
                    : 'text-indigo-200/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`ml-2 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      tab === item.id ? 'bg-[#8B5CF6] text-white' : 'bg-white/10 text-indigo-100'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-4 flex gap-2 border-t border-white/10 pt-3">
          <button
            onClick={() => loadAll(true)}
            disabled={busyKey === 'refresh'}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-60"
          >
            {busyKey === 'refresh' && <Spinner className="h-3 w-3" />}
            {busyKey === 'refresh' ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            onClick={logoutAdmin}
            className="rounded-lg border border-red-400/30 bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/30"
          >
            Logout
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 p-5 sm:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6F5] pb-4">
            <h1 className="text-lg font-bold tracking-tight text-[#172554]">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#8B5CF6]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#8B5CF6]">
                NPR · Asia/Kathmandu
              </span>
              <button
                onClick={logoutAdmin}
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Logout
              </button>
            </div>
          </div>

          {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}
          {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{message}</div>}

          {/* 1. Overview & Financials */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { accent: 'border-t-[#3F51A8]', label: 'Total Revenue', val: formatNpr(overview.metrics.totalRevenuePaisa), sub: `Today: ${formatNpr(overview.metrics.todayRevenuePaisa)}` },
                  { accent: 'border-t-[#8B5CF6]', label: 'Estimated Net Profit', val: formatNpr(overview.metrics.netProfitPaisa), sub: `Supplier cost: ${formatNpr(overview.metrics.estimatedCostPaisa)}` },
                  { accent: 'border-t-emerald-500', label: 'This Month', val: formatNpr(overview.metrics.monthRevenuePaisa), sub: `${overview.metrics.fulfilledOrdersCount} fulfilled orders` },
                  { accent: 'border-t-amber-500', label: 'Pending QR Review', val: formatNpr(overview.metrics.pendingVerificationPaisa), sub: `${overview.metrics.pendingCount} awaiting approval` },
                ].map((card) => (
                  <div key={card.label} className={`rounded-xl border border-slate-200 border-t-2 ${card.accent} bg-white p-5 shadow-2xs`}>
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">{card.val}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{card.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  { accent: 'border-t-sky-500', label: 'Visitors Today', val: overview.metrics.todayVisitors.toLocaleString(), sub: 'Unique visitors today' },
                  { accent: 'border-t-indigo-500', label: 'Visitors This Month', val: overview.metrics.monthVisitors.toLocaleString(), sub: `${overview.metrics.totalPageViews.toLocaleString()} total page views` },
                  { accent: 'border-t-teal-500', label: 'Total Unique Visitors', val: overview.metrics.totalVisitors.toLocaleString(), sub: `${overview.metrics.customersCount} registered accounts` },
                ].map((card) => (
                  <div key={card.label} className={`rounded-xl border border-slate-200 border-t-2 ${card.accent} bg-white p-5 shadow-2xs`}>
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">{card.val}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{card.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <h2 className="text-sm font-semibold text-slate-900">Low Stock (&lt; 3 slots)</h2>
                  {overview.lowStockPlans.length === 0 ? (
                    <p className="mt-3 text-xs text-emerald-600">All automated plans have healthy stock.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-xs">
                      {overview.lowStockPlans.map((pl) => (
                        <li key={pl.planId} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
                          <span className="font-medium text-amber-900">{pl.productName} — {pl.planName}</span>
                          <span className="font-mono font-bold text-amber-700">{pl.availableSlots}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
                  <h2 className="text-sm font-semibold text-slate-900">Recent Payment Ledger</h2>
                  <table className="mt-3 w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-[11px] font-medium text-slate-400">
                      <tr>
                        <th className="py-2">Remarks</th>
                        <th className="py-2">Customer</th>
                        <th className="py-2">Ref ID</th>
                        <th className="py-2">Amount</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {overview.recentPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 font-mono font-semibold text-indigo-700">{p.order.remarksCode}</td>
                          <td className="py-2.5 text-slate-600">{p.order.user.email}</td>
                          <td className="py-2.5 font-mono text-slate-500">{p.gatewayRefId}</td>
                          <td className="py-2.5 font-mono font-semibold tabular-nums text-slate-900">{formatNpr(p.amountPaisa)}</td>
                          <td className="py-2.5"><StatusBadge status={p.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 2. Payments & Manual Orders */}
          {tab === 'payments' && (
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Pending QR Verification Queue</h2>
                {payments.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-500">No pending payments.</p>
                ) : (
                  payments.map((p) => (
                    <div key={p.id} className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1 text-xs">
                        <div className="flex items-center gap-2">
                          <p className="font-mono text-sm font-bold text-indigo-700">{p.order.remarksCode}</p>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-700">
                            {p.gateway.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatNpr(p.amountPaisa)} <span className="font-normal text-slate-400">· Ref: {p.gatewayRefId}</span>
                        </p>
                        <p className="text-slate-500">{p.order.user.email} ({p.order.user.phone || 'no phone'})</p>
                        <p className="text-slate-700">
                          {p.order.items.map((i) => `${i.plan.product.name} (${i.plan.name})`).join(', ')}
                        </p>
                      </div>
                      {p.receiptUrl && (
                        <a href={p.receiptUrl} target="_blank" rel="noreferrer">
                          <img src={p.receiptUrl} alt="Receipt" className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />
                        </a>
                      )}
                      <div className="flex gap-2">
                        <button
                          onClick={() => verifyPayment(p.id, 'approve')}
                          disabled={busyKey?.startsWith(`verify:${p.id}:`)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {busyKey === `verify:${p.id}:approve` && <Spinner />}
                          {busyKey === `verify:${p.id}:approve` ? 'Approving...' : 'Approve & Deliver'}
                        </button>
                        <button
                          onClick={() => verifyPayment(p.id, 'reject')}
                          disabled={busyKey?.startsWith(`verify:${p.id}:`)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                        >
                          {busyKey === `verify:${p.id}:reject` && <Spinner />}
                          {busyKey === `verify:${p.id}:reject` ? 'Rejecting...' : 'Reject'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">All Orders &amp; Manual Fulfillment</h2>
                {orders.map((ord) => (
                  <div key={ord.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-indigo-700">{ord.remarksCode}</span>
                      <span className="text-slate-600">{ord.user.email}</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">{formatNpr(ord.totalPaisa)}</span>
                      <StatusBadge status={ord.status} />
                    </div>
                    <div className="mt-3 space-y-2">
                      {ord.items.map((item) => {
                        const isManual = item.plan.product.fulfillmentType === 'manual';
                        const stockSlots = products
                          .flatMap((pr) => pr.plans)
                          .find((pl) => pl.id === item.planId)?.availableSlots ?? 0;
                        const creds = itemCreds[item.id] || { email: '', password: '', pin: '', maxSlots: '1' };
                        return (
                          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
                            <div>
                              <span className="font-medium text-slate-800">
                                {item.plan.product.name} — {item.plan.name}
                              </span>
                              {item.customerTargetEmail && (
                                <span className="ml-2 font-mono text-indigo-600">({item.customerTargetEmail})</span>
                              )}
                            </div>
                            {!item.startsAt && ord.status === 'paid_pending_stock' && (
                              isManual ? (
                                <div className="flex items-center gap-2">
                                  <input
                                    placeholder="Activation note..."
                                    value={manualNotes[item.id] || ''}
                                    onChange={(e) => setManualNotes({ ...manualNotes, [item.id]: e.target.value })}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                                  />
                                  <button
                                    onClick={() => fulfillManual(item.id)}
                                    disabled={busyKey === `fulfill:${item.id}`}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                                  >
                                    {busyKey === `fulfill:${item.id}` && <Spinner className="h-3 w-3" />}
                                    {busyKey === `fulfill:${item.id}` ? 'Saving...' : 'Mark Fulfilled'}
                                  </button>
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-center gap-2">
                                  {stockSlots > 0 && (
                                    <button
                                      onClick={() => fulfillManual(item.id, { useStock: true, isAccount: true })}
                                      disabled={busyKey === `fulfill:${item.id}`}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                    >
                                      {busyKey === `fulfill:${item.id}` && <Spinner className="h-3 w-3" />}
                                      Use Stock ({stockSlots} left)
                                    </button>
                                  )}
                                  <input
                                    placeholder="Account email"
                                    value={creds.email}
                                    onChange={(e) => setItemCreds({ ...itemCreds, [item.id]: { ...creds, email: e.target.value } })}
                                    className="w-40 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                                  />
                                  <input
                                    placeholder="Password"
                                    value={creds.password}
                                    onChange={(e) => setItemCreds({ ...itemCreds, [item.id]: { ...creds, password: e.target.value } })}
                                    className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                                  />
                                  <input
                                    placeholder="PIN (opt)"
                                    value={creds.pin}
                                    onChange={(e) => setItemCreds({ ...itemCreds, [item.id]: { ...creds, pin: e.target.value } })}
                                    className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                                  />
                                  <input
                                    type="number"
                                    min={1}
                                    title="Max slots (1 private, 4-5 shared)"
                                    value={creds.maxSlots}
                                    onChange={(e) => setItemCreds({ ...itemCreds, [item.id]: { ...creds, maxSlots: e.target.value } })}
                                    className="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                                  />
                                  <button
                                    onClick={() => fulfillManual(item.id, { isAccount: true })}
                                    disabled={busyKey === `fulfill:${item.id}`}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F51A8] px-3 py-1 font-semibold text-white hover:bg-[#334391] disabled:opacity-60"
                                  >
                                    {busyKey === `fulfill:${item.id}` && <Spinner className="h-3 w-3" />}
                                    {busyKey === `fulfill:${item.id}` ? 'Sending...' : 'Send Credentials'}
                                  </button>
                                </div>
                              )
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Products & Plans */}
          {tab === 'products' && (
            <AdminProductsTab
              products={products}
              onReload={loadAll}
              onNotify={setMessage}
              onError={setError}
            />
          )}

          {/* 4. Inventory */}
          {tab === 'inventory' && (
            <AdminInventoryTab
              products={products}
              inventory={inventory}
              onReload={loadAll}
              onNotify={setMessage}
              onError={setError}
            />
          )}

          {/* 5. Customers */}
          {tab === 'customers' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Email</th>
                    <th className="px-4 py-2.5">Phone</th>
                    <th className="px-4 py-2.5">Orders</th>
                    <th className="px-4 py-2.5">Total Spent</th>
                    <th className="px-4 py-2.5">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-800">{c.email}</td>
                      <td className="px-4 py-3 text-slate-500">{c.phone || '—'}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">{c.orderCount}</td>
                      <td className="px-4 py-3 font-mono font-semibold tabular-nums text-indigo-700">
                        {formatNpr(c.totalSpentPaisa)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{new Date(c.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
