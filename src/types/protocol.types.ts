
import type {
  ConversationRole,
} from './conversation.types';

import type {
  AuthHello,
  AuthProof,
} from '../services/security/peerAuthentication';

// ========================================
// Authentication packets
// ========================================

export type HelloPacket = AuthHello & {

  version: 2;

  type: 'hello';
};

export type AuthProofPacket = AuthProof & {

  version: 2;

  type: 'auth_proof';
};

// ========================================
// Gossip packets
// ========================================

export type GossipPacket = {

  version: 2;

  type: 'gossip';

  gossipId: string;

  content: string;

  createdAt: number;

  expiresAt: number;
};

export type GossipAckPacket = {

  version: 2;

  type: 'gossip_ack';

  gossipId: string;
};

// ========================================
// Context request packets
// ========================================

export type ContextRequestPacket = {

  version: 2;

  type: 'context_request';

  requestId: string;

  gossipId: string;

  createdAt: number;

  expiresAt: number;
};

export type ContextRequestAckPacket = {

  version: 2;

  type: 'context_request_ack';

  requestId: string;

  accepted: boolean;
};

// ========================================
// Conversation packets
// ========================================

export type ConversationMessagePacket = {

  version: 2;

  type: 'conversation_message';

  messageId: string;

  requestId: string;

  senderRole: ConversationRole;

  content: string;
};

export type ConversationMessageAckPacket = {

  version: 2;

  type: 'conversation_message_ack';

  messageId: string;

  requestId: string;

  senderRole: ConversationRole;
};

// ========================================
// Protocol union
// ========================================

export type ProtocolPacket =
  | HelloPacket
  | AuthProofPacket
  | GossipPacket
  | GossipAckPacket
  | ContextRequestPacket
  | ContextRequestAckPacket
  | ConversationMessagePacket
  | ConversationMessageAckPacket;
