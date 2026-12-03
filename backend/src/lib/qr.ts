import QRCode from 'qrcode';

interface TlvEntry {
  tag: string;
  value: string;
}

function parseTlv(raw: string): TlvEntry[] {
  const entries: TlvEntry[] = [];
  let i = 0;
  while (i + 4 <= raw.length) {
    const tag = raw.slice(i, i + 2);
    const len = Number(raw.slice(i + 2, i + 4));
    if (!Number.isInteger(len) || len < 0 || i + 4 + len > raw.length) break;
    entries.push({ tag, value: raw.slice(i + 4, i + 4 + len) });
    i += 4 + len;
  }
  return entries;
}

function formatTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildDynamicEmvQr(
  baseQrString: string,
  amountPaisa: number,
  remarksCode: string
): string {
  const entries = parseTlv(baseQrString.trim()).filter((e) => e.tag !== '63');
  const map = new Map(entries.map((e) => [e.tag, e.value]));

  map.set('01', '12'); // 12 = dynamic amount-locked QR
  map.set('54', (amountPaisa / 100).toFixed(2));

  const sub62 = new Map(parseTlv(map.get('62') || '').map((e) => [e.tag, e.value]));
  sub62.set('05', remarksCode);
  const sub62Str = [...sub62.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([t, v]) => formatTlv(t, v))
    .join('');
  map.set('62', sub62Str);

  const body = [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([t, v]) => formatTlv(t, v))
    .join('');

  const withCrcPrefix = `${body}6304`;
  return `${withCrcPrefix}${crc16Ccitt(withCrcPrefix)}`;
}

export async function generateOrderQr(
  amountPaisa: number,
  remarksCode: string
): Promise<{
  qrImageUrl: string;
  qrMode: 'dynamic_emv' | 'static_image' | 'test_qr';
  qrLabel?: string;
}> {
  const qrOpts = { width: 360, margin: 4, errorCorrectionLevel: 'M' as const };

  // ── Mode 1: EMVCo Bank/Fonepay/NepalPay QR (starts with 000201) ──────────
  const baseQr = process.env.BASE_QR_STRING?.trim();
  if (baseQr && baseQr.startsWith('000201')) {
    const emv = buildDynamicEmvQr(baseQr, amountPaisa, remarksCode);
    const qrImageUrl = await QRCode.toDataURL(emv, qrOpts);
    return { qrImageUrl, qrMode: 'dynamic_emv' };
  }

  // ── Mode 2: Static image URL (original Khalti/eSewa screenshot) ──────────
  const staticUrl = process.env.MANUAL_QR_IMAGE_URL?.trim();
  if (staticUrl) {
    const khaltiId = process.env.KHALTI_ID?.trim();
    const khaltiName = process.env.KHALTI_NAME?.trim();
    const qrLabel = khaltiId
      ? `Scan with Khalti · ${khaltiName || ''} (${khaltiId})`.trim()
      : undefined;
    return { qrImageUrl: staticUrl, qrMode: 'static_image', qrLabel };
  }

  // ── Fallback: test QR ─────────────────────────────────────────────────────
  const testPayload = `OTTP-TEST|NPR:${(amountPaisa / 100).toFixed(2)}|REF:${remarksCode}`;
  const qrImageUrl = await QRCode.toDataURL(testPayload, qrOpts);
  return { qrImageUrl, qrMode: 'test_qr' };
}
