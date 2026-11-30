/**
 * Utilitas untuk manajemen PIN dengan PBKDF2-SHA256
 */

const ITERATIONS = 100000;
const SALT_LENGTH = 16;
const HASH_LENGTH = 32;

/**
 * Generate salt acak untuk PIN baru
 */
export function generateSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
}

/**
 * Konversi buffer ke hex string
 */
function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Konversi hex string ke Uint8Array
 */
function hexToBuffer(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Hash PIN dengan PBKDF2-SHA256
 * @param pin PIN 6 digit (string)
 * @param salt Salt dalam bentuk Uint8Array
 * @returns Hex string dari hash
 */
export async function hashPIN(pin: string, salt: Uint8Array): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  
  const hashBuffer = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: ITERATIONS,
      hash: 'SHA-256'
    },
    keyMaterial,
    HASH_LENGTH * 8 // bits
  );
  
  return bufferToHex(hashBuffer);
}

/**
 * Verifikasi PIN dengan perbandingan waktu-konstan
 * @param inputPin PIN yang diinput user
 * @param storedHash Hash tersimpan
 * @param storedSalt Salt tersimpan (hex string)
 * @returns true jika cocok
 */
export async function verifyPIN(
  inputPin: string,
  storedHash: string,
  storedSalt: string
): Promise<boolean> {
  const salt = hexToBuffer(storedSalt);
  const inputHash = await hashPIN(inputPin, salt);
  
  // Perbandingan waktu-konstan untuk mencegah timing attack
  return constantTimeEqual(inputHash, storedHash);
}

/**
 * Perbandingan string dengan waktu konstan
 * Mencegah timing attack saat membandingkan hash
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  
  return result === 0;
}

/**
 * Konversi salt Uint8Array ke hex string untuk penyimpanan
 */
export function saltToHex(salt: Uint8Array): string {
  return bufferToHex(salt as unknown as ArrayBuffer);
}

/**
 * Validasi format PIN (6 digit)
 */
export function isValidPIN(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}
