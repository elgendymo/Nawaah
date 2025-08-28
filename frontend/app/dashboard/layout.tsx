import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SuspendedScreen } from '@/components/SuspendedScreen';

const baseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_FRONTEND_URL ||
  'http://localhost:3000';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = cookies();
  const cookieHeader = cookieStore.toString();

  const authRes = await fetch(`${baseUrl}/api/auth/check`, {
    headers: { Cookie: cookieHeader },
    cache: 'no-store',
  });
  const authJson = await authRes.json();
  if (!authJson.authenticated) {
    redirect('/login');
  }

  const meRes = await fetch(`${baseUrl}/api/me`, {
    headers: { Cookie: cookieHeader },
    cache: 'no-store',
  });

  if (meRes.status === 403) {
    return <SuspendedScreen />;
  }

  const meJson = meRes.ok ? await meRes.json() : null;
  if (!meRes.ok || !meJson?.user) {
    redirect('/login');
  }

  if (!meJson.user.isActive) {
    return <SuspendedScreen />;
  }

  return <>{children}</>;
}

