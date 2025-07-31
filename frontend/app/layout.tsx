import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Shajrah Match - Halal Marriage Platform',
  description: 'A faith-first, decision-tree-based marriage platform for serious Muslims. Rooted in Islamic values. Grown through clarity. Matched with purpose.',
  keywords: 'halal, marriage, muslim, nikah, matrimony, islamic, faith',
  viewport: 'width=device-width, initial-scale=1',
  themeColor: '#10b981',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="islamic-pattern">
        <div className="min-h-screen flex flex-col">
          {children}
        </div>
      </body>
    </html>
  )
}
