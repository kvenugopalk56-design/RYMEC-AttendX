import crypto from 'crypto';
import { env } from '../config/env';

const CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * Cryptographically secure 6-character uppercase alphanumeric generator (A-Z, 0-9).
 */
export function generateDynamicCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    const idx = crypto.randomInt(0, CODE_ALPHABET.length);
    code += CODE_ALPHABET[idx];
  }
  return code;
}

/**
 * Hashes an attendance code using HMAC-SHA256 keyed by CODE_HMAC_SECRET + sessionId.
 */
export function hashAttendanceCode(rawCode: string, sessionId: string): string {
  const normalized = rawCode.trim().toUpperCase();
  return crypto
    .createHmac('sha256', env.CODE_HMAC_SECRET)
    .update(`${sessionId}:${normalized}`)
    .digest('hex');
}

/**
 * Timing-safe comparison between candidate code and stored HMAC hash.
 */
export function verifyAttendanceCodeHash(rawCode: string, sessionId: string, expectedHash: string): boolean {
  const candidateHash = hashAttendanceCode(rawCode, sessionId);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Extracts /24 IPv4 prefix or IPv6 /48 prefix for campus subnet anomaly checks.
 */
export function extractSubnetPrefix(ip?: string | null): string {
  if (!ip) return 'unknown';
  const cleaned = ip.replace(/^::ffff:/, '');
  if (cleaned === '::1' || cleaned === '127.0.0.1') return 'localhost';
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    return parts.slice(0, 3).join('.');
  }
  return cleaned.split(':').slice(0, 3).join(':');
}
