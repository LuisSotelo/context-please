
import * as Crypto from 'expo-crypto';

import {
  x25519,
} from '@noble/curves/ed25519.js';

import {
  hkdf,
} from '@noble/hashes/hkdf.js';

import {
  sha256,
} from '@noble/hashes/sha2.js';

import {
  bytesToHex,
  hexToBytes,
  encodeTranscript,
} from './crypto.utils';

import type {
  EphemeralKeyPair,
  KeyExchangeIdentity,
  SessionKeys,
} from '../../types/security.types';

// ========================================
// Generate an ephemeral X25519 key pair
// ========================================

export async function generateEphemeralKeyPair():
  Promise<EphemeralKeyPair> {

  const privateKey =
    await Crypto.getRandomBytesAsync(32);

  const publicKey =
    bytesToHex(
      x25519.getPublicKey(privateKey)
    );

  return {

    privateKey,

    publicKey,

  };
}

// ========================================
// Build a deterministic session transcript
// ========================================

function buildSessionTranscript(
  local: KeyExchangeIdentity,
  remote: KeyExchangeIdentity
): string {

  const ordered =

    local.peerId < remote.peerId

      ? [local, remote]

      : [remote, local];

  return JSON.stringify([

    'context-please:secure-session:v3',

    ...ordered.map(identity => [

      identity.peerId,

      identity.nonce,

      identity.ephemeralPublicKey,

    ]),

  ]);
}

// ========================================
// Derive directional session keys
// ========================================

export function deriveSessionKeys(

  privateKey: Uint8Array,

  local: KeyExchangeIdentity,

  remote: KeyExchangeIdentity

): SessionKeys {

  if (local.peerId === remote.peerId) {

    throw new Error(
      'Cannot establish a session with self.'
    );
  }

  if (

    bytesToHex(
      x25519.getPublicKey(privateKey)
    ) !== local.ephemeralPublicKey

  ) {

    throw new Error(
      'Local ephemeral key mismatch.'
    );
  }

  // Validate identity and nonce encodings.
  hexToBytes(local.peerId, 32);
  hexToBytes(remote.peerId, 32);
  hexToBytes(local.nonce, 32);
  hexToBytes(remote.nonce, 32);

  const remotePublicKey =
    hexToBytes(

      remote.ephemeralPublicKey,

      32
    );

  const sharedSecret =
    x25519.getSharedSecret(

      privateKey,

      remotePublicKey
    );

  try {

    if (
      sharedSecret.every(byte => byte === 0)
    ) {

      throw new Error(
        'Invalid shared secret.'
      );
    }

    const transcript =
      encodeTranscript(

        buildSessionTranscript(
          local,
          remote
        )
      );

    const sessionHash =
      sha256(transcript);

    const firstKey = hkdf(

      sha256,

      sharedSecret,

      sessionHash,

      encodeTranscript(
        'context-please:v3:lower-to-higher'
      ),

      32
    );

    const secondKey = hkdf(

      sha256,

      sharedSecret,

      sessionHash,

      encodeTranscript(
        'context-please:v3:higher-to-lower'
      ),

      32
    );

    const localFirst =
      local.peerId < remote.peerId;

    return {

      sessionId:
        bytesToHex(sessionHash),

      sendKey:
        localFirst
          ? firstKey
          : secondKey,

      receiveKey:
        localFirst
          ? secondKey
          : firstKey,

    };

  } finally {

    sharedSecret.fill(0);
  }
}
