'use client';

import { useEffect, useState } from 'react';
import { apiFetch, formatNpr, validateImageFile } from '@/lib/api';
import { Spinner } from '@/components/Spinner';

export interface CreatedQrOrder {
  order: { remarksCode: string; totalPaisa: number };
  items: Array<{ planId: string; quantity: number; customerTargetEmail?: string }>;
  qrImageUrl: string | null;
  qrMode?: 'dynamic_emv' | 'static_image' | 'test_qr';
  qrLabel?: string;
}

export function QrPaymentForm({
  createdOrder,
  onSubmitted,
  onError,
}: {
  createdOrder: CreatedQrOrder;
  onSubmitted: () => void;
  onError: (msg: string) => void;
}) {
  const [gatewayRefId, setGatewayRefId] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!receipt) {
      setReceiptPreview(null);
      return;
    }
    const url = URL.createObjectURL(receipt);
    setReceiptPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [receipt]);

  async function submitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!gatewayRefId.trim()) {
      onError('Please enter the Transaction / Reference ID from your payment app.');
      return;
    }
    if (!receipt) {
      onError('Please upload your payment screenshot (max 5 MB).');
      return;
    }
    onError('');
    setSubmitting(true);
    const form = new FormData();
    form.append('gatewayRefId', gatewayRefId.trim());
    form.append('remarksCode', createdOrder.order.remarksCode);
    form.append('itemsJson', JSON.stringify(createdOrder.items));
    form.append('receipt', receipt);
    try {
      await apiFetch('/api/orders/submit', {
        method: 'POST',
        body: form,
      });
      setGatewayRefId('');
      setReceipt(null);
      onSubmitted();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submitProof} className="space-y-4">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
        {createdOrder.qrMode === 'dynamic_emv' ? (
          <>
            Scan QR to pay <strong className="font-mono">{formatNpr(createdOrder.order.totalPaisa)}</strong>{' '}
            (amount &amp; remarks <strong className="font-mono">{createdOrder.order.remarksCode}</strong> pre-filled).
          </>
        ) : (
          <>
            Scan this QR with <strong>Khalti</strong> and transfer{' '}
            <strong className="font-mono">{formatNpr(createdOrder.order.totalPaisa)}</strong>. Enter{' '}
            <strong className="rounded border border-amber-200 bg-white px-1.5 py-0.5 font-mono text-[#3F51A8]">
              {createdOrder.order.remarksCode}
            </strong>{' '}
            in the Remarks / Note field.
          </>
        )}
      </div>

      {createdOrder.qrImageUrl && (
        <div className="flex flex-col items-center gap-2">
          <img
            src={createdOrder.qrImageUrl}
            alt="Khalti Payment QR"
            className="aspect-square w-full max-w-[360px] rounded-xl border border-[#E2E6F5] bg-white p-1.5 object-contain shadow-sm"
          />
          {createdOrder.qrLabel && (
            <p className="text-xs font-semibold text-[#172554]">{createdOrder.qrLabel}</p>
          )}
          {createdOrder.qrMode === 'test_qr' && (
            <span className="text-[10px] text-slate-400">
              Test QR (configure MANUAL_QR_IMAGE_URL in backend/.env)
            </span>
          )}
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Transaction / Reference ID</label>
        <input
          type="text"
          required
          placeholder="e.g. 00A98B123"
          value={gatewayRefId}
          onChange={(e) => setGatewayRefId(e.target.value)}
          className="w-full rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-3 py-2 text-sm text-[#172554] focus:border-[#3F51A8] focus:bg-white focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Payment Screenshot (max 5 MB)</label>
        {receiptPreview && (
          <img
            src={receiptPreview}
            alt="Receipt preview"
            className="mb-2 h-24 w-24 rounded-lg border border-[#E2E6F5] object-cover"
          />
        )}
        <input
          type="file"
          accept="image/*"
          required
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            if (!file) {
              setReceipt(null);
              return;
            }
            const err = validateImageFile(file);
            if (err) {
              onError(err);
              e.target.value = '';
              setReceipt(null);
              return;
            }
            onError('');
            setReceipt(file);
          }}
          className="w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-[#E2E6F5] file:bg-[#F8F9FF] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#172554]"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3F51A8] py-2.5 text-sm font-semibold text-white hover:bg-[#334391] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting && <Spinner />}
        {submitting ? 'Submitting Proof...' : 'Submit Payment Proof'}
      </button>
    </form>
  );
}

