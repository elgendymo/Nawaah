import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/Header';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Shajrah Match - Faith-First Marriage Platform',
  description: 'A faith-first, decision-tree-based marriage platform for serious Muslims. Rooted in Islamic values. Grown through clarity. Matched with purpose.',
  keywords: ['islamic marriage', 'muslim matchmaking', 'shajrah match', 'halal marriage'],
  authors: [{ name: 'Shajrah Match Team' }],
  creator: 'Shajrah Match',
  publisher: 'Shajrah Match',
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon-16x16.png',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#059669' },
  ],
  colorScheme: 'light dark',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.className} bg-emerald-50 text-sage-500`}>
        <Header />
        <main className="container mx-auto p-4">{children}</main>
      </body>
    </html>
  );
}
