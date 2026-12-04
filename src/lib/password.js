
// Build 7: password hashing with scrypt from node:crypto.
//
// Never store a password. Store a hash: a one-way scramble that is slow on
// purpose, so guessing millions of passwords takes too long. Every password gets
// its own random salt, so two people with the same password get different hashes.
//
// The stored text looks like  scrypt:<salt>:<hash>  (both in base64).

import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

export async function hashPassword(password) {
  const salt = randomBytes(SALT_LENGTH);
  const key = await scryptAsync(password, salt, KEY_LENGTH);
  return `scrypt:${salt.toString('base64')}:${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const parts = String(stored ?? '').split(':');

  // Reject missing fields or unexpected extra fields.
  if (parts.length !== 3) return false;

  const [scheme, saltText, keyText] = parts;
  if (scheme !== 'scrypt' || !saltText || !keyText) return false;

  const salt = Buffer.from(saltText, 'base64');
  const expected = Buffer.from(keyText, 'base64');

  // Reject decoded values with unexpected lengths before running scrypt.
  if (salt.length !== SALT_LENGTH || expected.length !== KEY_LENGTH) {
    return false;
  }

  const actual = await scryptAsync(password, salt, KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}
