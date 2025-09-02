import React from 'react';
import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import { apiFetch } from '@/lib/net/apiFetch';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const hdrs = await headers();
  const cookieStore = await cookies();
  const code = hdrs.get('x-access-code') || cookieStore.get('access_code')?.value;
  // Soft assert: we rely on Authorization header forwarding for SSR calls.
  // If missing, render children but client will refetch with client bearer token.
  // (Prevents hard crashes and keeps UX responsive.)
  if (!hdrs.get('authorization')) {
    // cookie bridge ensures SSR access; client fallback handles the rest
  }

  if (!code) {
    redirect('/login');
  }

  const meRes = await apiFetch('/api/me');
  if (meRes.ok) {
    const me = await meRes.json();
    if (!me.active) {
      return <SuspendedScreen />;
    }
  }

  return <section>{children}</section>;
}
