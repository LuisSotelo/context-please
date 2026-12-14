
export type EphemeralKeyPair = {

  privateKey: Uint8Array;

  publicKey: string;
};

export type KeyExchangeIdentity = {

  peerId: string;

  nonce: string;

  ephemeralPublicKey: string;
};

export type SessionKeys = {

  sessionId: string;

  sendKey: Uint8Array;

  receiveKey: Uint8Array;
};

export type EncryptedPacket = {

  version: 3;

  type: 'encrypted';

  sessionId: string;

  sequence: number;

  nonce: string;

  ciphertext: string;
};
