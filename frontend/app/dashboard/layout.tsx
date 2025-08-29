import { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import { getBaseUrl } from '@/lib/utils/baseUrl';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) {
    redirect('/login');
  }

  const baseUrl = getBaseUrl();
  const meRes = await fetch(`${baseUrl}/api/me`, {
    cache: 'no-store',
    headers: {
      cookie: `auth_token=${token}`,
    },
  });
  if (meRes.ok) {
    const data = await meRes.json();
    if (!data.active) {
      return <SuspendedScreen />;
    }
  }

  return <>{children}</>;
}
