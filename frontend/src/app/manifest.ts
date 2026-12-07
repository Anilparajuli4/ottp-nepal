import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SubPasal — Digital Subscriptions in Nepal',
    short_name: 'SubPasal',
    description:
      'Buy verified OTT, AI, and SaaS subscriptions in Nepal with Khalti or eSewa QR.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#3f51a8',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}

