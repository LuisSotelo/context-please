
import * as Crypto from 'expo-crypto';

import {
  getDatabase,
} from '../services/database/database';

import {
  GOSSIP_LIMITS,
  GOSSIP_EXPIRATION,
} from '../constants/gossip.constants';

import type {
  IncomingGossip,
  StoredGossip,
  GossipInsertResult,
  GossipDecision,
  GossipDecisionResult,
  Conversation,
} from '../types/gossip.types';

import {
  enqueueDatabaseWrite,
} from '../services/database/writeQueue';

import {
  isPeerBlockedInDatabase,
} from './privacy.repository';

import {
  ABUSE_LIMITS,
} from '../constants/abuse.constants';

// Serialize discovery operations.
function enqueue<T>(
  operation: () => Promise<T>
): Promise<T> {

  return enqueueDatabaseWrite(operation);
}

// ========================================
// Retrieve discovery queue
// ========================================

export function getDiscoveryQueue():
  Promise<StoredGossip[]> {

  return enqueue(async () => {

    const db = await getDatabase();

    return db.getAllAsync<StoredGossip>(
      `
        SELECT *
        FROM gossips
        WHERE expiresAt > ?
        ORDER BY receivedAt DESC, rowid DESC
        LIMIT ?
      `,
      Date.now(),
      GOSSIP_LIMITS.DISCOVERY_QUEUE
    );
  });
}

// ========================================
// Receive a new gossip
// ========================================

export function receiveGossip(
  gossip: IncomingGossip
): Promise<GossipInsertResult> {

  return enqueue(async () => {

    const now = Date.now();

    // Validate the incoming payload.
    if (
      typeof gossip.id !== 'string' ||
      !gossip.id.trim() ||
      gossip.id.length > 128 ||
      typeof gossip.content !== 'string' ||
      !gossip.content.trim() ||
      gossip.content.length >
        GOSSIP_LIMITS.MAX_CHARACTERS ||
      !Number.isSafeInteger(gossip.createdAt) ||
      !Number.isSafeInteger(gossip.expiresAt) ||
      gossip.expiresAt <= gossip.createdAt
    ) {
      return 'invalid';
    }

    // Reject expired gossips.
    if (gossip.expiresAt <= now) {
      return 'expired';
    }

    // Limit remote expiration timestamps.
    const expiresAt = Math.min(
      gossip.expiresAt,
      now + GOSSIP_EXPIRATION.DISCOVERY
    );

    const db = await getDatabase();

    let result: GossipInsertResult =
      'duplicate';

    await db.withExclusiveTransactionAsync(
      async transaction => {
        if (gossip.authorRoutingId && await isPeerBlockedInDatabase(transaction, gossip.authorRoutingId)) {
          result = 'invalid';
          return;
        }


        // Ignore previously encountered gossips.
        const existing =
          await transaction.getFirstAsync<{
            gossipId: string;
          }>(
            `
              SELECT gossipId
              FROM gossip_history
              WHERE gossipId = ?
            `,
            gossip.id
          );

        if (existing) return;

        // Enforce receiver-side publication limits.
        if (gossip.authorRoutingId) {

          const windowStart =

            now - ABUSE_LIMITS.GOSSIP_WINDOW;

          // Remove obsolete quota records.
          await transaction.runAsync(

            `
              DELETE FROM incoming_gossip_receipts

              WHERE receivedAt <= ?
            `,

            windowStart
          );

          const count =
            await transaction.getFirstAsync<{

              total: number;

            }>(

              `
                SELECT COUNT(*) AS total

                FROM incoming_gossip_receipts

                WHERE peerId = ?

                  AND receivedAt > ?
              `,

              gossip.authorRoutingId,

              windowStart
            );

          if (

            (count?.total ?? 0) >=
              ABUSE_LIMITS.MAX_GOSSIPS_PER_PEER

          ) {

            result = 'invalid';

            return;
          }

          await transaction.runAsync(

            `
              INSERT INTO incoming_gossip_receipts (

                gossipId,

                peerId,

                receivedAt
              )

              VALUES (?, ?, ?)
            `,

            gossip.id,

            gossip.authorRoutingId,

            now
          );
        }

        // Insert the gossip.
        await transaction.runAsync(
        `
            INSERT INTO gossips (
            id,
            content,
            createdAt,
            receivedAt,
            expiresAt,
            authorRoutingId
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `,
        gossip.id,
        gossip.content.trim(),
        gossip.createdAt,
        now,
        expiresAt,
        gossip.authorRoutingId ?? null
        );

        // Register it in the encounter history.
        await transaction.runAsync(
          `
            INSERT INTO gossip_history (
              gossipId,
              status,
              updatedAt,
              expiresAt
            )
            VALUES (?, 'unseen', ?, ?)
          `,
          gossip.id,
          now,
          expiresAt
        );

        // Mark expired discovery cards.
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

        // Remove expired cards.
        await transaction.runAsync(
          `
            DELETE FROM gossips
            WHERE expiresAt <= ?
          `,
          now
        );

        // Mark cards exceeding the queue limit.
        await transaction.runAsync(
          `
            UPDATE gossip_history
            SET status = 'evicted',
                updatedAt = ?
            WHERE gossipId IN (
              SELECT id
              FROM gossips
              ORDER BY receivedAt DESC, rowid DESC
              LIMIT -1 OFFSET ?
            )
          `,
          now,
          GOSSIP_LIMITS.DISCOVERY_QUEUE
        );

        // Keep only the newest 50 cards.
        await transaction.runAsync(
          `
            DELETE FROM gossips
            WHERE id IN (
              SELECT id
              FROM gossips
              ORDER BY receivedAt DESC, rowid DESC
              LIMIT -1 OFFSET ?
            )
          `,
          GOSSIP_LIMITS.DISCOVERY_QUEUE
        );

        result = 'inserted';
      }
    );

    return result;
  });
}

