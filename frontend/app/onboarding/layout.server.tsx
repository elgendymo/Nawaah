import React from 'react';
import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import { apiFetch } from '@/lib/net/apiFetch';

export default async function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hdrs = await headers();
  const cookieStore = await cookies();
  const code = hdrs.get('x-access-code') || cookieStore.get('access_code')?.value;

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

  return <>{children}</>;
}
