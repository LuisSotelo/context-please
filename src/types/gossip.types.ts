import type {
  ContextRequestStatus,
} from './context.types';

export type GossipStatus =
  | 'unseen'
  | 'dismissed'
  | 'accepted'
  | 'expired'
  | 'evicted';

export type GossipDecision =
  | 'dismissed'
  | 'accepted';

/**
 * Gossip received from a nearby participant.
 */
export type IncomingGossip = {

  id: string;

  content: string;

  createdAt: number;

  expiresAt: number;

  authorRoutingId?: string | null;
};

/**
 * Gossip stored in the local discovery queue.
 */
export type StoredGossip = IncomingGossip & {

  receivedAt: number;
};

/**
 * Local record of previously encountered gossips.
 */
export type GossipHistory = {

  gossipId: string;

  status: GossipStatus;

  updatedAt: number;

  expiresAt: number;
};

export type GossipInsertResult =
  | 'inserted'
  | 'duplicate'
  | 'expired'
  | 'invalid';

export type GossipDecisionResult =
  | 'success'
  | 'not_found'
  | 'inbox_full'
  | 'expired';

/**
 * Conversation created after requesting context.
 */
export type ConversationStatus =
  | 'pending'
  | 'active'
  | 'closed'
  | 'expired';

export type Conversation = {

  id: string;

  gossipId: string;

  gossipContent: string;

  status: ConversationStatus;

  createdAt: number;

  lastActivityAt: number;

  authorRoutingId: string | null;

  requestStatus: ContextRequestStatus;
};
