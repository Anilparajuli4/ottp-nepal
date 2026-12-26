import Link from 'next/link';
import { CartButton, CartProvider } from '@/components/CartContext';
import { UserNav } from '@/components/UserNav';
import { VisitTracker } from '@/components/VisitTracker';
import { getWhatsAppUrl } from '@/lib/api';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F7FF] text-[#0F172A]">
      <VisitTracker />
      <CartProvider>
        <div className="h-1 w-full bg-gradient-to-r from-[#0B5CFF] via-[#6366F1] to-[#10B981]" />
        <header className="sticky top-0 z-40 border-b border-[#DCE3F7]/80 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6">
            <Link href="/" className="flex items-center">
              <img
                src="/images/logo.png"
                alt="SubPasal"
                fetchPriority="high"
                className="h-11 w-auto object-contain sm:h-12"
              />
            </Link>

            <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex">
              <Link href="/products" className="transition hover:text-[#0B5CFF]">Products</Link>
              <Link href="/#how-it-works" className="transition hover:text-[#0B5CFF]">How it works</Link>
              <Link href="/dashboard" className="transition hover:text-[#0B5CFF]">My orders</Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <CartButton />
              <UserNav />
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-16 bg-gradient-to-b from-[#0F172A] to-[#0B1120] text-slate-300">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-6">
            <div>
              <div className="inline-flex rounded-xl bg-white px-3 py-1.5 shadow-xs">
                <img
                  src="/images/logo.png"
                  alt="SubPasal"
                  className="h-7 w-auto object-contain"
                />
              </div>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-400">
                Nepal&apos;s digital subscription store — pay directly in NPR using Khalti or eSewa QR with fast verified delivery.
              </p>
              <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold">
                <span className="rounded-md bg-[#5C2D91] px-2 py-0.5 text-white">Khalti</span>
                <span className="rounded-md bg-[#60BB46] px-2 py-0.5 text-white">eSewa</span>
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-slate-200">NPR</span>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Navigation</h4>
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                <li><Link href="/products" className="hover:text-white">All Products</Link></li>
                <li><Link href="/#how-it-works" className="hover:text-white">How it works</Link></li>
                <li><Link href="/dashboard" className="hover:text-white">My Orders</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Support &amp; Verification</h4>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Daily 7:00 AM – 11:00 PM NPT. Credentials are encrypted and unlocked directly inside your dashboard.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/dashboard"
                  className="inline-block rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30 hover:bg-emerald-500/25"
                >
                  Track order status →
                </Link>
                <a
                  href={getWhatsAppUrl('Hi SubPasal, I want to ask about a subscription.')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1ebe5d]"
                >
                  WhatsApp Support
                </a>
              </div>
            </div>
          </div>
          <div className="border-t border-white/10 py-4 text-center text-xs text-slate-500">
            © {new Date().getFullYear()} SubPasal · Nepal
          </div>
        </footer>

        <a
          href={getWhatsAppUrl('Hi SubPasal, I want to buy a subscription.')}
          target="_blank"
          rel="noreferrer"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:scale-[1.03] hover:bg-[#1ebe5d]"
        >
          <span>WhatsApp</span>
        </a>
      </CartProvider>
    </div>
  );
}
