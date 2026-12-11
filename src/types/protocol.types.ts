import type {
  ConversationRole,
} from './conversation.types';

export type HelloPacket = {

  version: 1;

  type: 'hello';

  peerId: string;
};

export type GossipPacket = {

  version: 1;

  type: 'gossip';

  gossipId: string;

  content: string;

  createdAt: number;

  expiresAt: number;
};

export type GossipAckPacket = {

  version: 1;

  type: 'gossip_ack';

  gossipId: string;
};

export type ContextRequestPacket = {

  version: 1;

  type: 'context_request';

  requestId: string;

  gossipId: string;

  createdAt: number;

  expiresAt: number;
};

export type ContextRequestAckPacket = {

  version: 1;

  type: 'context_request_ack';

  requestId: string;

  accepted: boolean;
};

export type ConversationMessagePacket = {

  version: 1;

  type: 'conversation_message';

  messageId: string;

  requestId: string;

  senderRole: ConversationRole;

  content: string;
};

export type ConversationMessageAckPacket = {

  version: 1;

  type: 'conversation_message_ack';

  messageId: string;

  requestId: string;

  senderRole: ConversationRole;
};

export type ProtocolPacket =
  | HelloPacket
  | GossipPacket
  | GossipAckPacket
  | ContextRequestPacket
  | ContextRequestAckPacket
  | ConversationMessagePacket
  | ConversationMessageAckPacket;