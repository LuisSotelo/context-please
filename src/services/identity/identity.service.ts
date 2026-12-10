
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const IDENTITY_KEY = 'context_please_device_id_v1';

// Prevent concurrent identity initialization.
let identityPromise: Promise<string> | null = null;

/**
 * Load the existing device identity or create a new one.
 */
async function loadOrCreateIdentity(): Promise<string> {

  const existingId =
    await SecureStore.getItemAsync(IDENTITY_KEY);

  // Reuse the identity from previous sessions.
  if (existingId) {
    return existingId;
  }

  // Generate a cryptographically random UUID.
  const newId = Crypto.randomUUID();

  // Persist the identity locally.
  await SecureStore.setItemAsync(
    IDENTITY_KEY,
    newId
  );

  return newId;
}

/**
 * Return the persistent local device identity.
 */
export function getDeviceIdentity(): Promise<string> {

  if (!identityPromise) {

    identityPromise =
      loadOrCreateIdentity().catch(error => {

        // Allow initialization to be retried.
        identityPromise = null;

        throw error;
      });
  }

  return identityPromise;
}
