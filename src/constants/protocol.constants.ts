export const PROTOCOL_CONFIG = {

  VERSION: 2,

  // Maximum allowed serialized packet size.
  MAX_PACKET_BYTES: 4096,

  // Retry interval for connected peers.
  SYNC_INTERVAL: 10_000,

  // Allow minor clock differences between devices.
  CLOCK_TOLERANCE: 5 * 60 * 1000,

  AUTH_TIMEOUT: 30_000,

} as const;