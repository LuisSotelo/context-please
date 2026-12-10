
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
            ) AS recipientCount

          FROM publications p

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
