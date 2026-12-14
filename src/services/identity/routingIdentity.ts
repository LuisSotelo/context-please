
import {
  getPublicIdentity,
} from '../security/signingIdentity';

/**
 * Return the cryptographic routing identity.
 *
 * The peer ID is derived from the Ed25519
 * public key rather than the local device UUID.
 */
export async function getRoutingIdentity():
  Promise<string> {

  const identity =
    await getPublicIdentity();

  return identity.peerId;
}
