export function genId(): string {
  // Browser first
  if (typeof globalThis !== 'undefined' && (globalThis as any).crypto) {
    const c: any = (globalThis as any).crypto;
    if (typeof c.randomUUID === 'function') return c.randomUUID();
    // RFC4122 v4 fallback
    const a = new Uint8Array(16); c.getRandomValues(a);
    a[6] = (a[6]! & 0x0f) | 0x40; a[8] = (a[8]! & 0x3f) | 0x80;
    const b = Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
    return `${b.slice(0,8)}-${b.slice(8,12)}-${b.slice(12,16)}-${b.slice(16,20)}-${b.slice(20)}`;
  }
  // Server/Node
  try {
    // lazy require to avoid bundling in client
    // eslint-disable-next-line
    const { randomUUID } = (eval('require') as any)('node:crypto') as { randomUUID: () => string };
    return randomUUID();
  } catch { /* noop */ }
  // Last resort
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random()*16|0, v = c==='x'?r:(r&0x3|0x8); return v.toString(16);
  });
}
