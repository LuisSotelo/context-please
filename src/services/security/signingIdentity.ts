
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import {
  ed,
  bytesToHex,
  hexToBytes,
  encodeTranscript,
} from './crypto.utils';

const PRIVATE_KEY_STORAGE =
  'context_please_signing_key_v1';

type SigningIdentity = {

  privateKey: Uint8Array;

  publicKey: string;

  peerId: string;
};

export type PublicIdentity = {

  publicKey: string;

  peerId: string;
};

let identityPromise:
  Promise<SigningIdentity> | null = null;

// ========================================
// Derive a routing identity
// ========================================

export async function derivePeerId(
  publicKey: string
): Promise<string> {

  const bytes = hexToBytes(
    publicKey,
    32
  );

  const digest = await Crypto.digest(

    Crypto.CryptoDigestAlgorithm.SHA256,

    bytes
  );

  return bytesToHex(
    new Uint8Array(digest)
  );
}

// ========================================
// Initialize the signing identity
// ========================================

async function initializeIdentity():
  Promise<SigningIdentity> {

  const storedKey =
    await SecureStore.getItemAsync(
      PRIVATE_KEY_STORAGE
    );

  let privateKey: Uint8Array;

  if (storedKey !== null) {

    privateKey = hexToBytes(
      storedKey,
      32
    );

  } else {

    privateKey =
      await Crypto.getRandomBytesAsync(32);

    await SecureStore.setItemAsync(

      PRIVATE_KEY_STORAGE,

      bytesToHex(privateKey)
    );
  }

  const publicKeyBytes =
    await ed.getPublicKeyAsync(
      privateKey
    );

  const publicKey =
    bytesToHex(publicKeyBytes);

  const peerId =
    await derivePeerId(publicKey);

  return {

    privateKey,

    publicKey,

    peerId,

  };
}

function getSigningIdentity():
  Promise<SigningIdentity> {

  if (!identityPromise) {

    identityPromise =
      initializeIdentity().catch(error => {

        identityPromise = null;

        throw error;
      });
  }

  return identityPromise;
}

// ========================================
// Expose public identity
// ========================================

export async function getPublicIdentity():
  Promise<PublicIdentity> {

  const identity =
    await getSigningIdentity();

  return {

    publicKey: identity.publicKey,

    peerId: identity.peerId,

  };
}

// ========================================
// Sign authentication transcripts
// ========================================

export async function signTranscript(
  transcript: string
): Promise<string> {

  const identity =
    await getSigningIdentity();

  const signature =
    await ed.signAsync(

      encodeTranscript(transcript),

      identity.privateKey
    );

  return bytesToHex(signature);
}

// ========================================
// Verify authentication signatures
// ========================================

export async function verifyTranscript(
  publicKey: string,
  transcript: string,
  signature: string
): Promise<boolean> {

  try {

    return await ed.verifyAsync(

      hexToBytes(signature, 64),

      encodeTranscript(transcript),

      hexToBytes(publicKey, 32),

      { zip215: false }
    );

  } catch {

    return false;
  }
}
