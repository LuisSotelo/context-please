
import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'context-please.db';
const DATABASE_VERSION = 8;

let databasePromise:
  Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Initialize and migrate the local database.
 */
async function initializeDatabase():
  Promise<SQLite.SQLiteDatabase> {

  const db =
    await SQLite.openDatabaseAsync(DATABASE_NAME);

  try {

    // Configure the database.
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
    `);

    // Retrieve the current schema version.
    const result = await db.getFirstAsync<{
      user_version: number;
    }>('PRAGMA user_version;');

    const currentVersion =
      result?.user_version ?? 0;

    if (currentVersion > DATABASE_VERSION) {
      throw new Error(
        'Unsupported database version.'
      );
    }

    // Migration 1: Create the messages table.
    if (currentVersion < 1) {

      await db.withExclusiveTransactionAsync(
        async transaction => {

          await transaction.execAsync(`
            CREATE TABLE IF NOT EXISTS messages (
              id TEXT PRIMARY KEY NOT NULL,

              type TEXT NOT NULL
                CHECK (type IN ('hello')),

              content TEXT NOT NULL,

              senderEndpointId TEXT NOT NULL,

              receivedAt INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS
              idx_messages_received_at
            ON messages(receivedAt DESC);

            PRAGMA user_version = 1;
          `);
        }
      );

      console.log(
        'Database migration v1 completed.'
      );
    }

    // Migration 2: Gossip discovery and conversations.
    if (currentVersion < 2) {

    await db.withExclusiveTransactionAsync(
        async transaction => {

        await transaction.execAsync(`

            CREATE TABLE IF NOT EXISTS gossips (

            id TEXT PRIMARY KEY NOT NULL,

            content TEXT NOT NULL
                CHECK (
                length(content) BETWEEN 1 AND 280
                ),

            createdAt INTEGER NOT NULL,

            receivedAt INTEGER NOT NULL,

            expiresAt INTEGER NOT NULL,

            CHECK (expiresAt > createdAt)
            );

            CREATE INDEX IF NOT EXISTS
            idx_gossips_received_at
            ON gossips(receivedAt DESC);

            CREATE INDEX IF NOT EXISTS
            idx_gossips_expires_at
            ON gossips(expiresAt);


            CREATE TABLE IF NOT EXISTS gossip_history (

            gossipId TEXT PRIMARY KEY NOT NULL,

            status TEXT NOT NULL
                CHECK (
                status IN (
                    'unseen',
                    'dismissed',
                    'accepted',
                    'expired',
                    'evicted'
                )
                ),

            updatedAt INTEGER NOT NULL,

            expiresAt INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS
            idx_gossip_history_expires_at
            ON gossip_history(expiresAt);


            CREATE TABLE IF NOT EXISTS conversations (

            id TEXT PRIMARY KEY NOT NULL,

            gossipId TEXT UNIQUE NOT NULL,

            gossipContent TEXT NOT NULL,

            status TEXT NOT NULL
                CHECK (
                status IN (
                    'pending',
                    'active',
                    'closed',
                    'expired'
                )
                ),

            createdAt INTEGER NOT NULL,

            lastActivityAt INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS
            idx_conversations_status
            ON conversations(status);


            PRAGMA user_version = 2;

        `);
        }
    );

    console.log(
        'Database migration v2 completed.'
    );
    }

    // Migration 3: Local gossip publications.
    if (currentVersion < 3) {

    await db.withExclusiveTransactionAsync(
        async transaction => {

        await transaction.execAsync(`

            CREATE TABLE IF NOT EXISTS publications (

            id TEXT PRIMARY KEY NOT NULL,

            content TEXT NOT NULL
                CHECK (
                length(content) BETWEEN 1 AND 280
                ),

            createdAt INTEGER NOT NULL,

            expiresAt INTEGER NOT NULL,

            status TEXT NOT NULL DEFAULT 'published'
                CHECK (
                status IN (
                    'published',
                    'limit_reached',
                    'expired',
                    'withdrawn'
                )
                ),

            CHECK (expiresAt > createdAt)
            );

            CREATE INDEX IF NOT EXISTS
            idx_publications_created_at
            ON publications(createdAt DESC);

            CREATE INDEX IF NOT EXISTS
            idx_publications_status
            ON publications(status, expiresAt);


            CREATE TABLE IF NOT EXISTS
            publication_recipients (

            publicationId TEXT NOT NULL,

            recipientId TEXT NOT NULL,

            deliveredAt INTEGER NOT NULL,

            PRIMARY KEY (
                publicationId,
                recipientId
            ),

            FOREIGN KEY (publicationId)
                REFERENCES publications(id)
                ON DELETE CASCADE
            );


            PRAGMA user_version = 3;

        `);

        }
    );

    console.log(
        'Database migration v3 completed.'
    );
    }

    // Migration 4: Recipient delivery reservations.
    if (currentVersion < 4) {

    await db.withExclusiveTransactionAsync(
        async transaction => {

        await transaction.execAsync(`

            ALTER TABLE publication_recipients

            ADD COLUMN status TEXT NOT NULL
            DEFAULT 'delivered'
            CHECK (
                status IN (
                'reserved',
                'delivered'
                )
            );

            PRAGMA user_version = 4;

        `);
        }
    );

    console.log(
        'Database migration v4 completed.'
    );
    }

    // Migration 5: Persistent context requests.
    if (currentVersion < 5) {

    await db.withExclusiveTransactionAsync(
        async transaction => {

        await transaction.execAsync(`

            ALTER TABLE gossips
            ADD COLUMN authorRoutingId TEXT;

            ALTER TABLE conversations
            ADD COLUMN authorRoutingId TEXT;

            ALTER TABLE conversations
            ADD COLUMN requestStatus TEXT NOT NULL
            DEFAULT 'unavailable'
            CHECK (
                requestStatus IN (
                'unavailable',
                'queued',
                'delivered',
                'rejected',
                'expired'
                )
            );

            CREATE INDEX IF NOT EXISTS
            idx_conversations_author
            ON conversations(
            authorRoutingId,
            requestStatus
            );


            CREATE TABLE IF NOT EXISTS context_requests (

            id TEXT PRIMARY KEY NOT NULL,

            gossipId TEXT NOT NULL,

            requesterRoutingId TEXT NOT NULL,

            createdAt INTEGER NOT NULL,

            receivedAt INTEGER NOT NULL,

            expiresAt INTEGER NOT NULL,

            status TEXT NOT NULL DEFAULT 'pending'
                CHECK (
                status IN (
                    'pending',
                    'answered',
                    'declined',
                    'expired'
                )
                ),

            UNIQUE (
                gossipId,
                requesterRoutingId
            ),

            FOREIGN KEY (gossipId)
                REFERENCES publications(id)
            );

            CREATE INDEX IF NOT EXISTS
            idx_context_requests_status
            ON context_requests(
            status,
            expiresAt
            );

            PRAGMA user_version = 5;

        `);
        }
    );

    console.log(
        'Database migration v5 completed.'
    );
    }


    // Migration 6: Persistent conversation messages.
    if (currentVersion < 6) {

    await db.withExclusiveTransactionAsync(
        async transaction => {

        await transaction.execAsync(`

            ALTER TABLE context_requests

            ADD COLUMN lastActivityAt INTEGER
            NOT NULL DEFAULT 0;

            UPDATE context_requests

            SET lastActivityAt = receivedAt

            WHERE lastActivityAt = 0;


            CREATE TABLE IF NOT EXISTS
            conversation_messages (

            id TEXT PRIMARY KEY NOT NULL,

            requestId TEXT NOT NULL,

            role TEXT NOT NULL
                CHECK (
                role IN (
                    'author',
                    'requester'
                )
                ),

            peerId TEXT NOT NULL,

            content TEXT NOT NULL
                CHECK (
                length(content) BETWEEN 1 AND 280
                ),

            direction TEXT NOT NULL
                CHECK (
                direction IN (
                    'incoming',
                    'outgoing'
                )
                ),

            createdAt INTEGER NOT NULL,

            deliveryStatus TEXT NOT NULL
                CHECK (
                deliveryStatus IN (
                    'queued',
                    'delivered',
                    'expired'
                )
                )
            );

            CREATE INDEX IF NOT EXISTS
            idx_conversation_messages_thread

            ON conversation_messages(
            requestId,
            role,
            createdAt
            );

            CREATE INDEX IF NOT EXISTS
            idx_conversation_messages_delivery

            ON conversation_messages(
            peerId,
            deliveryStatus,
            createdAt
            );

            CREATE UNIQUE INDEX IF NOT EXISTS
            idx_single_pending_message

            ON conversation_messages(
            requestId,
            role
            )

            WHERE direction = 'outgoing'

            AND deliveryStatus = 'queued';


            PRAGMA user_version = 6;

        `);
        }
    );

    console.log(
        'Database migration v6 completed.'
    );
    }

    // Migration 7: Persistent peer blocking.
    if (currentVersion < 7) {

    await db.withExclusiveTransactionAsync(
        async transaction => {

        await transaction.execAsync(`

            CREATE TABLE IF NOT EXISTS blocked_peers (

            peerId TEXT PRIMARY KEY NOT NULL

                CHECK (
                length(peerId) = 64
                ),

            blockedAt INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS
            idx_blocked_peers_date

            ON blocked_peers(blockedAt DESC);

            CREATE INDEX IF NOT EXISTS
            idx_gossips_author

            ON gossips(authorRoutingId);

            CREATE INDEX IF NOT EXISTS
            idx_context_requests_requester

            ON context_requests(requesterRoutingId);

            PRAGMA user_version = 7;

        `);
        }
    );

    console.log(
        'Database migration v7 completed.'
    );
    }

    // Migration 8: Incoming gossip rate limits.
    if (currentVersion < 8) {

    await db.withExclusiveTransactionAsync(
        async transaction => {

        await transaction.execAsync(`

            CREATE TABLE IF NOT EXISTS
            incoming_gossip_receipts (

            gossipId TEXT PRIMARY KEY NOT NULL,

            peerId TEXT NOT NULL

                CHECK (length(peerId) = 64),

            receivedAt INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS
            idx_incoming_receipts_peer_date

            ON incoming_gossip_receipts(
            peerId,
            receivedAt
            );

            CREATE INDEX IF NOT EXISTS
            idx_incoming_receipts_date

            ON incoming_gossip_receipts(
            receivedAt
            );

            PRAGMA user_version = 8;

        `);
        }
    );

    console.log(
        'Database migration v8 completed.'
    );
    }

    console.log('Local database initialized.');

    return db;

  } catch (error) {

    await db.closeAsync().catch(() => {});

    throw error;
  }
}

/**
 * Return a shared database connection.
 */
export function getDatabase():
  Promise<SQLite.SQLiteDatabase> {

  if (!databasePromise) {

    databasePromise =
      initializeDatabase().catch(error => {

        databasePromise = null;

        throw error;
      });
  }

  return databasePromise;
}
