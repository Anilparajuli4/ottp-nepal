import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'OTTP Backoffice — Admin Console',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#F8F9FF] text-[#172554]">{children}</div>;
}
