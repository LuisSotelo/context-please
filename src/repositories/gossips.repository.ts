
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

// Serialize discovery operations.
let operationQueue: Promise<unknown> =
  Promise.resolve();

function enqueue<T>(
  operation: () => Promise<T>
): Promise<T> {

  const result =
    operationQueue.then(operation);

  operationQueue =
    result.catch(() => {});

  return result;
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

        // Insert the gossip.
        await transaction.runAsync(
          `
            INSERT INTO gossips (
              id,
              content,
              createdAt,
              receivedAt,
              expiresAt
            )
            VALUES (?, ?, ?, ?, ?)
          `,
          gossip.id,
          gossip.content.trim(),
          gossip.createdAt,
          now,
          expiresAt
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
                lastActivityAt
              )
              VALUES (?, ?, ?, 'pending', ?, ?)
            `,
            Crypto.randomUUID(),
            gossip.id,
            gossip.content,
            now,
            now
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

export function getConversations():
  Promise<Conversation[]> {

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
