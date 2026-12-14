
export type BlockedPeer = {

  peerId: string;

  blockedAt: number;
};

export type BlockPeerResult =
  | 'success'
  | 'already_blocked'
  | 'invalid';
