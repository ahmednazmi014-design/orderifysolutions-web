import { hashShopSignupCode, normalizeShopSignupCode } from './shop.service';
describe('Shop signup code normalization', () => {
  const code = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  it('accepts case-insensitive pasted codes with spacing and dashes', () => {
    expect(
      normalizeShopSignupCode('abcd-efgh jklm-npqr stuv-wxyz 2345-6789'),
    ).toBe(code);
    expect(hashShopSignupCode(code.toLowerCase())).toBe(
      hashShopSignupCode(code),
    );
  });
  it('rejects malformed codes', () => {
    expect(normalizeShopSignupCode('short')).toBeNull();
    expect(hashShopSignupCode('invalid')).toBeNull();
  });
});
