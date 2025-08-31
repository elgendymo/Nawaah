import { Analytics } from '@vercel/analytics/next';
import type { Metadata } from 'next';
import './globals.css';
import './islamic-styles.css';
import { ClientErrorInit } from '@/ui/ClientErrorInit';

export const metadata: Metadata = {
  title: 'Nawaah - Sacred Connections',
  description: 'Find your perfect match through shared Islamic values and meaningful connections',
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
        <ClientErrorInit />
        <Analytics />
      </body>
    </html>
  );
}
