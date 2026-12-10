
export type MessageType = 'hello';

export type StoredMessage = {
  id: string;
  type: MessageType;
  content: string;
  senderEndpointId: string;
  receivedAt: number;
};

export type IncomingMessage = {
  type: MessageType;
  content: string;
  senderEndpointId: string;
};
