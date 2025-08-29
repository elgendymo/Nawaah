import { cookies } from 'next/headers';
import { db } from './database';

export async function getMatchesForCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return [];
  return (db as any).getMatchesForCurrentUser(token);
}
