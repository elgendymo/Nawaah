function rpcVerifyClaimCode(store: Map<string, any>, code: string, ownerUserId?: string | null, claim: boolean = false) {
  const row = store.get(code.toLowerCase());
  if (!row || row.revoked || (row.expiresAt && row.expiresAt < new Date())) {
    throw new Error('invalid_code');
  }
  if (claim) {
    if (row.ownerUserId && row.ownerUserId !== ownerUserId) {
      throw new Error('code_already_used');
    }
    if (!row.reusable && row.useCount > 0) {
      throw new Error('code_already_used');
    }
    row.ownerUserId = row.ownerUserId || ownerUserId || null;
    row.useCount += 1;
  }
  return { ...row };
}

describe('rpcVerifyClaimCode logic', () => {
  let store: Map<string, any>;

  beforeEach(() => {
    store = new Map();
    store.set('valid1', { code: 'valid1', useCount: 0, reusable: false, ownerUserId: null, revoked: false, expiresAt: null });
    store.set('revoked1', { code: 'revoked1', useCount: 0, reusable: false, ownerUserId: null, revoked: true, expiresAt: null });
    store.set('expired1', { code: 'expired1', useCount: 0, reusable: false, ownerUserId: null, revoked: false, expiresAt: new Date(Date.now() - 1000) });
    store.set('used1', { code: 'used1', useCount: 1, reusable: true, ownerUserId: 'u1', revoked: false, expiresAt: null });
    store.set('reuse1', { code: 'reuse1', useCount: 1, reusable: true, ownerUserId: 'u2', revoked: false, expiresAt: null });
  });

  it('existing valid code -> ok', () => {
    const row = rpcVerifyClaimCode(store, 'valid1');
    expect(row.code).toBe('valid1');
  });

  it('non-existent code -> invalid_code', () => {
    expect(() => rpcVerifyClaimCode(store, 'missing')).toThrow('invalid_code');
  });

  it('revoked/expired -> invalid_code', () => {
    expect(() => rpcVerifyClaimCode(store, 'revoked1')).toThrow('invalid_code');
    expect(() => rpcVerifyClaimCode(store, 'expired1')).toThrow('invalid_code');
  });

  it('already-used by different owner -> code_already_used', () => {
    expect(() => rpcVerifyClaimCode(store, 'used1', 'u2', true)).toThrow('code_already_used');
  });

  it('same owner re-use (reusable=true) -> ok', () => {
    const row = rpcVerifyClaimCode(store, 'reuse1', 'u2', true);
    expect(row.useCount).toBe(2);
  });
});
