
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

export type ProtocolPacket =
  | HelloPacket
  | GossipPacket
  | GossipAckPacket
  | ContextRequestPacket
  | ContextRequestAckPacket;
