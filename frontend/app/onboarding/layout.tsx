import { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SuspendedScreen } from '@/components/SuspendedScreen';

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

  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.BASE_URL ||
    process.env.LOCALHOST ||
    'http://localhost:3000';

  const meRes = await fetch(`${baseUrl}/api/me`, {
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${token}`,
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

