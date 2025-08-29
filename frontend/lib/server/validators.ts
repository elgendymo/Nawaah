import { VerifyAccessNext } from '@/lib/api/types';

export function coerceNext(value: unknown): VerifyAccessNext {
  const allowed: VerifyAccessNext[] = ['collect_contact','phase1','phase2','dashboard'];
  return allowed.includes(value as VerifyAccessNext) ? (value as VerifyAccessNext) : 'dashboard';
}
