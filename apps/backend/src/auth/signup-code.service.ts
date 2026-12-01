import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 32;
const HASH_RE = /^[a-f0-9]{64}$/i;

/** Codes are case-insensitive and may be pasted with dashes or whitespace. */
export function normalizeRestaurantSignupCode(input: string): string | null {
  const normalized = input.toUpperCase().replace(/[\s-]/g, '');
  return /^[A-Z2-9]{32}$/.test(normalized) ? normalized : null;
}

export function hashRestaurantSignupCode(input: string): string | null {
  const normalized = normalizeRestaurantSignupCode(input);
  return normalized
    ? createHash('sha256').update(normalized, 'utf8').digest('hex')
    : null;
}

/** 160 bits from the CSPRNG, encoded with an alphabet that avoids 0/O and 1/I. */
export function createRestaurantSignupCode(): string {
  const bytes = randomBytes(20);
  let buffer = 0;
  let bits = 0;
  let encoded = '';
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      encoded += CODE_ALPHABET[(buffer >> bits) & 31];
      buffer &= (1 << bits) - 1;
    }
  }
  if (encoded.length !== CODE_LENGTH) {
    throw new Error('Could not encode restaurant signup code');
  }
  return encoded.match(/.{4}/g)!.join('-');
}

@Injectable()
export class SignupCodeService implements OnApplicationBootstrap {
  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    const configured = process.env.RESTAURANT_SIGNUP_CODE_HASHES ?? '';
    const hashes = [...new Set(configured.split(/[\s,]+/).filter((value) => HASH_RE.test(value)))];
    if (hashes.length === 0) return;

    await this.prisma.restaurantSignupCode.createMany({
      data: hashes.map((codeHash) => ({ codeHash: codeHash.toLowerCase() })),
      skipDuplicates: true,
    });
  }

  countAvailable() {
    const now = new Date();
    return this.prisma.restaurantSignupCode.count({
      where: {
        consumedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    });
  }

  /**
   * Atomically claims a valid code inside the restaurant-creation transaction.
   * Returning null means unknown, expired, or already redeemed; a surrounding
   * transaction rollback restores the code if restaurant provisioning fails.
   */
  async consume(
    tx: Prisma.TransactionClient,
    input: string,
  ): Promise<string | null> {
    const codeHash = hashRestaurantSignupCode(input);
    if (!codeHash) return null;

    const now = new Date();
    const candidate = await tx.restaurantSignupCode.findUnique({
      where: { codeHash },
      select: { id: true },
    });
    if (!candidate) return null;

    const claimed = await tx.restaurantSignupCode.updateMany({
      where: {
        id: candidate.id,
        consumedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      data: { consumedAt: now },
    });
    return claimed.count === 1 ? candidate.id : null;
  }
}
