
import * as Crypto from 'expo-crypto';

import {
  receiveGossip,
} from '../repositories/gossips.repository';

import {
  GOSSIP_EXPIRATION,
} from '../constants/gossip.constants';

const TEST_GOSSIPS = [
  'Someone accidentally submitted the wrong assignment.',

  'Two people from my society secretly went on a date.',

  'I finally found out why our lecture was cancelled.',

  'Someone has been attending the wrong seminar all term.',

  'My flatmate claimed to be a chef and burnt instant noodles.',

  'There is a reason nobody wants to organise the next social.',
];

/**
 * Populate the discovery queue with fictional test data.
 */
export async function seedTestGossips():
  Promise<void> {

  for (const content of TEST_GOSSIPS) {

    const now = Date.now();

    await receiveGossip({

      id: Crypto.randomUUID(),

      content,

      createdAt: now,

      expiresAt:
        now + GOSSIP_EXPIRATION.DISCOVERY,
    });
  }

  console.log(
    'Test gossips inserted successfully.'
  );
}
