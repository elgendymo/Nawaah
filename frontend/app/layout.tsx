import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/Header';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Nawaah - Meaningful Connections',
  description: 'Connect with like-minded people through shared interests and values',
  manifest: '/manifest.json',
  icons: {
    icon: '/assets/photos/nawaah-logo.png',
    apple: '/assets/photos/nawaah-logo.png',
  },
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <Header />
        {children}
      </body>
    </html>
  );
}
