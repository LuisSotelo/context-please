
import * as Crypto from 'expo-crypto';

import type {
  SQLiteDatabase,
} from 'expo-sqlite';

import {
  getDatabase,
} from '../services/database/database';

import {
  enqueueDatabaseWrite,
} from '../services/database/writeQueue';

import {
  GOSSIP_LIMITS,
  GOSSIP_EXPIRATION,
} from '../constants/gossip.constants';

import type {
  ConversationRole,
  ConversationMessage,
  QueueMessageResult,
  ReceiveMessageResult,
} from '../types/conversation.types';

import {
  isPeerBlockedInDatabase,
} from './privacy.repository';

type ParentConversation = {

  id: string;

  peerId: string | null;

  status: string;

  requestStatus: string;

  expiresAt: number;

  lastActivityAt: number;
};

// ========================================
// Resolve the local conversation
// ========================================

async function getParent(
  db: SQLiteDatabase,
  requestId: string,
  role: ConversationRole
): Promise<ParentConversation | null> {

  if (role === 'author') {

    return db.getFirstAsync<ParentConversation>(
      `
        SELECT

          id,

          requesterRoutingId AS peerId,

          status,

          'delivered' AS requestStatus,

          expiresAt,

          lastActivityAt

        FROM context_requests

        WHERE id = ?
      `,
      requestId
    );
  }

  return db.getFirstAsync<ParentConversation>(
    `
      SELECT

        id,

        authorRoutingId AS peerId,

        status,

        requestStatus,

        createdAt + ? AS expiresAt,

        lastActivityAt

      FROM conversations

      WHERE id = ?
    `,
    GOSSIP_EXPIRATION.UNANSWERED,
    requestId
  );
}

// ========================================
// Validate conversation availability
// ========================================

function isAvailable(
  parent: ParentConversation,
  role: ConversationRole,
  now: number
): boolean {

  if (!parent.peerId) return false;

  const active =

    role === 'author'

      ? parent.status === 'answered'

      : parent.status === 'active';

  if (active) {

    return (

      parent.lastActivityAt +
        GOSSIP_EXPIRATION.INACTIVITY > now

    );
  }

  return (

    parent.status === 'pending' &&

    parent.expiresAt > now &&

    (
      role === 'author' ||

      parent.requestStatus === 'queued' ||

      parent.requestStatus === 'delivered'
    )
  );
}

// ========================================
// Update conversation activity
// ========================================

async function activateConversation(
  db: SQLiteDatabase,
  requestId: string,
  role: ConversationRole,
  now: number
): Promise<void> {

  if (role === 'author') {

    await db.runAsync(
      `
        UPDATE context_requests

        SET status = 'answered',

            lastActivityAt = ?

        WHERE id = ?

          AND status IN (
            'pending',
            'answered'
          )
      `,
      now,
      requestId
    );

  } else {

    await db.runAsync(
      `
        UPDATE conversations

        SET status = 'active',

            requestStatus = 'delivered',

            lastActivityAt = ?

        WHERE id = ?

          AND status IN (
            'pending',
            'active'
          )
      `,
      now,
      requestId
    );
  }
}

// ========================================
// Retrieve conversation messages
// ========================================

export function getConversationMessages(
  requestId: string,
  role: ConversationRole
): Promise<ConversationMessage[]> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    return db.getAllAsync<ConversationMessage>(
      `
        SELECT *

        FROM conversation_messages

        WHERE requestId = ?

          AND role = ?

        ORDER BY createdAt ASC, rowid ASC
      `,
      requestId,
      role
    );
  });
}

// ========================================
// Queue a new outgoing message
// ========================================

export function queueConversationMessage(
  requestId: string,
  role: ConversationRole,
  rawContent: string
): Promise<QueueMessageResult> {

  return enqueueDatabaseWrite<QueueMessageResult>(
    async () => {

      const content = rawContent.trim();

      if (
        !content ||
        content.length >
          GOSSIP_LIMITS.MAX_CHARACTERS
      ) {

        return 'invalid';
      }

      const db = await getDatabase();

      let result: QueueMessageResult =
        'unavailable';

      await db.withExclusiveTransactionAsync(
        async transaction => {

          const now = Date.now();

          const parent = await getParent(
            transaction,
            requestId,
            role
          );

          if (
            !parent ||
            !parent.peerId ||
            !isAvailable(parent, role, now)
          ) {

            return;
          }

          if (await isPeerBlockedInDatabase(transaction, parent.peerId)) {
            return;
          }

          // The requester must wait for
          // the author's first reply.
          if (
            role === 'requester' &&
            parent.status !== 'active'
          ) {

            return;
          }

          const pending =
            await transaction.getFirstAsync<{
              id: string;
            }>(
              `
                SELECT id

                FROM conversation_messages

                WHERE requestId = ?

                  AND role = ?

                  AND direction = 'outgoing'

                  AND deliveryStatus = 'queued'

                LIMIT 1
              `,
              requestId,
              role
            );

          if (pending) {

            result = 'pending_message';

            return;
          }

          await transaction.runAsync(
            `
              INSERT INTO conversation_messages (
                id,
                requestId,
                role,
                peerId,
                content,
                direction,
                createdAt,
                deliveryStatus
              )

              VALUES (
                ?, ?, ?, ?, ?,
                'outgoing',
                ?,
                'queued'
              )
            `,
            Crypto.randomUUID(),
            requestId,
            role,
            parent.peerId,
            content,
            now
          );

          result = 'success';
        }
      );

      return result;
    }
  );
}

