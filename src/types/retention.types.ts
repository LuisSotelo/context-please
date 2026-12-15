export type CleanupResult = {

  expiredGossips: number;

  removedConversations: number;

  removedContextRequests: number;

  removedMessages: number;

  removedPublications: number;

  removedHistory: number;

  removedReceipts: number;

  expiredPublications: number;
};

export type LocalDataSnapshot = {

  discoveryCount: number;

  conversationCount: number;

  publicationCount: number;

  messageCount: number;

  requestCount: number;

  blockedPeerCount: number;
};