
import {
  GOSSIP_LIMITS,
  GOSSIP_EXPIRATION,
} from '../../constants/gossip.constants';

import {
  PROTOCOL_CONFIG,
} from '../../constants/protocol.constants';

import type {
  ProtocolPacket,
} from '../../types/protocol.types';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PEER_ID_PATTERN =
  /^[0-9a-f]{64}$/i;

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

      case 'hello':

        if (
          typeof data.peerId !== 'string' ||
          !PEER_ID_PATTERN.test(data.peerId)
        ) {
          return null;
        }

        return {
          version: 1,
          type: 'hello',
          peerId: data.peerId.toLowerCase(),
        };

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

          data.expiresAt - data.createdAt >
            GOSSIP_EXPIRATION.PUBLICATION
        ) {

          return null;
        }

        return {
          version: 1,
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
          version: 1,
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

            version: 1,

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

            version: 1,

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

            version: 1,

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

            version: 1,

            type: 'conversation_message_ack',

            messageId:
            data.messageId.toLowerCase(),

            requestId:
            data.requestId.toLowerCase(),

            senderRole: data.senderRole,

        };
    }

      default:

        return null;
    }

  } catch {

    return null;
  }
}
