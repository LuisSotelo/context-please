
import {
  getDatabase,
} from '../services/database/database';

import {
  enqueueDatabaseWrite,
} from '../services/database/writeQueue';

import {
  GOSSIP_EXPIRATION,
} from '../constants/gossip.constants';

import type {
  IncomingContextRequest,
  OutgoingContextRequest,
} from '../types/context.types';

import {
  isPeerBlockedInDatabase,
} from './privacy.repository';

type ReceiveRequestInput = {

  id: string;

  gossipId: string;

  requesterRoutingId: string;

  createdAt: number;

  expiresAt: number;
};

export type ReceiveRequestResult =
  | 'inserted'
  | 'duplicate'
  | 'rejected';

// ========================================
// Outgoing context requests
// ========================================

export function getQueuedRequestsForPeer(
  peerId: string
): Promise<OutgoingContextRequest[]> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();
    if (await isPeerBlockedInDatabase(db, peerId)) {
      return [];
    }


    const now = Date.now();

    return db.getAllAsync<OutgoingContextRequest>(
      `
        SELECT
          id,
          gossipId,
          authorRoutingId,
          createdAt,
          createdAt + ? AS expiresAt

        FROM conversations

        WHERE authorRoutingId = ?

          AND requestStatus = 'queued'

          AND status = 'pending'

          AND createdAt + ? > ?

        ORDER BY createdAt ASC
      `,
      GOSSIP_EXPIRATION.UNANSWERED,
      peerId,
      GOSSIP_EXPIRATION.UNANSWERED,
      now
    );
  });
}

// ========================================
// Receive a context request
// ========================================

export function receiveContextRequest(
  request: ReceiveRequestInput
): Promise<ReceiveRequestResult> {

  return enqueueDatabaseWrite<ReceiveRequestResult>(
    async () => {

      const db = await getDatabase();

      const now = Date.now();

      let result: ReceiveRequestResult =
        'rejected';

      await db.withExclusiveTransactionAsync(
        async transaction => {
          if (await isPeerBlockedInDatabase(transaction, request.requesterRoutingId)) {
            return;
          }


          // Reject expired requests.
          if (request.expiresAt <= now) {
            return;
          }

          // Detect retries of the same request.
          const existing =
            await transaction.getFirstAsync<{
                id: string;
                gossipId: string;
                requesterRoutingId: string;
                status: string;
                expiresAt: number;
            }>(
              `
                SELECT
                  id,
                  gossipId,
                  requesterRoutingId,
                  status,
                  expiresAt

                FROM context_requests

                WHERE id = ?

                   OR (
                     gossipId = ?
                     AND requesterRoutingId = ?
                   )
              `,
              request.id,
              request.gossipId,
              request.requesterRoutingId
            );

          if (existing) {

            // Reject conflicting request identities.
            if (
                existing.id !== request.id ||
                existing.gossipId !== request.gossipId ||
                existing.requesterRoutingId !==
                request.requesterRoutingId
            ) {
                return;
            }

            // An answered request is already processed.
            if (existing.status === 'answered') {

                result = 'duplicate';

                return;
            }

            // A pending request must still be valid.
            if (existing.status === 'pending') {

                if (existing.expiresAt <= now) {

                await transaction.runAsync(
                    `
                    UPDATE context_requests
                    SET status = 'expired'
                    WHERE id = ?
                    `,
                    existing.id
                );

                return;
                }

                result = 'duplicate';
            }

            return;
            }

          // Verify that this device owns the gossip.
          const publication =
            await transaction.getFirstAsync<{
              id: string;
              status: string;
            }>(
              `
                SELECT id, status

                FROM publications

                WHERE id = ?
              `,
              request.gossipId
            );

          if (!publication) return;

          if (publication.status === 'withdrawn') {
            return;
          }

          // Verify that the requester was previously
          // registered as a recipient.
          const recipient =
            await transaction.getFirstAsync<{
              recipientId: string;
            }>(
              `
                SELECT recipientId

                FROM publication_recipients

                WHERE publicationId = ?
                  AND recipientId = ?
              `,
              request.gossipId,
              request.requesterRoutingId
            );

          if (!recipient) return;

          const expiresAt = Math.min(
            request.expiresAt,
            now + GOSSIP_EXPIRATION.UNANSWERED
          );

          await transaction.runAsync(
            `
              INSERT INTO context_requests (
                id,
                gossipId,
                requesterRoutingId,
                createdAt,
                receivedAt,
                expiresAt,
                lastActivityAt,
                status
                )

                VALUES (
                ?, ?, ?, ?, ?, ?, ?,
                'pending'
                )
            `,
            request.id,
            request.gossipId,
            request.requesterRoutingId,
            request.createdAt,
            now,
            expiresAt,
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
// Confirm outgoing request delivery
// ========================================

export function confirmContextRequest(
  requestId: string,
  authorRoutingId: string,
  accepted: boolean
): Promise<boolean> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();
    if (await isPeerBlockedInDatabase(db, authorRoutingId)) {
      return false;
    }


    const result = await db.runAsync(
      `
        UPDATE conversations

        SET requestStatus = ?,

            status = CASE
              WHEN ? = 1 THEN 'pending'
              ELSE 'closed'
            END

        WHERE id = ?

          AND authorRoutingId = ?

          AND requestStatus = 'queued'

          AND status = 'pending'

          AND createdAt + ? > ?
      `,
      accepted ? 'delivered' : 'rejected',
      accepted ? 1 : 0,
      requestId,
      authorRoutingId,
      GOSSIP_EXPIRATION.UNANSWERED,
      Date.now()
    );

    return result.changes > 0;
  });
}

// ========================================
// Retrieve incoming context requests
// ========================================

export function getIncomingContextRequests():
  Promise<IncomingContextRequest[]> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    const now = Date.now();

    await db.runAsync(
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

    return db.getAllAsync<IncomingContextRequest>(
      `
        SELECT

          r.*,

          p.content AS gossipContent

        FROM context_requests r

        INNER JOIN publications p

          ON p.id = r.gossipId

        WHERE r.status IN (
          'pending',
          'answered'
        )

        ORDER BY r.lastActivityAt DESC
      `
    );
  });
}

