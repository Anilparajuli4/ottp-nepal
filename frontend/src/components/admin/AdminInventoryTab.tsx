'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { AdminProduct } from '@/components/admin/AdminProductsTab';
import { Spinner } from '@/components/Spinner';

export interface InventoryRow {
  id: string;
  maxSlots: number;
  usedSlots: number;
  status: 'available' | 'exhausted' | 'flagged';
  createdAt: string;
  plan: { id: string; name: string; product: { name: string } };
}

const inputCls =
  'w-full rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-3 py-2 text-xs text-[#172554] focus:border-[#3F51A8] focus:bg-white focus:outline-none';
const labelCls = 'mb-1 block text-[11px] font-medium text-slate-600';

export function AdminInventoryTab({
  products,
  inventory,
  onReload,
  onNotify,
  onError,
}: {
  products: AdminProduct[];
  inventory: InventoryRow[];
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const allPlans = products
    .filter((p) => p.fulfillmentType !== 'manual')
    .flatMap((p) => p.plans.map((pl) => ({ id: pl.id, label: `${p.name} — ${pl.name}` })));

  const [planId, setPlanId] = useState(allPlans[0]?.id || '');
  const [maxSlots, setMaxSlots] = useState('1');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  async function addStock(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    const targetPlanId = planId || allPlans[0]?.id;
    if (!targetPlanId) return onError('Select a plan first');
    if (Number(maxSlots) < 1) return onError('Max slots must be at least 1');

    const hasKey = Boolean(licenseKey.trim());
    const hasCreds = Boolean(email.trim() && password.trim());
    if (!hasKey && !hasCreds) {
      return onError('Enter either a License Key or both Account Email and Password.');
    }

    const payload = hasKey
      ? { key: licenseKey.trim() }
      : { email: email.trim(), password: password.trim(), ...(pin ? { pin: pin.trim() } : {}) };

    setSaving(true);
    try {
      await apiFetch('/api/admin/inventory', {
        method: 'POST',
        body: JSON.stringify({ planId: targetPlanId, maxSlots: Number(maxSlots), payload }),
      });
      setEmail('');
      setPassword('');
      setPin('');
      setLicenseKey('');
      onNotify('Encrypted stock saved');
      await onReload();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to add stock');
    } finally {
      setSaving(false);
    }
  }

  async function toggleFlag(row: InventoryRow) {
    const nextStatus = row.status === 'flagged' ? 'available' : 'flagged';
    setBusyRowId(row.id);
    try {
      await apiFetch(`/api/admin/inventory/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await onReload();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setBusyRowId(null);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={addStock} className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#172554]">Add Encrypted Stock</h2>
          <span className="rounded bg-[#8B5CF6]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#8B5CF6]">AES-256-GCM</span>
        </div>
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelCls}>Product Plan</label>
            <select value={planId || allPlans[0]?.id || ''} onChange={(e) => setPlanId(e.target.value)} className={inputCls}>
              {allPlans.map((pl) => (
                <option key={pl.id} value={pl.id}>{pl.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Max Slots (1 private, 4–5 shared)</label>
            <input type="number" min={1} value={maxSlots} onChange={(e) => setMaxSlots(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>License Key (if key product)</label>
            <input placeholder="XXXX-XXXX-XXXX" value={licenseKey} onChange={(e) => setLicenseKey(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Account Email</label>
            <input placeholder="account@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Account Password</label>
            <input placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Profile PIN (optional)</label>
            <input placeholder="1234" value={pin} onChange={(e) => setPin(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#3F51A8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#334391] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <Spinner />}
            {saving ? 'Encrypting & Saving...' : 'Encrypt & Save Stock'}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Product / Plan</th>
              <th className="px-4 py-2.5">Slots Used</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Added</th>
              <th className="px-4 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {inventory.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-slate-800">
                  {row.plan.product.name} — {row.plan.name}
                </td>
                <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                  {row.usedSlots} / {row.maxSlots}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      row.status === 'available'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
                        : row.status === 'flagged'
                          ? 'bg-red-50 text-red-700 ring-1 ring-red-600/20'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {row.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500">{new Date(row.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-right">
                  {row.status !== 'exhausted' && (
                    <button
                      onClick={() => toggleFlag(row)}
                      disabled={busyRowId === row.id}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                    >
                      {busyRowId === row.id && <Spinner className="h-3 w-3" />}
                      {row.status === 'flagged' ? 'Restore' : 'Flag bad'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
