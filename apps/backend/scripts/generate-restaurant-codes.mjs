#!/usr/bin/env node
import { randomBytes, createHash } from 'node:crypto';

const amount = Number(process.argv[2] ?? 20);
if (!Number.isSafeInteger(amount) || amount < 1 || amount > 500) {
  console.error('Usage: node generate-restaurant-codes.mjs [count: 1..500]');
  process.exit(2);
}
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
for (let i = 0; i < amount; i++) {
  const bytes = randomBytes(20);
  let accumulator = 0;
  let bits = 0;
  let code = '';
  for (const byte of bytes) {
    accumulator = (accumulator << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      code += alphabet[(accumulator >> bits) & 31];
      accumulator &= (1 << bits) - 1;
    }
  }
  const formatted = code.match(/.{4}/g).join('-');
  const hash = createHash('sha256').update(code).digest('hex');
  console.log(`${formatted}\t${hash}`);
}
