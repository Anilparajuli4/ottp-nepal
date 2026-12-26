export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://subpasal.com').replace(/\/+$/, '');
export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '9779827497253';

export function getWhatsAppUrl(message: string): string {
  const digits = WHATSAPP_NUMBER.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('ottp_token');
}

export function formatNpr(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString('en-NP')}`;
}

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export function validateImageFile(file: File): string | null {
  if (!file.type.startsWith('image/')) {
    return 'Please select an image file (JPG, PNG, or WebP).';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `Image is ${(file.size / 1024 / 1024).toFixed(1)} MB — max allowed size is 4 MB.`;
  }
  return null;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText || 'Request failed');
  return data as T;
}

export async function fetchServerCatalog<T>(): Promise<T[]> {
  try {
    const res = await fetch(`${API_URL}/api/catalog/products`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { products?: T[] };
    return Array.isArray(data.products) ? data.products : [];
  } catch {
    return [];
  }
}
