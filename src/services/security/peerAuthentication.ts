
import {
  randomHex,
} from './crypto.utils';

import {
  getPublicIdentity,
  derivePeerId,
  signTranscript,
  verifyTranscript,
} from './signingIdentity';

export type AuthHello = {

  peerId: string;

  publicKey: string;

  nonce: string;

  ephemeralPublicKey: string;
};

export type AuthProof = {

  signature: string;
};

const HEX_32_BYTES =
  /^[0-9a-f]{64}$/;

const HEX_64_BYTES =
  /^[0-9a-f]{128}$/;

// ========================================
// Create a fresh authentication challenge
// ========================================

export async function createAuthHello(
  ephemeralPublicKey: string
): Promise<AuthHello> {

  if (
    !HEX_32_BYTES.test(ephemeralPublicKey)
  ) {

    throw new Error(
      'Invalid ephemeral public key.'
    );
  }

  const identity =
    await getPublicIdentity();

  return {

    peerId: identity.peerId,

    publicKey: identity.publicKey,

    nonce: await randomHex(32),

    ephemeralPublicKey,

  };
}

// ========================================
// Validate remote public identity
// ========================================

export async function validateAuthHello(
  hello: AuthHello
): Promise<boolean> {

  try {

    if (

      !HEX_32_BYTES.test(hello.peerId) ||

      !HEX_32_BYTES.test(hello.publicKey) ||

      !HEX_32_BYTES.test(hello.nonce) ||

      !HEX_32_BYTES.test(
        hello.ephemeralPublicKey
      )

    ) {

      return false;
    }

    const expectedPeerId =
      await derivePeerId(
        hello.publicKey
      );

    return expectedPeerId === hello.peerId;

  } catch {

    return false;
  }
}

// ========================================
// Build a deterministic signed transcript
// ========================================

function buildTranscript(
  signer: AuthHello,
  recipient: AuthHello
): string {

  return JSON.stringify([

    'context-please:peer-auth:v3',

    signer.peerId,

    signer.publicKey,

    signer.nonce,

    signer.ephemeralPublicKey,

    recipient.peerId,

    recipient.publicKey,

    recipient.nonce,

    recipient.ephemeralPublicKey,

  ]);
}

// ========================================
// Generate proof of private key ownership
// ========================================

export async function createAuthProof(
  local: AuthHello,
  remote: AuthHello
): Promise<AuthProof> {

  const identity =
    await getPublicIdentity();

  if (

    identity.peerId !== local.peerId ||

    identity.publicKey !== local.publicKey ||

    !(await validateAuthHello(local)) ||

    !(await validateAuthHello(remote)) ||

    local.peerId === remote.peerId

  ) {

    throw new Error(
      'Invalid authentication identities.'
    );
  }

  const signature =
    await signTranscript(

      buildTranscript(local, remote)
    );

  return { signature };
}

// ========================================
// Verify remote private key ownership
// ========================================

export async function verifyAuthProof(
  local: AuthHello,
  remote: AuthHello,
  proof: AuthProof
): Promise<boolean> {

  try {

    if (

      !HEX_64_BYTES.test(proof.signature) ||

      local.peerId === remote.peerId ||

      !(await validateAuthHello(local)) ||

      !(await validateAuthHello(remote))

    ) {

      return false;
    }

    return await verifyTranscript(

      remote.publicKey,

      buildTranscript(remote, local),

      proof.signature
    );

  } catch {

    return false;
  }
}
