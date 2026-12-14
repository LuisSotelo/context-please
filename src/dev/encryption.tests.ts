
import {

  generateEphemeralKeyPair,

  deriveSessionKeys,

} from '../services/security/keyExchange';

import {
  SecureChannel,
} from '../services/security/secureChannel';

import {

  bytesToHex,

  randomHex,

} from '../services/security/crypto.utils';

import {

  decodeWirePacket,

  decodeSecurePayload,

} from '../services/transport/protocol';

function assert(

  condition: boolean,

  label: string

): void {

  if (!condition) {

    throw new Error(
      `Encryption test failed: ${label}`
    );
  }

  console.log(`[PASS] ${label}`);
}

function modifyHex(value: string): string {

  return (

    (value[0] === '0' ? '1' : '0') +

    value.slice(1)

  );
}

export async function runEncryptionTests():
  Promise<void> {

  const aliceKeys =
    await generateEphemeralKeyPair();

  const bobKeys =
    await generateEphemeralKeyPair();

  const alice = {

    peerId: await randomHex(32),

    nonce: await randomHex(32),

    ephemeralPublicKey:
      aliceKeys.publicKey,

  };

  const bob = {

    peerId: await randomHex(32),

    nonce: await randomHex(32),

    ephemeralPublicKey:
      bobKeys.publicKey,

  };

  const aliceSession =
    deriveSessionKeys(

      aliceKeys.privateKey,

      alice,

      bob
    );

  const bobSession =
    deriveSessionKeys(

      bobKeys.privateKey,

      bob,

      alice
    );

  const aliceChannel =
    new SecureChannel(aliceSession);

  const bobChannel =
    new SecureChannel(bobSession);

  const newBob = {

    ...bob,

    nonce: await randomHex(32),

  };

  const newSession =
    deriveSessionKeys(

      bobKeys.privateKey,

      newBob,

      alice
    );

  const newChannel =
    new SecureChannel(newSession);

  try {

    // 1. Matching session identifiers.

    assert(

      aliceSession.sessionId ===
        bobSession.sessionId,

      'Matching session identifiers'
    );

    // 2. Matching directional keys.

    assert(

      bytesToHex(aliceSession.sendKey) ===
        bytesToHex(bobSession.receiveKey) &&

      bytesToHex(aliceSession.receiveKey) ===
        bytesToHex(bobSession.sendKey),

      'Matching directional keys'
    );

    // 3. Independent transmission keys.

    assert(

      bytesToHex(aliceSession.sendKey) !==
        bytesToHex(aliceSession.receiveKey),

      'Independent directional keys'
    );

    // 4. Encrypt and decrypt.

    const message =
      'Here is the context!';

    const packet =
      await aliceChannel.encrypt(message);

    assert(

      bobChannel.decrypt(packet) === message,

      'Successful encrypted transmission'
    );

    // 5. Reject replay.

    assert(

      bobChannel.decrypt(packet) === null,

      'Duplicate packet rejected'
    );

    // 6. Reverse direction.

    const reply =
      await bobChannel.encrypt(
        'Thanks for the context!'
      );

    assert(

      aliceChannel.decrypt(reply) ===
        'Thanks for the context!',

      'Bidirectional encryption'
    );

    // 7. Reject modified ciphertext.

    const original =
      await aliceChannel.encrypt(
        'Original message'
      );

    const tampered = {

      ...original,

      ciphertext:
        modifyHex(original.ciphertext),

    };

    assert(

      bobChannel.decrypt(tampered) === null,

      'Modified ciphertext rejected'
    );

    // 8. Tampered packets do not consume
    // legitimate sequence numbers.

    assert(

      bobChannel.decrypt(original) ===
        'Original message',

      'Valid packet survives tampering attempt'
    );

    // 9. Reject modified sequence numbers.

    const numbered =
      await aliceChannel.encrypt(
        'Sequence validation'
      );

    assert(

      bobChannel.decrypt({

        ...numbered,

        sequence: numbered.sequence + 1000,

      }) === null,

      'Modified sequence rejected'
    );

    // 10. Reject modified nonce.

    assert(

      bobChannel.decrypt({

        ...numbered,

        nonce: modifyHex(numbered.nonce),

      }) === null,

      'Modified nonce rejected'
    );

    // 11. Reject packets from another session.

    assert(

      newChannel.decrypt(numbered) === null,

      'Cross-session replay rejected'
    );

    // 12. Verify new sessions derive new keys.

    assert(

      bytesToHex(newSession.receiveKey) !==
        bytesToHex(bobSession.receiveKey),

      'New session derives different keys'
    );

    // 13. Reject packets under the wrong key
    // even when the session ID matches.

    const wrongKeyChannel =
      new SecureChannel({

        ...bobSession,

        receiveKey: newSession.receiveKey,

      });

    try {

      assert(

        wrongKeyChannel.decrypt(numbered) ===
          null,

        'Incorrect encryption key rejected'
      );

    } finally {

      wrongKeyChannel.destroy();
    }

    // 14. Authentic packet remains valid.

    assert(

      bobChannel.decrypt(numbered) ===
        'Sequence validation',

      'Authentication failure preserves replay state'
    );

    // 15. Support international text.

    const unicode =
      '¡Qué chisme! 日本語 👀';

    const unicodePacket =
      await aliceChannel.encrypt(unicode);

    assert(

      bobChannel.decrypt(unicodePacket) ===
        unicode,

      'Unicode encryption supported'
    );

    // 16. Accept out-of-order packets.

    const earlier =
      await aliceChannel.encrypt('Earlier');

    const later =
      await aliceChannel.encrypt('Later');

    assert(

      bobChannel.decrypt(later) === 'Later' &&

      bobChannel.decrypt(earlier) === 'Earlier',

      'Out-of-order delivery supported'
    );

    // 17. Reject sequences outside the
    // replay window, even if never received.

    const delayed =
      await aliceChannel.encrypt('Delayed');

    for (let i = 0; i < 128; i++) {

      const next =
        await aliceChannel.encrypt('Advance');

      bobChannel.decrypt(next);
    }

    assert(

      bobChannel.decrypt(delayed) === null,

      'Old sequence outside replay window rejected'
    );

    // 18. Reject oversized plaintext.

    let oversizedRejected = false;

    try {

      await aliceChannel.encrypt(
        'a'.repeat(1801)
      );

    } catch {

      oversizedRejected = true;
    }

    assert(

      oversizedRejected,

      'Oversized plaintext rejected'
    );

    // 19. Destroyed sessions reject packets.

    bobChannel.destroy();

    assert(

      bobChannel.decrypt(packet) === null,

      'Closed session rejects packets'
    );

    // 20. Destroyed sessions cannot encrypt.

    let closedRejected = false;

    try {

      await bobChannel.encrypt(
        'Closed session'
      );

    } catch {

      closedRejected = true;
    }

    assert(

      closedRejected,

      'Closed session cannot encrypt'
    );
    
    // 21. Reject plaintext application packets
    // on the actual transport.

    const plaintextGossip = JSON.stringify({

    version: 3,

    type: 'gossip',

    gossipId:
        '550e8400-e29b-41d4-a716-446655440000',

    content:
        'This packet must be encrypted.',

    createdAt: Date.now(),

    expiresAt: Date.now() + 60_000,

    });

    assert(

    decodeWirePacket(
        plaintextGossip
    ) === null,

    'Plaintext gossip rejected by wire decoder'
    );

    // 22. Accept valid internal payloads.

    assert(

    decodeSecurePayload(
        plaintextGossip
    )?.type === 'gossip',

    'Valid decrypted gossip accepted'
    );

    // 23. Reject legacy protocol versions.

    assert(

    decodeWirePacket(

        JSON.stringify({

        version: 2,

        type: 'hello',

        peerId: alice.peerId,

        })

    ) === null,

    'Legacy protocol rejected'
    );

    // 24. Reject plaintext session confirmation.

    assert(

    decodeWirePacket(

        JSON.stringify({

        version: 3,

        type: 'secure_ready',

        sessionId:
            aliceSession.sessionId,

        })

    ) === null,

    'Plaintext secure confirmation rejected'
    );

    // 25. Accept encrypted wire packets.

    assert(

    decodeWirePacket(
        JSON.stringify(packet)
    )?.type === 'encrypted',

    'Encrypted wire packet accepted'
    );

    // 26. Reject nested encrypted envelopes.

    assert(

    decodeSecurePayload(
        JSON.stringify(packet)
    ) === null,

    'Nested encrypted envelope rejected'
    );


    console.log(
      'All encryption self-tests passed.'
    );

  } finally {

    aliceChannel.destroy();

    bobChannel.destroy();

    newChannel.destroy();

    aliceKeys.privateKey.fill(0);

    bobKeys.privateKey.fill(0);

    aliceSession.sendKey.fill(0);

    aliceSession.receiveKey.fill(0);

    bobSession.sendKey.fill(0);

    bobSession.receiveKey.fill(0);

    newSession.sendKey.fill(0);

    newSession.receiveKey.fill(0);
  }
}
