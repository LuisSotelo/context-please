
import * as Crypto from 'expo-crypto';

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
  Publication,
  PublicationSnapshot,
  PublishResult,
} from '../types/publication.types';

import {
  isPeerBlockedInDatabase,
} from './privacy.repository';

// ========================================
// Date utilities
// ========================================

/**
 * Return the beginning and end of the
 * current local calendar day.
 */
function getDailyBounds(now: number) {

  const start = new Date(now);

  start.setHours(0, 0, 0, 0);

  const end = new Date(start);

  end.setDate(end.getDate() + 1);

  return {

    start: start.getTime(),

    end: end.getTime(),

  };
}

// ========================================
// Retrieve publications
// ========================================

export function getPublicationSnapshot():
  Promise<PublicationSnapshot> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    const now = Date.now();

    const bounds = getDailyBounds(now);

    // Update expired publications.
    await db.runAsync(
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

    // Retrieve publications and recipient counts.
    const publications =
      await db.getAllAsync<Publication>(
        `
          SELECT
            p.id,
            p.content,
            p.createdAt,
            p.expiresAt,
            p.status,

            (
              SELECT COUNT(*)
              FROM publication_recipients r
              WHERE r.publicationId = p.id
              AND r.status = 'delivered'
            ) AS recipientCount

          FROM publications p

          WHERE NOT (
            p.status = 'withdrawn'
            AND p.content = '[Deleted]'
          )

          ORDER BY p.createdAt DESC,
                  p.rowid DESC

          LIMIT 100
        `
      );

    // Count all publications created today,
    // regardless of their current status.
    const dailyResult =
      await db.getFirstAsync<{
        total: number;
      }>(
        `
          SELECT COUNT(*) AS total

          FROM publications

          WHERE createdAt >= ?
            AND createdAt < ?
        `,
        bounds.start,
        bounds.end
      );

    const dailyCount =
      dailyResult?.total ?? 0;

    return {

      publications,

      dailyCount,

      remainingToday: Math.max(
        0,
        GOSSIP_LIMITS.DAILY_POSTS -
          dailyCount
      ),

    };

  });
}

// ========================================
// Publish gossip
// ========================================

export function publishGossip(
  rawContent: string
): Promise<PublishResult> {

  return enqueueDatabaseWrite<PublishResult>(
    async () => {

      const content = rawContent.trim();

      // Validate the publication content.
      if (
        !content ||
        content.length >
          GOSSIP_LIMITS.MAX_CHARACTERS
      ) {

        return {
          status: 'invalid',
        };
      }

      const db = await getDatabase();

      const now = Date.now();

      const bounds =
        getDailyBounds(now);

      let result: PublishResult = {
        status: 'daily_limit',
      };

      await db.withExclusiveTransactionAsync(
        async transaction => {

          // Check the daily limit inside
          // the same transaction as the insert.
          const count =
            await transaction.getFirstAsync<{
              total: number;
            }>(
              `
                SELECT COUNT(*) AS total

                FROM publications

                WHERE createdAt >= ?
                  AND createdAt < ?
              `,
              bounds.start,
              bounds.end
            );

          if (
            (count?.total ?? 0) >=
              GOSSIP_LIMITS.DAILY_POSTS
          ) {

            return;
          }

          const publication: Publication = {

            id: Crypto.randomUUID(),

            content,

            createdAt: now,

            expiresAt:
              now +
              GOSSIP_EXPIRATION.PUBLICATION,

            status: 'published',

            recipientCount: 0,
          };

          await transaction.runAsync(
            `
              INSERT INTO publications (
                id,
                content,
                createdAt,
                expiresAt,
                status
              )
              VALUES (?, ?, ?, ?, ?)
            `,
            publication.id,
            publication.content,
            publication.createdAt,
            publication.expiresAt,
            publication.status
          );

          result = {

            status: 'success',

            publication,

          };
        }
      );

      return result;
    }
  );
}

// ========================================
// Withdraw publication
// ========================================

