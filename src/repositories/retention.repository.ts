
import {
  getDatabase,
} from '../services/database/database';

import {
  enqueueDatabaseWrite,
} from '../services/database/writeQueue';

import {
  GOSSIP_EXPIRATION,
} from '../constants/gossip.constants';

import {
  ABUSE_LIMITS,
} from '../constants/abuse.constants';

import {
  RETENTION_POLICY,
} from '../constants/retention.constants';

import type {
  CleanupResult,
  LocalDataSnapshot,
} from '../types/retention.types';

// ========================================
// Automatic data retention
// ========================================

export function cleanupExpiredData():
  Promise<CleanupResult> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    const now = Date.now();

    const result: CleanupResult = {

      expiredGossips: 0,

      removedConversations: 0,

      removedContextRequests: 0,

      removedMessages: 0,

      removedPublications: 0,

      removedHistory: 0,

      removedReceipts: 0,

      expiredPublications: 0,
    };

    await db.withExclusiveTransactionAsync(
      async transaction => {

        // ========================================
        // 1. Expire discovery history
        // ========================================

        await transaction.runAsync(
          `
            UPDATE gossip_history

            SET status = 'expired',

                updatedAt = ?

            WHERE status = 'unseen'

              AND expiresAt <= ?
          `,
          now,
          now
        );

        // ========================================
        // 2. Remove expired discovery content
        // ========================================

        const gossips =
          await transaction.runAsync(
            `
              DELETE FROM gossips

              WHERE expiresAt <= ?
            `,
            now
          );

        result.expiredGossips =
          gossips.changes;

        // ========================================
        // 3. Expire requester conversations
        // ========================================

        await transaction.runAsync(
          `
            UPDATE conversations

            SET status = 'expired',

                requestStatus = 'expired'

            WHERE

              (
                status = 'pending'

                AND createdAt <= ?
              )

              OR

              (
                status = 'active'

                AND lastActivityAt <= ?
              )
          `,
          now - GOSSIP_EXPIRATION.UNANSWERED,

          now - GOSSIP_EXPIRATION.INACTIVITY
        );

        // ========================================
        // 4. Expire author conversations
        // ========================================

        await transaction.runAsync(
          `
            UPDATE context_requests

            SET status = 'expired'

            WHERE

              (
                status = 'pending'

                AND expiresAt <= ?
              )

              OR

              (
                status = 'answered'

                AND lastActivityAt <= ?
              )
          `,
          now,

          now - GOSSIP_EXPIRATION.INACTIVITY
        );

        // ========================================
        // 5. Remove messages belonging to
        //    closed or expired conversations
        // ========================================

        const messages =
          await transaction.runAsync(`
            DELETE FROM conversation_messages

            WHERE

              (
                role = 'requester'

                AND NOT EXISTS (

                  SELECT 1

                  FROM conversations c

                  WHERE c.id =
                    conversation_messages.requestId

                    AND c.status IN (
                      'pending',
                      'active'
                    )
                )
              )

              OR

              (
                role = 'author'

                AND NOT EXISTS (

                  SELECT 1

                  FROM context_requests r

                  WHERE r.id =
                    conversation_messages.requestId

                    AND r.status IN (
                      'pending',
                      'answered'
                    )
                )
              )
          `);

        result.removedMessages =
          messages.changes;

        // ========================================
        // 6. Remove closed requester conversations
        // ========================================

        const conversations =
          await transaction.runAsync(`
            DELETE FROM conversations

            WHERE status IN (
              'closed',
              'expired'
            )
          `);

        result.removedConversations =
          conversations.changes;

        // ========================================
        // 7. Remove closed author conversations
        // ========================================

        const requests =
          await transaction.runAsync(`
            DELETE FROM context_requests

            WHERE status IN (
              'declined',
              'expired'
            )
          `);

        result.removedContextRequests =
          requests.changes;

        // ========================================
        // 8. Expire local publications
        // ========================================

        const expiredPublications =
            await transaction.runAsync(
                `
                UPDATE publications

                SET status = 'expired'

                WHERE status IN (
                    'published',
                    'limit_reached'
                )

                AND expiresAt <= ?
                `,
                now
            );

            result.expiredPublications =
            expiredPublications.changes;

        // ========================================
        // 9. Remove old publications only
        //    when no context requests depend on them
        // ========================================

        const publications =
          await transaction.runAsync(
            `
              DELETE FROM publications

              WHERE status IN (
                'expired',
                'withdrawn'
              )

                AND expiresAt <= ?

                AND NOT EXISTS (

                  SELECT 1

                  FROM context_requests r

                  WHERE r.gossipId =
                    publications.id
                )
            `,
            now -
              RETENTION_POLICY
                .PUBLICATION_GRACE_PERIOD
          );

        result.removedPublications =
          publications.changes;

        // ========================================
        // 10. Remove old deduplication metadata
        // ========================================

        const history =
          await transaction.runAsync(
            `
              DELETE FROM gossip_history

              WHERE expiresAt <= ?

                AND NOT EXISTS (

                  SELECT 1

                  FROM conversations c

                  WHERE c.gossipId =
                    gossip_history.gossipId
                )

                AND NOT EXISTS (

                  SELECT 1

                  FROM gossips g

                  WHERE g.id =
                    gossip_history.gossipId
                )
            `,
            now -
              RETENTION_POLICY
                .GOSSIP_HISTORY_GRACE_PERIOD
          );

        result.removedHistory =
          history.changes;

        // ========================================
        // 11. Remove obsolete quota records
        // ========================================

        const receipts =
          await transaction.runAsync(
            `
              DELETE FROM incoming_gossip_receipts

              WHERE receivedAt <= ?
            `,
            now - ABUSE_LIMITS.GOSSIP_WINDOW
          );

        result.removedReceipts =
          receipts.changes;

        // ========================================
        // 12. Remove legacy diagnostic messages
        // ========================================

        await transaction.runAsync(
          'DELETE FROM messages'
        );

        // Blocked peers are intentionally preserved.
      }
    );

    return result;
  });
}

