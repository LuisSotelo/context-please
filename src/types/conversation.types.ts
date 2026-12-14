
export type ConversationRole =
  | 'author'
  | 'requester';

export type MessageDirection =
  | 'incoming'
  | 'outgoing';

export type MessageDeliveryStatus =
  | 'queued'
  | 'delivered'
  | 'expired';

export type ConversationMessage = {

  id: string;

  requestId: string;

  role: ConversationRole;

  peerId: string;

  content: string;

  direction: MessageDirection;

  createdAt: number;

  deliveryStatus: MessageDeliveryStatus;
};

export type QueueMessageResult =
  | 'success'
  | 'invalid'
  | 'unavailable'
  | 'pending_message';

export type ReceiveMessageResult =
  | 'inserted'
  | 'duplicate'
  | 'rejected';
