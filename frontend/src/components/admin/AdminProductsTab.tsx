'use client';

import { useEffect, useRef, useState } from 'react';
import { apiFetch, formatNpr, validateImageFile } from '@/lib/api';
import { Spinner } from '@/components/Spinner';

export interface AdminPlan {
  id: string;
  productId: string;
  name: string;
  durationDays: number;
  pricePaisa: number;
  costPaisa: number;
  availableSlots: number;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  category: string;
  fulfillmentType: 'key' | 'account_slot' | 'manual';
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  plans: AdminPlan[];
}

const inputCls =
  'w-full rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-3 py-2 text-xs text-[#172554] focus:border-[#3F51A8] focus:bg-white focus:outline-none';
const labelCls = 'mb-1 block text-[11px] font-medium text-slate-600';

function useFilePreview(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

export function AdminProductsTab({
  products,
  onReload,
  onNotify,
  onError,
}: {
  products: AdminProduct[];
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('Streaming');
  const [fulfillmentType, setFulfillmentType] = useState<'key' | 'account_slot' | 'manual'>('account_slot');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const imagePreview = useFilePreview(image);

  const [planName, setPlanName] = useState('1 Month');
  const [durationDays, setDurationDays] = useState('30');
  const [priceRs, setPriceRs] = useState('450');
  const [costRs, setCostRs] = useState('300');

  // Optional initial stock right while creating a product
  const [stockSlots, setStockSlots] = useState('1');
  const [stockEmail, setStockEmail] = useState('');
  const [stockPassword, setStockPassword] = useState('');
  const [stockPin, setStockPin] = useState('');
  const [stockKeys, setStockKeys] = useState('');

  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editProd, setEditProd] = useState({
    name: '',
    category: '',
    fulfillmentType: 'account_slot' as 'key' | 'account_slot' | 'manual',
    description: '',
    isActive: true,
    currentImageUrl: null as string | null,
  });
  const [editImage, setEditImage] = useState<File | null>(null);
  const editImagePreview = useFilePreview(editImage);

  const [newPlanFor, setNewPlanFor] = useState<string | null>(null);
  const [newPlan, setNewPlan] = useState({ name: '', durationDays: '30', priceRs: '', costRs: '' });

  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editPlan, setEditPlan] = useState({ name: '', durationDays: '', priceRs: '', costRs: '' });
  const [fileError, setFileError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const createFileRef = useRef<HTMLInputElement>(null);

  function pickImage(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (file: File | null) => void
  ) {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setFileError('');
      setter(null);
      return;
    }
    const err = validateImageFile(file);
    if (err) {
      setFileError(err);
      onError(err);
      e.target.value = '';
      setter(null);
      return;
    }
    setFileError('');
    onError('');
    setter(file);
  }

  async function createProduct(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    setFileError('');
    if (!name.trim() || !category.trim() || !planName.trim()) {
      return onError('Product name, category, and initial plan name are required.');
    }
    if (Number(durationDays) <= 0 || Number(priceRs) <= 0) {
      return onError('Duration must be at least 1 day and selling price must be greater than Rs. 0.');
    }
    if (
      fulfillmentType === 'account_slot' &&
      Boolean(stockEmail.trim()) !== Boolean(stockPassword.trim())
    ) {
      return onError('Enter both account email and password for initial stock, or leave both blank.');
    }
    setBusyKey('create');
    try {
      const form = new FormData();
      form.append('name', name.trim());
      form.append('slug', (slug || name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
      form.append('category', category.trim());
      form.append('fulfillmentType', fulfillmentType);
      if (description.trim()) form.append('description', description.trim());
      form.append(
        'plansJson',
        JSON.stringify([
          {
            name: planName.trim(),
            durationDays: Number(durationDays),
            pricePaisa: Math.round(Number(priceRs) * 100),
            costPaisa: Math.round(Number(costRs || 0) * 100),
          },
        ])
      );

      if (fulfillmentType === 'key' && stockKeys.trim()) {
        const items = stockKeys
          .split('\n')
          .map((k) => k.trim())
          .filter(Boolean)
          .map((key) => ({ key }));
        if (items.length > 0) {
          form.append('initialStockJson', JSON.stringify({ maxSlots: 1, items }));
        }
      } else if (fulfillmentType === 'account_slot' && stockEmail.trim() && stockPassword.trim()) {
        form.append(
          'initialStockJson',
          JSON.stringify({
            maxSlots: Number(stockSlots) || 1,
            items: [
              {
                email: stockEmail.trim(),
                password: stockPassword.trim(),
                ...(stockPin.trim() ? { pin: stockPin.trim() } : {}),
              },
            ],
          })
        );
      }

      if (image) form.append('image', image);

      await apiFetch('/api/admin/products', { method: 'POST', body: form });
      setName('');
      setSlug('');
      setDescription('');
      setImage(null);
      if (createFileRef.current) createFileRef.current.value = '';
      setStockEmail('');
      setStockPassword('');
      setStockPin('');
      setStockKeys('');
      onNotify('Product created');
      await onReload();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to create product');
    } finally {
      setBusyKey(null);
    }
  }

  async function saveProduct(id: string) {
    onError('');
    if (!editProd.name.trim() || !editProd.category.trim()) {
      return onError('Product name and category cannot be empty.');
    }
    setBusyKey(`saveProd:${id}`);
    try {
      const form = new FormData();
      form.append('name', editProd.name.trim());
      form.append('category', editProd.category.trim());
      form.append('fulfillmentType', editProd.fulfillmentType);
      form.append('description', editProd.description);
      form.append('isActive', String(editProd.isActive));
      if (editImage) form.append('image', editImage);

      await apiFetch(`/api/admin/products/${id}`, { method: 'PATCH', body: form });
      setEditingProdId(null);
      setEditImage(null);
      onNotify('Product updated');
      await onReload();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to update product');
    } finally {
      setBusyKey(null);
    }
  }

  async function addPlan(productId: string) {
    onError('');
    if (!newPlan.name.trim() || Number(newPlan.durationDays) <= 0 || Number(newPlan.priceRs) <= 0) {
      return onError('Enter a plan name, duration (> 0 days), and selling price (> Rs. 0).');
    }
    setBusyKey(`addPlan:${productId}`);
    try {
      await apiFetch(`/api/admin/products/${productId}/plans`, {
        method: 'POST',
        body: JSON.stringify({
          name: newPlan.name.trim(),
          durationDays: Number(newPlan.durationDays),
          pricePaisa: Math.round(Number(newPlan.priceRs) * 100),
          costPaisa: Math.round(Number(newPlan.costRs || 0) * 100),
        }),
      });
      setNewPlanFor(null);
      setNewPlan({ name: '', durationDays: '30', priceRs: '', costRs: '' });
      onNotify('Plan added');
      await onReload();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to add plan');
    } finally {
      setBusyKey(null);
    }
  }

  async function savePlan(planId: string) {
    onError('');
    if (!editPlan.name.trim() || Number(editPlan.durationDays) <= 0 || Number(editPlan.priceRs) <= 0) {
      return onError('Enter a plan name, duration (> 0 days), and selling price (> Rs. 0).');
    }
    setBusyKey(`savePlan:${planId}`);
    try {
      await apiFetch(`/api/admin/plans/${planId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editPlan.name.trim(),
          durationDays: Number(editPlan.durationDays),
          pricePaisa: Math.round(Number(editPlan.priceRs) * 100),
          costPaisa: Math.round(Number(editPlan.costRs || 0) * 100),
        }),
      });
      setEditingPlanId(null);
      onNotify('Plan updated');
      await onReload();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to update plan');
    } finally {
      setBusyKey(null);
    }
  }

  async function deletePlan(planId: string) {
    onError('');
    setBusyKey(`delPlan:${planId}`);
    try {
      await apiFetch(`/api/admin/plans/${planId}`, { method: 'DELETE' });
      onNotify('Plan deleted');
      await onReload();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Cannot delete plan');
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={createProduct} className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-sm font-semibold text-[#172554]">Create Product</h2>
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelCls}>Product Name</label>
            <input required placeholder="YouTube Premium" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Slug (optional)</label>
            <input placeholder="youtube-premium" value={slug} onChange={(e) => setSlug(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Category</label>
            <input required placeholder="Streaming" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Fulfillment Type</label>
            <select value={fulfillmentType} onChange={(e) => setFulfillmentType(e.target.value as 'key' | 'account_slot' | 'manual')} className={inputCls}>
              <option value="account_slot">Account / Profile Slot</option>
              <option value="key">License / Redeem Key</option>
              <option value="manual">Manual (Customer Email)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Initial Plan Name</label>
            <input required value={planName} onChange={(e) => setPlanName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Duration (days)</label>
            <input required type="number" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Selling Price (NPR)</label>
            <input required type="number" value={priceRs} onChange={(e) => setPriceRs(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Supplier Cost (NPR)</label>
            <input type="number" value={costRs} onChange={(e) => setCostRs(e.target.value)} className={inputCls} />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className={labelCls}>Details / Features (optional, one per line)</label>
            <textarea
              rows={2}
              placeholder="No Watermark&#10;Full HD & 4K Export"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        {/* Optional Initial Stock while creating product */}
        {fulfillmentType !== 'manual' && (
          <div className="mt-4 rounded-xl border border-[#E2E6F5] bg-[#F8F9FF] p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#172554]">Initial Stock (optional — encrypted on save)</p>
              <span className="text-[11px] text-slate-500">Leave blank to add later in Inventory</span>
            </div>
            {fulfillmentType === 'key' ? (
              <div className="mt-3">
                <label className={labelCls}>License Keys (one key per line)</label>
                <textarea
                  rows={2}
                  placeholder="XXXX-XXXX-XXXX-1111&#10;XXXX-XXXX-XXXX-2222"
                  value={stockKeys}
                  onChange={(e) => setStockKeys(e.target.value)}
                  className={inputCls}
                />
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <div>
                  <label className={labelCls}>Max Slots (e.g. 1 or 5)</label>
                  <input type="number" min={1} value={stockSlots} onChange={(e) => setStockSlots(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Account Email</label>
                  <input placeholder="acc@example.com" value={stockEmail} onChange={(e) => setStockEmail(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Account Password</label>
                  <input placeholder="Password" value={stockPassword} onChange={(e) => setStockPassword(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Profile PIN (optional)</label>
                  <input placeholder="1234" value={stockPin} onChange={(e) => setStockPin(e.target.value)} className={inputCls} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Photo Upload + Live Preview */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-4">
            {imagePreview && (
              <div className="relative">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="h-16 w-24 rounded-lg border border-[#E2E6F5] object-cover shadow-2xs"
                />
                <button
                  type="button"
                  onClick={() => setImage(null)}
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] text-white"
                  title="Remove photo"
                >
                  ✕
                </button>
              </div>
            )}
            <div>
              <label className={labelCls}>Product Cover Photo (max 5 MB)</label>
              <input
                ref={createFileRef}
                type="file"
                accept="image/*"
                onChange={(e) => pickImage(e, setImage)}
                className="text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-[#E2E6F5] file:bg-[#F8F9FF] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#172554]"
              />
              {fileError && <p className="mt-1 text-[11px] font-medium text-red-600">{fileError}</p>}
            </div>
          </div>
          <button
            type="submit"
            disabled={busyKey === 'create'}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3F51A8] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#334391] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busyKey === 'create' && <Spinner />}
            {busyKey === 'create' ? 'Creating...' : 'Create Product'}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {products.map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            {editingProdId === p.id ? (
              <div className="grid gap-3 sm:grid-cols-4">
                <input value={editProd.name} onChange={(e) => setEditProd({ ...editProd, name: e.target.value })} className={inputCls} />
                <input value={editProd.category} onChange={(e) => setEditProd({ ...editProd, category: e.target.value })} className={inputCls} />
                <select
                  value={editProd.fulfillmentType}
                  onChange={(e) => setEditProd({ ...editProd, fulfillmentType: e.target.value as 'key' | 'account_slot' | 'manual' })}
                  className={inputCls}
                >
                  <option value="account_slot">account_slot</option>
                  <option value="key">key</option>
                  <option value="manual">manual</option>
                </select>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked={editProd.isActive} onChange={(e) => setEditProd({ ...editProd, isActive: e.target.checked })} />
                  Visible in catalog
                </label>
                <textarea
                  rows={2}
                  placeholder="Details / Features (one per line)"
                  value={editProd.description}
                  onChange={(e) => setEditProd({ ...editProd, description: e.target.value })}
                  className={`${inputCls} sm:col-span-4`}
                />
                <div className="flex items-center gap-3 sm:col-span-2">
                  {(editImagePreview || editProd.currentImageUrl) && (
                    <img
                      src={editImagePreview || editProd.currentImageUrl || ''}
                      alt="Product preview"
                      className="h-12 w-18 rounded-lg border border-[#E2E6F5] object-cover"
                    />
                  )}
                  <div>
                    <input type="file" accept="image/*" onChange={(e) => pickImage(e, setEditImage)} className="text-xs" />
                    {fileError && <p className="mt-1 text-[11px] font-medium text-red-600">{fileError}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2 sm:justify-end">
                  <button
                    onClick={() => saveProduct(p.id)}
                    disabled={busyKey === `saveProd:${p.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F51A8] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {busyKey === `saveProd:${p.id}` && <Spinner />}
                    {busyKey === `saveProd:${p.id}` ? 'Saving...' : 'Save'}
                  </button>
                  <button onClick={() => { setEditingProdId(null); setEditImage(null); }} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {p.imageUrl && <img src={p.imageUrl} alt={p.name} className="h-12 w-16 rounded-lg border border-slate-200 bg-[#F8F9FF] p-1 object-contain" />}
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{p.name}</h3>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          p.isActive ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.isActive ? 'Active' : 'Hidden'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {p.category} · {p.fulfillmentType} · <span className="font-mono">/{p.slug}</span>
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditingProdId(p.id);
                      setEditImage(null);
                      setEditProd({
                        name: p.name,
                        category: p.category,
                        fulfillmentType: p.fulfillmentType,
                        description: p.description || '',
                        isActive: p.isActive,
                        currentImageUrl: p.imageUrl,
                      });
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setNewPlanFor(newPlanFor === p.id ? null : p.id)}
                    className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    Add plan
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[11px] font-medium text-slate-400">
                  <tr>
                    <th className="py-2">Plan</th>
                    <th className="py-2">Duration</th>
                    <th className="py-2">Sell Price</th>
                    <th className="py-2">Cost</th>
                    <th className="py-2">Margin</th>
                    <th className="py-2">Stock</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {p.plans.map((pl) =>
                    editingPlanId === pl.id ? (
                      <tr key={pl.id}>
                        <td className="py-2 pr-2"><input value={editPlan.name} onChange={(e) => setEditPlan({ ...editPlan, name: e.target.value })} className={inputCls} /></td>
                        <td className="py-2 pr-2"><input type="number" value={editPlan.durationDays} onChange={(e) => setEditPlan({ ...editPlan, durationDays: e.target.value })} className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs" /></td>
                        <td className="py-2 pr-2"><input type="number" value={editPlan.priceRs} onChange={(e) => setEditPlan({ ...editPlan, priceRs: e.target.value })} className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs" /></td>
                        <td className="py-2 pr-2"><input type="number" value={editPlan.costRs} onChange={(e) => setEditPlan({ ...editPlan, costRs: e.target.value })} className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs" /></td>
                        <td colSpan={3} className="py-2 text-right">
                          <button
                            onClick={() => savePlan(pl.id)}
                            disabled={busyKey === `savePlan:${pl.id}`}
                            className="mr-2 inline-flex items-center gap-1 rounded-md bg-[#3F51A8] px-2.5 py-1 font-semibold text-white disabled:opacity-60"
                          >
                            {busyKey === `savePlan:${pl.id}` && <Spinner className="h-3 w-3" />}
                            {busyKey === `savePlan:${pl.id}` ? 'Saving...' : 'Save'}
                          </button>
                          <button onClick={() => setEditingPlanId(null)} className="rounded-md border border-slate-200 px-2.5 py-1 text-slate-600">Cancel</button>
                        </td>
                      </tr>
                    ) : (
                      <tr key={pl.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 font-medium text-slate-800">{pl.name}</td>
                        <td className="py-2.5 text-slate-500">{pl.durationDays}d</td>
                        <td className="py-2.5 font-mono font-semibold tabular-nums text-slate-900">{formatNpr(pl.pricePaisa)}</td>
                        <td className="py-2.5 font-mono tabular-nums text-slate-500">{formatNpr(pl.costPaisa)}</td>
                        <td className="py-2.5 font-mono font-semibold tabular-nums text-emerald-600">{formatNpr(pl.pricePaisa - pl.costPaisa)}</td>
                        <td className="py-2.5">
                          {p.fulfillmentType === 'manual' ? (
                            <span className="text-slate-400">Manual</span>
                          ) : (
                            <span className={`font-mono ${pl.availableSlots < 3 ? 'font-semibold text-amber-600' : 'text-slate-700'}`}>
                              {pl.availableSlots}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            onClick={() => {
                              setEditingPlanId(pl.id);
                              setEditPlan({
                                name: pl.name,
                                durationDays: String(pl.durationDays),
                                priceRs: String(pl.pricePaisa / 100),
                                costRs: String(pl.costPaisa / 100),
                              });
                            }}
                            className="mr-3 font-semibold text-[#3F51A8] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deletePlan(pl.id)}
                            disabled={busyKey === `delPlan:${pl.id}`}
                            className="inline-flex items-center gap-1 font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                          >
                            {busyKey === `delPlan:${pl.id}` && <Spinner className="h-3 w-3" />}
                            {busyKey === `delPlan:${pl.id}` ? 'Deleting...' : 'Delete'}
                          </button>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            {newPlanFor === p.id && (
              <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div>
                  <label className={labelCls}>Plan Name</label>
                  <input placeholder="6 Months" value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Days</label>
                  <input type="number" value={newPlan.durationDays} onChange={(e) => setNewPlan({ ...newPlan, durationDays: e.target.value })} className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs" />
                </div>
                <div>
                  <label className={labelCls}>Sell (NPR)</label>
                  <input type="number" value={newPlan.priceRs} onChange={(e) => setNewPlan({ ...newPlan, priceRs: e.target.value })} className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs" />
                </div>
                <div>
                  <label className={labelCls}>Cost (NPR)</label>
                  <input type="number" value={newPlan.costRs} onChange={(e) => setNewPlan({ ...newPlan, costRs: e.target.value })} className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs" />
                </div>
                <button
                  onClick={() => addPlan(p.id)}
                  disabled={busyKey === `addPlan:${p.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F51A8] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {busyKey === `addPlan:${p.id}` && <Spinner />}
                  {busyKey === `addPlan:${p.id}` ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
