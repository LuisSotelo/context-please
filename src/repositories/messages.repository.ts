
import * as Crypto from 'expo-crypto';

import {
  getDatabase,
} from '../services/database/database';

import type {
  IncomingMessage,
  StoredMessage,
} from '../types/message.types';

export const MAX_INBOX_MESSAGES = 10;

// Serialize writes to avoid concurrent inbox updates.
let writeQueue: Promise<unknown> = Promise.resolve();

/**
 * Retrieve the most recent messages.
 */
export async function getMessages():
  Promise<StoredMessage[]> {

  const db = await getDatabase();

  return db.getAllAsync<StoredMessage>(
    `
      SELECT *
      FROM messages
      ORDER BY receivedAt DESC, rowid DESC
      LIMIT ?
    `,
    MAX_INBOX_MESSAGES
  );
}

/**
 * Save an incoming message and enforce the inbox limit.
 */
export function saveMessage(
  message: IncomingMessage
): Promise<StoredMessage[]> {

  const operation = writeQueue.then(async () => {

    const db = await getDatabase();

    const storedMessage: StoredMessage = {
      id: Crypto.randomUUID(),

      type: message.type,

      content: message.content,

      senderEndpointId:
        message.senderEndpointId,

      receivedAt: Date.now(),
    };

    await db.withExclusiveTransactionAsync(
      async transaction => {

        // Insert the incoming message.
        await transaction.runAsync(
          `
            INSERT INTO messages (
              id,
              type,
              content,
              senderEndpointId,
              receivedAt
            )
            VALUES (?, ?, ?, ?, ?)
          `,
          storedMessage.id,
          storedMessage.type,
          storedMessage.content,
          storedMessage.senderEndpointId,
          storedMessage.receivedAt
        );

        // Keep only the 10 most recent messages.
        await transaction.runAsync(
          `
            DELETE FROM messages
            WHERE id NOT IN (
              SELECT id
              FROM messages
              ORDER BY receivedAt DESC, rowid DESC
              LIMIT ?
            )
          `,
          MAX_INBOX_MESSAGES
        );
      }
    );

    console.log(
      'Message persisted:',
      storedMessage.id
    );

    return getMessages();
  });

  // Keep the queue operational after a failed write.
  writeQueue = operation.catch(() => {});

  return operation;
}