export function withdrawPublication(
  publicationId: string
): Promise<boolean> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    const result = await db.runAsync(
      `
        UPDATE publications

        SET status = 'withdrawn'

        WHERE id = ?

          AND status IN (
            'published',
            'limit_reached'
          )

          AND expiresAt > ?
      `,
      publicationId,
      Date.now()
    );

    return result.changes > 0;
  });
}

// ========================================
// Retrieve publications available for P2P
// ========================================

export function getPublishableGossips():
  Promise<Publication[]> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    return db.getAllAsync<Publication>(
      `
        SELECT
          p.id,
          p.content,
          p.createdAt,
          p.expiresAt,
          p.status,

          (
            SELECT COUNT(*)

            FROM publication_recipients r

            WHERE r.publicationId = p.id
                AND r.status = 'delivered'

          ) AS recipientCount

        FROM publications p

        WHERE p.status = 'published'

          AND p.expiresAt > ?

          AND (
            SELECT COUNT(*)

            FROM publication_recipients r

            WHERE r.publicationId = p.id
          ) < ?

        ORDER BY p.createdAt ASC
      `,
      Date.now(),
      GOSSIP_LIMITS.MAX_RECIPIENTS
    );

  });
}

export function reservePublicationsForPeer(
  peerId: string
): Promise<Publication[]> {

  return enqueueDatabaseWrite(async () => {

    const db = await getDatabase();

    const now = Date.now();

    const reserved: Publication[] = [];

    await db.withExclusiveTransactionAsync(
      async transaction => {
        if (await isPeerBlockedInDatabase(transaction, peerId)) {
          return;
        }


        const publications =
          await transaction.getAllAsync<Publication>(
            `
              SELECT
                p.*,

                (
                  SELECT COUNT(*)
                  FROM publication_recipients r
                  WHERE r.publicationId = p.id
                    AND r.status = 'delivered'
                ) AS recipientCount

              FROM publications p

              WHERE p.status = 'published'

                AND p.expiresAt > ?

              ORDER BY p.createdAt ASC
            `,
            now
          );

        for (const publication of publications) {

          const existing =
            await transaction.getFirstAsync<{
              status: string;
            }>(
              `
                SELECT status

                FROM publication_recipients

                WHERE publicationId = ?
                  AND recipientId = ?
              `,
              publication.id,
              peerId
            );

          // Already delivered.
          if (existing?.status === 'delivered') {
            continue;
          }

          // Retry an existing reservation.
          if (existing?.status === 'reserved') {

            reserved.push(publication);

            continue;
          }

          const capacity =
            await transaction.getFirstAsync<{
              total: number;
            }>(
              `
                SELECT COUNT(*) AS total

                FROM publication_recipients

                WHERE publicationId = ?
              `,
              publication.id
            );

          if (
            (capacity?.total ?? 0) >=
              GOSSIP_LIMITS.MAX_RECIPIENTS
          ) {
            continue;
          }

          // Reserve before sending.
          await transaction.runAsync(
            `
              INSERT INTO publication_recipients (
                publicationId,
                recipientId,
                deliveredAt,
                status
              )
              VALUES (?, ?, 0, 'reserved')
            `,
            publication.id,
            peerId
          );

          reserved.push(publication);
        }
      }
    );

    return reserved;
  });
}


export function confirmGossipDelivery(
  gossipId: string,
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


        const result =
          await transaction.runAsync(
            `
              UPDATE publication_recipients

              SET status = 'delivered',
                  deliveredAt = ?

              WHERE publicationId = ?
                AND recipientId = ?
                AND status = 'reserved'
            `,
            Date.now(),
            gossipId,
            peerId
          );

        confirmed = result.changes > 0;

        if (!confirmed) return;

        const count =
          await transaction.getFirstAsync<{
            total: number;
          }>(
            `
              SELECT COUNT(*) AS total

              FROM publication_recipients

              WHERE publicationId = ?
                AND status = 'delivered'
            `,
            gossipId
          );

        if (
          (count?.total ?? 0) >=
            GOSSIP_LIMITS.MAX_RECIPIENTS
        ) {

          await transaction.runAsync(
            `
              UPDATE publications

              SET status = 'limit_reached'

              WHERE id = ?
                AND status = 'published'
            `,
            gossipId
          );
        }
      }
    );

    return confirmed;
  });
}
