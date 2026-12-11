
import * as Crypto from 'expo-crypto';

import {
  getDeviceIdentity,
} from './identity.service';

let routingIdentityPromise:
  Promise<string> | null = null;

/**
 * Derive a temporary application-level routing identity.
 *
 * This is a prototype pseudonym, not an authenticated
 * cryptographic identity.
 */
export function getRoutingIdentity():
  Promise<string> {

  if (!routingIdentityPromise) {

    routingIdentityPromise = (async () => {

      const deviceId =
        await getDeviceIdentity();

      return Crypto.digestStringAsync(

        Crypto.CryptoDigestAlgorithm.SHA256,

        `context-please:routing:v1:${deviceId}`

      );

    })().catch(error => {

      routingIdentityPromise = null;

      throw error;
    });
  }

  return routingIdentityPromise;
}
