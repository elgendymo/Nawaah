import { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import { serverApiFetch } from '@/lib/net/apiFetch';

export default async function OnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) {
    redirect('/login');
  }

  const meRes = await serverApiFetch('/api/me', {
    headers: {
      Cookie: `auth_token=${token}`,
    },
  });
  if (meRes.ok) {
    const me = await meRes.json();
    if (!me.active) {
      return <SuspendedScreen />;
    }
  }

  return <>{children}</>;
}

