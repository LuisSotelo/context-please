export type ContextRequestStatus =
  | 'unavailable'
  | 'queued'
  | 'delivered'
  | 'rejected'
  | 'expired';

export type ContextRequest = {

  id: string;

  gossipId: string;

  requesterRoutingId: string;

  createdAt: number;

  receivedAt: number;

  expiresAt: number;

  status: 'pending' | 'answered' | 'declined' | 'expired';

  lastActivityAt: number;
};

export type IncomingContextRequest =
  ContextRequest & {

    gossipContent: string;
  };

export type OutgoingContextRequest = {

  id: string;

  gossipId: string;

  authorRoutingId: string;

  createdAt: number;

  expiresAt: number;
};