
import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'context-please.db';
const DATABASE_VERSION = 1;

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
