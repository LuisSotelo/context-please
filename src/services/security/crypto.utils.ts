
import * as Crypto from 'expo-crypto';
import * as ed from '@noble/ed25519';

// Configure Ed25519 to use Expo's native SHA-512.
ed.hashes.sha512Async = async (
  message: Uint8Array
) => {

  const digest = await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA512,
    new Uint8Array(message)
  );

  return new Uint8Array(digest);
};

/**
 * Convert bytes to lowercase hexadecimal.
 */
export function bytesToHex(
  bytes: Uint8Array
): string {

  return Array.from(
    bytes,
    byte => byte.toString(16).padStart(2, '0')
  ).join('');
}

/**
 * Convert validated hexadecimal into bytes.
 */
export function hexToBytes(
  hex: string,
  expectedLength: number
): Uint8Array<ArrayBuffer> {

  if (
    hex.length !== expectedLength * 2 ||
    !/^[0-9a-f]+$/i.test(hex)
  ) {

    throw new Error(
      'Invalid hexadecimal value.'
    );
  }

  const bytes =
    new Uint8Array(expectedLength);

  for (let i = 0; i < expectedLength; i++) {

    bytes[i] = parseInt(
      hex.slice(i * 2, i * 2 + 2),
      16
    );
  }

  return bytes;
}

/**
 * Generate cryptographically secure random bytes.
 */
export async function randomHex(
  byteLength: number
): Promise<string> {

  const bytes =
    await Crypto.getRandomBytesAsync(
      byteLength
    );

  return bytesToHex(bytes);
}

/**
 * Encode an ASCII authentication transcript.
 */
export function encodeTranscript(
  value: string
): Uint8Array<ArrayBuffer> {

  if (/[^\x00-\x7F]/.test(value)) {

    throw new Error(
      'Invalid authentication transcript.'
    );
  }

  return Uint8Array.from(
    value,
    character => character.charCodeAt(0)
  );
}

export { ed };