// ========================================
// Retrieve messages for a new encounter
// ========================================

export function getQueuedMessagesForPeer(
  peerId: string,
  connectedAt: number
): Promise<ConversationMessage[]> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();
    if (await isPeerBlockedInDatabase(db, peerId)) {
      return [];
    }


    const now = Date.now();

    const messages =
      await db.getAllAsync<ConversationMessage>(
        `
          SELECT *

          FROM conversation_messages

          WHERE peerId = ?

            AND direction = 'outgoing'

            AND deliveryStatus = 'queued'

            AND createdAt < ?

          ORDER BY createdAt ASC
        `,
        peerId,
        connectedAt
      );

    const available: ConversationMessage[] = [];

    for (const message of messages) {

      const parent = await getParent(

        db,

        message.requestId,

        message.role
      );

      if (
        !parent ||
        parent.peerId !== peerId ||
        !isAvailable(
          parent,
          message.role,
          now
        )
      ) {

        await db.runAsync(
          `
            UPDATE conversation_messages

            SET deliveryStatus = 'expired'

            WHERE id = ?

              AND deliveryStatus = 'queued'
          `,
          message.id
        );

        continue;
      }

      available.push(message);
    }

    return available;

  });
}

// ========================================
// Receive a conversation message
// ========================================

export function receiveConversationMessage(
  messageId: string,
  requestId: string,
  senderRole: ConversationRole,
  peerId: string,
  rawContent: string
): Promise<ReceiveMessageResult> {

  return enqueueDatabaseWrite<ReceiveMessageResult>(
    async () => {

      const content = rawContent.trim();

      if (
        !content ||
        content.length >
          GOSSIP_LIMITS.MAX_CHARACTERS
      ) {

        return 'rejected';
      }

      const role: ConversationRole =

        senderRole === 'author'

          ? 'requester'

          : 'author';

      const db = await getDatabase();

      let result: ReceiveMessageResult =
        'rejected';

      await db.withExclusiveTransactionAsync(
        async transaction => {
          if (await isPeerBlockedInDatabase(transaction, peerId)) {
            return;
          }


          const now = Date.now();

          // Detect retries before expiration checks.
          const existing =
            await transaction.getFirstAsync<
              ConversationMessage
            >(
              `
                SELECT *

                FROM conversation_messages

                WHERE id = ?
              `,
              messageId
            );

          if (existing) {

            if (
              existing.requestId === requestId &&

              existing.peerId === peerId &&

              existing.role === role &&

              existing.content === content &&

              existing.direction === 'incoming'
            ) {

              result = 'duplicate';
            }

            return;
          }

          const parent = await getParent(

            transaction,

            requestId,

            role
          );

          if (
            !parent ||

            parent.peerId !== peerId ||

            !isAvailable(parent, role, now)
          ) {

            return;
          }

          // Authors receive follow-up messages
          // after their first reply is confirmed.
          if (
            role === 'author' &&

            parent.status !== 'answered'
          ) {

            return;
          }

          await transaction.runAsync(
            `
              INSERT INTO conversation_messages (
                id,
                requestId,
                role,
                peerId,
                content,
                direction,
                createdAt,
                deliveryStatus
              )

              VALUES (
                ?, ?, ?, ?, ?,
                'incoming',
                ?,
                'delivered'
              )
            `,
            messageId,
            requestId,
            role,
            peerId,
            content,
            now
          );

          await activateConversation(

            transaction,

            requestId,

            role,

            now
          );

          result = 'inserted';

        }
      );

      return result;
    }
  );
}

// ========================================
// Confirm outgoing message delivery
// ========================================

export function confirmConversationMessage(
  messageId: string,
  requestId: string,
  role: ConversationRole,
  peerId: string
): Promise<boolean> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    let confirmed = false;

    await db.withExclusiveTransactionAsync(
      async transaction => {
        if (await isPeerBlockedInDatabase(transaction, peerId)) {
          return;
        }


        const now = Date.now();

        const parent = await getParent(

          transaction,

          requestId,

          role
        );

        if (
          !parent ||
          parent.peerId !== peerId
        ) {

          return;
        }

        const result =
          await transaction.runAsync(
            `
              UPDATE conversation_messages

              SET deliveryStatus = 'delivered'

              WHERE id = ?

                AND requestId = ?

                AND role = ?

                AND peerId = ?

                AND direction = 'outgoing'

                AND deliveryStatus = 'queued'
            `,
            messageId,
            requestId,
            role,
            peerId
          );

        confirmed = result.changes > 0;

        if (
          confirmed &&
          isAvailable(parent, role, now)
        ) {

          await activateConversation(

            transaction,

            requestId,

            role,

            now
          );
        }
      }
    );

    return confirmed;
  });
}
