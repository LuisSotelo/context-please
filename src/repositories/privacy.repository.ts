
import type {
  SQLiteDatabase,
} from 'expo-sqlite';

import {
  getDatabase,
} from '../services/database/database';

import {
  enqueueDatabaseWrite,
} from '../services/database/writeQueue';

import type {
  BlockedPeer,
  BlockPeerResult,
} from '../types/privacy.types';

const PEER_ID_PATTERN =
  /^[0-9a-f]{64}$/;

// ========================================
// Validate peer identifiers
// ========================================

function isValidPeerId(
  peerId: string
): boolean {

  return PEER_ID_PATTERN.test(peerId);
}

// ========================================
// Check blocking inside an existing operation
// ========================================

export async function isPeerBlockedInDatabase(

  db: SQLiteDatabase,

  peerId: string

): Promise<boolean> {

  const result =
    await db.getFirstAsync<{
      peerId: string;
    }>(

      `
        SELECT peerId

        FROM blocked_peers

        WHERE peerId = ?

        LIMIT 1
      `,

      peerId
    );

  return result !== null;
}

// ========================================
// Check blocking from outside a transaction
// ========================================

export function isPeerBlocked(
  peerId: string
): Promise<boolean> {

  return enqueueDatabaseWrite(async () => {

    const db =
      await getDatabase();

    return isPeerBlockedInDatabase(
      db,
      peerId
    );
  });
}

// ========================================
// Retrieve blocked participants
// ========================================

export function getBlockedPeers():
  Promise<BlockedPeer[]> {

  return enqueueDatabaseWrite(async () => {

    const db =
      await getDatabase();

    return db.getAllAsync<BlockedPeer>(`

      SELECT peerId, blockedAt

      FROM blocked_peers

      ORDER BY blockedAt DESC

    `);
  });
}

// ========================================
// Block a participant
// ========================================

export function blockPeer(
  peerId: string
): Promise<BlockPeerResult> {

  return enqueueDatabaseWrite<BlockPeerResult>(
    async () => {

      if (!isValidPeerId(peerId)) {

        return 'invalid';
      }

      const db =
        await getDatabase();

      let result: BlockPeerResult =
        'already_blocked';

      await db.withExclusiveTransactionAsync(
        async transaction => {

          const alreadyBlocked =
            await isPeerBlockedInDatabase(

              transaction,

              peerId
            );

          if (alreadyBlocked) return;

          const now = Date.now();

          // Persist the blocking decision.
          await transaction.runAsync(
            `
              INSERT INTO blocked_peers (
                peerId,
                blockedAt
              )

              VALUES (?, ?)
            `,
            peerId,
            now
          );

          // Preserve discovery deduplication
          // without keeping the visible gossip.
          await transaction.runAsync(
            `
              UPDATE gossip_history

              SET status = 'dismissed',

                  updatedAt = ?

              WHERE gossipId IN (

                SELECT id

                FROM gossips

                WHERE authorRoutingId = ?
              )
            `,
            now,
            peerId
          );

          // Remove blocked discovery content.
          await transaction.runAsync(
            `
              DELETE FROM gossips

              WHERE authorRoutingId = ?
            `,
            peerId
          );

          // Close requester-side conversations.
          await transaction.runAsync(
            `
              UPDATE conversations

              SET status = 'closed',

                  requestStatus = 'rejected'

              WHERE authorRoutingId = ?

                AND status IN (
                  'pending',
                  'active'
                )
            `,
            peerId
          );

          // Close author-side conversations.
          await transaction.runAsync(
            `
              UPDATE context_requests

              SET status = 'declined'

              WHERE requesterRoutingId = ?

                AND status IN (
                  'pending',
                  'answered'
                )
            `,
            peerId
          );

          // Cancel pending outgoing messages.
          await transaction.runAsync(
            `
              UPDATE conversation_messages

              SET deliveryStatus = 'expired'

              WHERE peerId = ?

                AND direction = 'outgoing'

                AND deliveryStatus = 'queued'
            `,
            peerId
          );

          result = 'success';
        }
      );

      return result;
    }
  );
}

// ========================================
// Unblock a participant
// ========================================

export function unblockPeer(
  peerId: string
): Promise<boolean> {

  return enqueueDatabaseWrite(async () => {

    if (!isValidPeerId(peerId)) {

      return false;
    }

    const db =
      await getDatabase();

    const result = await db.runAsync(

      `
        DELETE FROM blocked_peers

        WHERE peerId = ?
      `,

      peerId
    );

    return result.changes > 0;
  });
}
