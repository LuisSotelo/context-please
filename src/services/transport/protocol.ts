
import {
  GOSSIP_LIMITS,
  GOSSIP_EXPIRATION,
} from '../../constants/gossip.constants';

import {
  PROTOCOL_CONFIG,
} from '../../constants/protocol.constants';

import type {

  ProtocolPacket,

  WirePacket,

  SecurePayload,

} from '../../types/protocol.types';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PEER_ID_PATTERN =
  /^[0-9a-f]{64}$/i;

const PUBLIC_KEY_PATTERN =
  /^[0-9a-f]{64}$/;

const NONCE_PATTERN =
  /^[0-9a-f]{64}$/;

const SIGNATURE_PATTERN =
  /^[0-9a-f]{128}$/;

function isUuid(
  value: unknown
): value is string {

  return (
    typeof value === 'string' &&
    UUID_PATTERN.test(value)
  );
}

/**
 * Serialize an outgoing protocol packet.
 */
export function encodePacket(
  packet: ProtocolPacket
): string {

  return JSON.stringify(packet);
}

/**
 * Parse and validate an incoming protocol packet.
 */
export function decodePacket(
  raw: string
): ProtocolPacket | null {

  // Native transport also enforces the UTF-8 byte limit.
  if (
    typeof raw !== 'string' ||
    raw.length > PROTOCOL_CONFIG.MAX_PACKET_BYTES
  ) {
    return null;
  }

  try {

    const data = JSON.parse(raw);

    if (
      !data ||
      typeof data !== 'object' ||
      data.version !== PROTOCOL_CONFIG.VERSION
    ) {
      return null;
    }

    switch (data.type) {

      case 'hello': {

        if (

          typeof data.peerId !== 'string' ||

          !PEER_ID_PATTERN.test(data.peerId) ||

          typeof data.publicKey !== 'string' ||

          !PUBLIC_KEY_PATTERN.test(data.publicKey) ||

          typeof data.nonce !== 'string' ||

          !NONCE_PATTERN.test(data.nonce) ||

          typeof data.ephemeralPublicKey !== 'string' ||

          !PUBLIC_KEY_PATTERN.test(
            data.ephemeralPublicKey
          )

        ) {

          return null;
        }

        return {

          version: PROTOCOL_CONFIG.VERSION,

          type: 'hello',

          peerId: data.peerId.toLowerCase(),

          publicKey: data.publicKey,

          nonce: data.nonce,

          ephemeralPublicKey:
            data.ephemeralPublicKey,

        };
      }


      case 'auth_proof': {

        if (

          typeof data.signature !== 'string' ||

          !SIGNATURE_PATTERN.test(data.signature)

        ) {

          return null;
        }

        return {

          version: PROTOCOL_CONFIG.VERSION,

          type: 'auth_proof',

          signature: data.signature,

        };
      }


      case 'gossip': {

        const now = Date.now();

        if (
          !isUuid(data.gossipId) ||

          typeof data.content !== 'string' ||

          !data.content.trim() ||

          data.content.length >
            GOSSIP_LIMITS.MAX_CHARACTERS ||

          !Number.isSafeInteger(data.createdAt) ||

          !Number.isSafeInteger(data.expiresAt) ||

          data.createdAt >
            now + PROTOCOL_CONFIG.CLOCK_TOLERANCE ||

          data.expiresAt <= now ||

          data.expiresAt <= data.createdAt ||

          data.createdAt <= 0 ||

          data.expiresAt - data.createdAt >
            GOSSIP_EXPIRATION.PUBLICATION
        ) {

          return null;
        }

        return {
          version: PROTOCOL_CONFIG.VERSION,
          type: 'gossip',
          gossipId: data.gossipId.toLowerCase(),
          content: data.content.trim(),
          createdAt: data.createdAt,
          expiresAt: data.expiresAt,
        };
      }

      case 'gossip_ack':

        if (!isUuid(data.gossipId)) {
          return null;
        }

        return {
          version: PROTOCOL_CONFIG.VERSION,
          type: 'gossip_ack',
          gossipId: data.gossipId.toLowerCase(),
        };


      case 'context_request': {

        const now = Date.now();

        if (

            !isUuid(data.requestId) ||

            !isUuid(data.gossipId) ||

            !Number.isSafeInteger(data.createdAt) ||

            !Number.isSafeInteger(data.expiresAt) ||

            data.createdAt <= 0 ||

            data.createdAt >
            now + PROTOCOL_CONFIG.CLOCK_TOLERANCE ||

            data.expiresAt <= now ||

            data.expiresAt <= data.createdAt ||

            data.expiresAt - data.createdAt >
            GOSSIP_EXPIRATION.UNANSWERED

        ) {

            return null;
        }

        return {

            version: PROTOCOL_CONFIG.VERSION,

            type: 'context_request',

            requestId:
            data.requestId.toLowerCase(),

            gossipId:
            data.gossipId.toLowerCase(),

            createdAt: data.createdAt,

            expiresAt: data.expiresAt,

        };
        }

      case 'context_request_ack': {

        if (

            !isUuid(data.requestId) ||

            typeof data.accepted !== 'boolean'

        ) {

            return null;
        }

        return {

            version: PROTOCOL_CONFIG.VERSION,

            type: 'context_request_ack',

            requestId:
            data.requestId.toLowerCase(),

            accepted: data.accepted,

        };
        }

    case 'conversation_message': {

        if (

            !isUuid(data.messageId) ||

            !isUuid(data.requestId) ||

            (
            data.senderRole !== 'author' &&
            data.senderRole !== 'requester'
            ) ||

            typeof data.content !== 'string' ||

            !data.content.trim() ||

            data.content.length >
            GOSSIP_LIMITS.MAX_CHARACTERS

        ) {

            return null;
        }

        return {

            version: PROTOCOL_CONFIG.VERSION,

            type: 'conversation_message',

            messageId:
            data.messageId.toLowerCase(),

            requestId:
            data.requestId.toLowerCase(),

            senderRole: data.senderRole,

            content: data.content.trim(),

        };
        }

    case 'conversation_message_ack': {

        if (

            !isUuid(data.messageId) ||

            !isUuid(data.requestId) ||

            (
            data.senderRole !== 'author' &&
            data.senderRole !== 'requester'
            )

        ) {

            return null;
        }

        return {

            version: PROTOCOL_CONFIG.VERSION,

            type: 'conversation_message_ack',

            messageId:
            data.messageId.toLowerCase(),

            requestId:
            data.requestId.toLowerCase(),

            senderRole: data.senderRole,

        };
    }

    case 'secure_ready': {

      if (

        typeof data.sessionId !== 'string' ||

        !/^[0-9a-f]{64}$/.test(
          data.sessionId
        )

      ) {

        return null;
      }

      return {

        version: PROTOCOL_CONFIG.VERSION,

        type: 'secure_ready',

        sessionId: data.sessionId,

      };
    }


    case 'encrypted': {

      if (

        typeof data.sessionId !== 'string' ||

        !/^[0-9a-f]{64}$/.test(
          data.sessionId
        ) ||

        !Number.isSafeInteger(data.sequence) ||

        data.sequence <= 0 ||

        data.sequence > 0xffffffff ||

        typeof data.nonce !== 'string' ||

        !/^[0-9a-f]{48}$/.test(
          data.nonce
        ) ||

        typeof data.ciphertext !== 'string' ||

        data.ciphertext.length < 34 ||

        data.ciphertext.length > 3632 ||

        data.ciphertext.length % 2 !== 0 ||

        !/^[0-9a-f]+$/.test(
          data.ciphertext
        )

      ) {

        return null;
      }

      return {

        version: PROTOCOL_CONFIG.VERSION,

        type: 'encrypted',

        sessionId: data.sessionId,

        sequence: data.sequence,

        nonce: data.nonce,

        ciphertext: data.ciphertext,

      };
    }


      default:

        return null;
    }

  } catch {

    return null;
  }
}


/**
 * Decode packets received directly from
 * Nearby Connections.
 *
 * Plaintext application packets are forbidden.
 */
export function decodeWirePacket(
  raw: string
): WirePacket | null {

  const packet =
    decodePacket(raw);

  if (!packet) return null;

  switch (packet.type) {

    case 'hello':

    case 'auth_proof':

    case 'encrypted':

      return packet;

    default:

      return null;
  }
}

/**
 * Decode an already authenticated and
 * decrypted application payload.
 */
export function decodeSecurePayload(
  plaintext: string
): SecurePayload | null {

  const packet =
    decodePacket(plaintext);

  if (!packet) return null;

  switch (packet.type) {

    case 'secure_ready':

    case 'gossip':

    case 'gossip_ack':

    case 'context_request':

    case 'context_request_ack':

    case 'conversation_message':

    case 'conversation_message_ack':

      return packet;

    default:

      return null;
  }
}

