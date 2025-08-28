import { VerifyAccessNext } from '@/lib/api/types';

export function coerceNext(value: unknown): VerifyAccessNext {
  const allowed: VerifyAccessNext[] = ['collect_contact','enter_email','check_email','dashboard'];
  return allowed.includes(value as VerifyAccessNext) ? (value as VerifyAccessNext) : 'dashboard';
}