// ========================================
// Local data statistics
// ========================================

export function getLocalDataSnapshot():
  Promise<LocalDataSnapshot> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    const result =
      await db.getFirstAsync<LocalDataSnapshot>(`
        SELECT

          (
            SELECT COUNT(*)
            FROM gossips
          ) AS discoveryCount,

          (
            SELECT COUNT(*)
            FROM conversations
            WHERE status IN (
              'pending',
              'active'
            )
          ) AS conversationCount,

          (
            SELECT COUNT(*)
            FROM publications
          ) AS publicationCount,

          (
            SELECT COUNT(*)
            FROM conversation_messages
          ) AS messageCount,

          (
            SELECT COUNT(*)
            FROM context_requests
          ) AS requestCount,

          (
            SELECT COUNT(*)
            FROM blocked_peers
          ) AS blockedPeerCount
      `);

    if (!result) {

      throw new Error(
        'Unable to retrieve local data statistics.'
      );
    }

    return result;
  });
}

// ========================================
// Clear locally stored content
// ========================================

export function clearLocalContent():
  Promise<void> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    const now = Date.now();

    await db.withExclusiveTransactionAsync(
      async transaction => {

        // Preserve deduplication records.
        await transaction.runAsync(
          `
            UPDATE gossip_history

            SET status = 'dismissed',

                updatedAt = ?

            WHERE status = 'unseen'
          `,
          now
        );

        await transaction.runAsync(
          'DELETE FROM conversation_messages'
        );

        await transaction.runAsync(
          'DELETE FROM context_requests'
        );

        await transaction.runAsync(
          'DELETE FROM conversations'
        );

        await transaction.runAsync(
          'DELETE FROM gossips'
        );

        await transaction.runAsync(
          'DELETE FROM messages'
        );

        // Preserve publication quota records
        // without retaining the original content.
        await transaction.runAsync(`
          UPDATE publications

          SET status = 'withdrawn',

              content = '[Deleted]'
        `);

        // Intentionally preserve:
        //
        // - blocked_peers
        // - gossip_history
        // - incoming_gossip_receipts
        // - publication quota information
        // - cryptographic identity
      }
    );
  });
}