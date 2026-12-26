import type { Metadata } from 'next';
import Script from 'next/script';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { SITE_URL } from '@/lib/api';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

const titleDefault = 'SubPasal — Digital Subscriptions & Software in Nepal (NPR)';
const descriptionDefault =
  'SubPasal is Nepal’s digital subscription marketplace. Buy Netflix 4K, ChatGPT Plus, CapCut Pro, Adobe Creative Cloud, Replit Core, Zoom Pro, Apple Music, and Surfshark VPN in NPR via Khalti or eSewa QR.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: titleDefault,
    template: '%s | SubPasal',
  },
  description: descriptionDefault,
  applicationName: 'SubPasal',
  keywords: [
    'SubPasal',
    'SubPasal Nepal',
    'subpasal.com',
    'digital subscriptions Nepal',
    'Netflix Nepal NPR',
    'ChatGPT Plus Nepal',
    'CapCut Pro Nepal',
    'Adobe Creative Cloud Nepal',
    'Replit Core Nepal',
    'Zoom Pro Nepal',
    'Apple Music Nepal',
    'Surfshark VPN Nepal',
    'buy subscription Khalti eSewa',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    siteName: 'SubPasal',
    title: titleDefault,
    description: descriptionDefault,
    url: SITE_URL,
    locale: 'en_US',
    images: [
      {
        url: '/images/logo.png',
        alt: 'SubPasal — Shop Smart, Live Better',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: titleDefault,
    description: descriptionDefault,
    images: ['/images/logo.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} scroll-smooth`}>
      <body className="font-sans text-zinc-900 antialiased selection:bg-zinc-900 selection:text-white">
        {children}
        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
