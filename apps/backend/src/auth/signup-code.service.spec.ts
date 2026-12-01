import {
  createRestaurantSignupCode,
  hashRestaurantSignupCode,
  normalizeRestaurantSignupCode,
  SignupCodeService,
} from './signup-code.service';

describe('restaurant signup code utilities', () => {
  it('creates 32-character high-entropy codes using an unambiguous alphabet', () => {
    const code = createRestaurantSignupCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){7}$/);
    expect(normalizeRestaurantSignupCode(code)).toHaveLength(32);
  });

  it('normalizes case and separators before SHA-256 hashing', () => {
    const code = 'ABCD-EFGH-JKLM-NPQR-STUV-WXYZ-2345-6789';
    expect(normalizeRestaurantSignupCode(code.toLowerCase())).toBe(
      'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    );
    expect(hashRestaurantSignupCode(code)).toBe(
      hashRestaurantSignupCode(code.toLowerCase().replaceAll('-', '')),
    );
    expect(hashRestaurantSignupCode('bad-code')).toBeNull();
  });
});

describe('SignupCodeService.consume', () => {
  const code = 'D3SC-QMM8-PC8F-YNRR-4VH4-DSLL-R5ER-TBRC';

  it('claims a valid unexpired code with one conditional update', async () => {
    const tx = {
      restaurantSignupCode: {
        findUnique: jest.fn().mockResolvedValue({ id: 'code-id' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as any;
    const service = new SignupCodeService({} as any);
    await expect(service.consume(tx, code)).resolves.toBe('code-id');
    expect(tx.restaurantSignupCode.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'code-id',
          consumedAt: null,
          OR: expect.any(Array),
        }),
        data: { consumedAt: expect.any(Date) },
      }),
    );
  });

  it('returns no code when another request wins the atomic claim', async () => {
    const tx = {
      restaurantSignupCode: {
        findUnique: jest.fn().mockResolvedValue({ id: 'code-id' }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    } as any;
    const service = new SignupCodeService({} as any);
    await expect(service.consume(tx, code)).resolves.toBeNull();
  });

  it('does not query or consume malformed codes', async () => {
    const tx = {
      restaurantSignupCode: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
    } as any;
    const service = new SignupCodeService({} as any);
    await expect(service.consume(tx, 'not-an-invitation')).resolves.toBeNull();
    expect(tx.restaurantSignupCode.findUnique).not.toHaveBeenCalled();
  });
});
