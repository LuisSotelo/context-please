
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

export type ProtocolPacket =
  | HelloPacket
  | GossipPacket
  | GossipAckPacket;
