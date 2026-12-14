
import type {
  ConversationRole,
} from './conversation.types';

import type {
  AuthHello,
  AuthProof,
} from '../services/security/peerAuthentication';

import type {
  EncryptedPacket,
} from './security.types';

// ========================================
// Authentication packets
// ========================================

export type HelloPacket = AuthHello & {

  version: 3;

  type: 'hello';
};

export type AuthProofPacket = AuthProof & {

  version: 3;

  type: 'auth_proof';
};

// ========================================
// Encrypted session confirmation
// ========================================

export type SecureReadyPacket = {

  version: 3;

  type: 'secure_ready';

  sessionId: string;
};

// ========================================
// Gossip packets
// ========================================

export type GossipPacket = {

  version: 3;

  type: 'gossip';

  gossipId: string;

  content: string;

  createdAt: number;

  expiresAt: number;
};

export type GossipAckPacket = {

  version: 3;

  type: 'gossip_ack';

  gossipId: string;
};

// ========================================
// Context requests
// ========================================

export type ContextRequestPacket = {

  version: 3;

  type: 'context_request';

  requestId: string;

  gossipId: string;

  createdAt: number;

  expiresAt: number;
};

export type ContextRequestAckPacket = {

  version: 3;

  type: 'context_request_ack';

  requestId: string;

  accepted: boolean;
};

// ========================================
// Conversation messages
// ========================================

export type ConversationMessagePacket = {

  version: 3;

  type: 'conversation_message';

  messageId: string;

  requestId: string;

  senderRole: ConversationRole;

  content: string;
};

export type ConversationMessageAckPacket = {

  version: 3;

  type: 'conversation_message_ack';

  messageId: string;

  requestId: string;

  senderRole: ConversationRole;
};

// ========================================
// Internal application packets
// ========================================

export type ApplicationPacket =
  | GossipPacket
  | GossipAckPacket
  | ContextRequestPacket
  | ContextRequestAckPacket
  | ConversationMessagePacket
  | ConversationMessageAckPacket;

// ========================================
// Packets carried inside encryption
// ========================================

export type SecurePayload =
  | SecureReadyPacket
  | ApplicationPacket;

// ========================================
// Packets allowed on the actual transport
// ========================================

export type WirePacket =
  | HelloPacket
  | AuthProofPacket
  | EncryptedPacket;

export type ProtocolPacket =
  | WirePacket
  | SecurePayload;
