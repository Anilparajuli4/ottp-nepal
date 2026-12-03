import Link from 'next/link';
import { CartButton, CartProvider } from '@/components/CartContext';
import { UserNav } from '@/components/UserNav';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FF] text-[#172554]">
      <CartProvider>
        <header className="sticky top-0 z-40 border-b border-[#E2E6F5] bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <Link href="/" className="flex items-center">
              <img
                src="/images/logo.png"
                alt="SubPasal"
                className="h-9 w-auto object-contain"
              />
            </Link>

            <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
              <Link href="/products" className="transition hover:text-[#3F51A8]">Products</Link>
              <Link href="/#how-it-works" className="transition hover:text-[#3F51A8]">How it works</Link>
              <Link href="/dashboard" className="transition hover:text-[#3F51A8]">My orders</Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <CartButton />
              <UserNav />
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-20 border-t border-[#E2E6F5] bg-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-6">
            <div>
              <img
                src="/images/logo.png"
                alt="SubPasal"
                className="h-8 w-auto object-contain"
              />
              <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-slate-500">
                Verified digital subscriptions, AI tools, and software licenses billed in NPR with QR &amp; wallet checkout.
              </p>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Navigation</h4>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                <li><Link href="/products" className="hover:text-[#3F51A8]">Products</Link></li>
                <li><Link href="/#how-it-works" className="hover:text-[#3F51A8]">How it works</Link></li>
                <li><Link href="/dashboard" className="hover:text-[#3F51A8]">My Orders</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Verification Hours</h4>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Daily 7:00 AM – 11:00 PM NPT. All credentials are stored encrypted and delivered inside your dashboard.
              </p>
              <Link
                href="/dashboard"
                className="mt-3 inline-block rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
              >
                Track order status
              </Link>
            </div>
          </div>
          <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">
            © {new Date().getFullYear()} SubPasal.
          </div>
        </footer>
      </CartProvider>
    </div>
  );
}
