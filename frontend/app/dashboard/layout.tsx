import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import jwt from 'jsonwebtoken';
import { envConfig } from '@/lib/server/envConfig';
import { db } from '@/lib/server/database';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) {
    redirect('/login');
  }

  const cfg = envConfig();
  const jwtSecret = cfg.jwtSecret;
  if (!jwtSecret) {
    redirect('/login');
  }

  let decoded: { userId: string; type: string };
  try {
    decoded = jwt.verify(token, jwtSecret) as { userId: string; type: string };
    if (decoded.type !== 'access') {
      redirect('/login');
    }
  } catch {
    redirect('/login');
  }

  const { data: user, error } = await db.getUserById(decoded.userId);
  if (error || !user) {
    redirect('/login');
  }

  const isActive = user.isActive ?? (user as any).is_active;
  if (!isActive) {
    return <SuspendedScreen />;
  }

  return <>{children}</>;
}

