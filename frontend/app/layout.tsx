import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Nawaah - Meaningful Connections',
  description: 'Connect with like-minded people through shared interests and values',
  manifest: '/manifest.json',
  icons: {
    icon: '/assets/photos/nawaah-logo.png',
    apple: '/assets/photos/nawaah-logo.png',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'Nawaah - Meaningful Connections',
    description: 'Connect with like-minded people through shared interests and values',
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nawaah - Meaningful Connections',
    description: 'Connect with like-minded people through shared interests and values',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