// ========================================
// Apply a swipe decision
// ========================================

export function decideGossip(
  gossipId: string,
  decision: GossipDecision
): Promise<GossipDecisionResult> {

  return enqueue(async () => {

    const db = await getDatabase();
    const now = Date.now();

    let result: GossipDecisionResult =
      'not_found';

    await db.withExclusiveTransactionAsync(
      async transaction => {

        const gossip =
          await transaction.getFirstAsync<
            StoredGossip
          >(
            `
              SELECT *
              FROM gossips
              WHERE id = ?
            `,
            gossipId
          );

        if (!gossip) return;
        if (gossip.authorRoutingId && await isPeerBlockedInDatabase(transaction, gossip.authorRoutingId)) {
          return;
        }


        // Prevent accepting expired content.
        if (gossip.expiresAt <= now) {

          await transaction.runAsync(
            `
              UPDATE gossip_history
              SET status = 'expired',
                  updatedAt = ?
              WHERE gossipId = ?
            `,
            now,
            gossipId
          );

          await transaction.runAsync(
            'DELETE FROM gossips WHERE id = ?',
            gossipId
          );

          result = 'expired';
          return;
        }

        // Swipe right: create a conversation.
        if (decision === 'accepted') {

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

          const count =
            await transaction.getFirstAsync<{
              total: number;
            }>(
              `
                SELECT COUNT(*) AS total
                FROM conversations
                WHERE status IN (
                  'pending',
                  'active'
                )
              `
            );

          if (
            (count?.total ?? 0) >=
              GOSSIP_LIMITS.ACTIVE_CONVERSATIONS
          ) {

            result = 'inbox_full';
            return;
          }

            await transaction.runAsync(
            `
                INSERT INTO conversations (
                id,
                gossipId,
                gossipContent,
                status,
                createdAt,
                lastActivityAt,
                authorRoutingId,
                requestStatus
                )
                VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)
            `,
            Crypto.randomUUID(),
            gossip.id,
            gossip.content,
            now,
            now,
            gossip.authorRoutingId ?? null,
            gossip.authorRoutingId
                ? 'queued'
                : 'unavailable'
            );
        }

        // Remember the user's decision.
        await transaction.runAsync(
          `
            UPDATE gossip_history
            SET status = ?,
                updatedAt = ?
            WHERE gossipId = ?
          `,
          decision,
          now,
          gossipId
        );

        // Remove the card from Discovery.
        await transaction.runAsync(
          `
            DELETE FROM gossips
            WHERE id = ?
          `,
          gossipId
        );

        result = 'success';
      }
    );

    return result;
  });
}

// ========================================
// Retrieve active conversations
// ========================================

export async function getConversations():
  Promise<Conversation[]> {

  await expireConversations();

  return enqueue(async () => {

    const db = await getDatabase();

    return db.getAllAsync<Conversation>(
      `
        SELECT *
        FROM conversations
        WHERE status IN (
          'pending',
          'active'
        )
        ORDER BY lastActivityAt DESC
      `
    );
  });
}


export async function expireConversations():
  Promise<void> {

  return enqueue(async () => {

    const db = await getDatabase();

    const now = Date.now();

    await db.runAsync(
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

  });
}

// ========================================
// Close a followed gossip conversation
// ========================================

export function closeConversation(
  conversationId: string
): Promise<boolean> {

  return enqueue(async () => {

    const db = await getDatabase();

    const result = await db.runAsync(
      `
        UPDATE conversations
        SET status = 'closed'
        WHERE id = ?
          AND status IN ('pending', 'active')
      `,
      conversationId
    );

    return result.changes > 0;
  });
}