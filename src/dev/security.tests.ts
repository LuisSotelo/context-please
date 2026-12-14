import * as Crypto from 'expo-crypto';

import {
  ed,
  bytesToHex,
} from '../services/security/crypto.utils';

import {
  getPublicIdentity,
  signTranscript,
  verifyTranscript,
  derivePeerId,
} from '../services/security/signingIdentity';

import {
  createAuthHello,
  createAuthProof,
  verifyAuthProof,
  validateAuthHello,
} from '../services/security/peerAuthentication';

import {
  generateEphemeralKeyPair,
} from '../services/security/keyExchange';

function assert(
  condition: boolean,
  label: string
): void {

  if (!condition) {

    throw new Error(
      `Security test failed: ${label}`
    );
  }

  console.log(`[PASS] ${label}`);
}

export async function runSecurityTests():
  Promise<void> {

  // 1. Verify stable local identity.

  const identityA =
    await getPublicIdentity();

  const identityB =
    await getPublicIdentity();

  assert(

    identityA.peerId === identityB.peerId,

    'Stable identity'
  );

  // 2. Verify signature generation.

  const message =
    'context-please:security:test';

  const signature =
    await signTranscript(message);

  assert(

    await verifyTranscript(

      identityA.publicKey,

      message,

      signature
    ),

    'Valid signature'
  );

  // 3. Reject modified content.

  assert(

    !(await verifyTranscript(

      identityA.publicKey,

      message + ':modified',

      signature
    )),

    'Modified content rejected'
  );

  // 4. Generate an independent test identity.

  const remotePrivateKey =
    await Crypto.getRandomBytesAsync(32);

  const remotePublicKey =
    bytesToHex(

      await ed.getPublicKeyAsync(
        remotePrivateKey
      )
    );

  assert(

    !(await verifyTranscript(

      remotePublicKey,

      message,

      signature
    )),

    'Incorrect public key rejected'
  );

  // 5. Create authentication challenges.

  const localEphemeral =
  await generateEphemeralKeyPair();

  const remoteEphemeral =
    await generateEphemeralKeyPair();

  const local =
    await createAuthHello(
      localEphemeral.publicKey
    );

  const remote = {

    peerId:
      await derivePeerId(remotePublicKey),

    publicKey: remotePublicKey,

    nonce: bytesToHex(
      await Crypto.getRandomBytesAsync(32)
    ),

    ephemeralPublicKey:
       remoteEphemeral.publicKey,

  };

  assert(

    await validateAuthHello(local),

    'Local public identity valid'
  );

  assert(

    await validateAuthHello(remote),

    'Remote public identity valid'
  );

  // 6. Reject a forged routing identity.

  assert(

    !(await validateAuthHello({

      ...remote,

      peerId: local.peerId,

    })),

    'Forged peer ID rejected'
  );

  // 7. Generate and validate local proof.

  const proof =
    await createAuthProof(local, remote);

  assert(

    await verifyAuthProof(

      remote,

      local,

      proof
    ),

    'Authentication proof valid'
  );

  // 8. Reject proof reuse with a new challenge.

  const newRemote = {

    ...remote,

    nonce: bytesToHex(
      await Crypto.getRandomBytesAsync(32)
    ),

  };

  assert(

    !(await verifyAuthProof(

      newRemote,

      local,

      proof
    )),

    'Old authentication proof rejected'
  );

  // 9. Reject modified signatures.

  const modifiedProof = {

    signature:

      (proof.signature[0] === '0'
        ? '1'
        : '0') +

      proof.signature.slice(1),

  };

  assert(

    !(await verifyAuthProof(

      remote,

      local,

      modifiedProof
    )),

    'Modified proof rejected'
  );

  console.log(
    'All cryptographic self-tests passed.'
  );
}
