
export const GOSSIP_LIMITS = {

  // Maximum number of pending discovery cards.
  DISCOVERY_QUEUE: 50,

  // Maximum active or pending conversations.
  ACTIVE_CONVERSATIONS: 10,

  // Maximum number of new posts per day.
  DAILY_POSTS: 3,

  // Maximum gossip length.
  MAX_CHARACTERS: 280,

  // Maximum recipients per published gossip.
  MAX_RECIPIENTS: 10,

  // Maximum pending replies per conversation.
  MAX_PENDING_REPLIES: 1,

} as const;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const GOSSIP_EXPIRATION = {

  // Temporary discovery card lifetime.
  DISCOVERY: 72 * HOUR,

// Keep the gossip alive for 72 hours
  PUBLICATION: 72 * HOUR,

  // Maximum time waiting for a response.
  UNANSWERED: 72 * HOUR,

  // Close inactive conversations after seven days.
  INACTIVITY: 7 * DAY,

} as const;
