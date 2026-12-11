
import NearbyTransport from
  '../../../modules/nearby-transport';

import {
  getRoutingIdentity,
} from '../identity/routingIdentity';

import {
  receiveGossip,
} from '../../repositories/gossips.repository';

import {
  reservePublicationsForPeer,
  confirmGossipDelivery,
} from '../../repositories/publications.repository';

import {
  decodePacket,
  encodePacket,
} from './protocol';

import type {
  ProtocolPacket,
} from '../../types/protocol.types';

type PeerSession = {

  peerId: string | null;

  syncing: boolean;
};

type ExchangeCallbacks = {

  onDiscoveryChanged: () => void;

  onPublicationsChanged: () => void;
};

export class GossipExchangeService {

  private peers =
    new Map<string, PeerSession>();

  constructor(
    private readonly callbacks: ExchangeCallbacks
  ) {}

  // ========================================
  // Send protocol packets
  // ========================================

  private async send(
    endpointId: string,
    packet: ProtocolPacket
  ): Promise<void> {

    if (!this.peers.has(endpointId)) {
      return;
    }

    await NearbyTransport.sendMessage(
      endpointId,
      encodePacket(packet)
    );
  }

  // ========================================
  // Connection lifecycle
  // ========================================

  async onConnected(
    endpointId: string
  ): Promise<void> {

    if (this.peers.has(endpointId)) {
      return;
    }

    const session: PeerSession = {
      peerId: null,
      syncing: false,
    };

    this.peers.set(endpointId, session);

    const localId =
      await getRoutingIdentity();

    if (
      this.peers.get(endpointId) !== session
    ) {
      return;
    }

    await this.send(endpointId, {

      version: 1,

      type: 'hello',

      peerId: localId,

    });
  }

  onDisconnected(endpointId: string) {

    this.peers.delete(endpointId);
  }

  reset() {

    this.peers.clear();
  }

  // ========================================
  // Send local publications
  // ========================================

  async syncPeer(
    endpointId: string
  ): Promise<void> {

    const session =
      this.peers.get(endpointId);

    if (
      !session ||
      !session.peerId ||
      session.syncing
    ) {

      return;
    }

    session.syncing = true;

    try {

      const publications =
        await reservePublicationsForPeer(
          session.peerId
        );

      for (const publication of publications) {

        if (
          this.peers.get(endpointId) !== session
        ) {
          break;
        }

        if (
          publication.expiresAt <= Date.now()
        ) {
          continue;
        }

        await this.send(endpointId, {

          version: 1,

          type: 'gossip',

          gossipId: publication.id,

          content: publication.content,

          createdAt: publication.createdAt,

          expiresAt: publication.expiresAt,

        });
      }

    } finally {

      session.syncing = false;
    }
  }

  async syncAll(): Promise<void> {

    const endpoints =
      Array.from(this.peers.keys());

    const results = await Promise.allSettled(

      endpoints.map(endpointId =>
        this.syncPeer(endpointId)
      )
    );

    for (const result of results) {

      if (result.status === 'rejected') {

        console.warn(
          'Peer synchronization failed:',
          result.reason
        );
      }
    }
  }

  // ========================================
  // Process incoming protocol packets
  // ========================================

  async onMessage(
    endpointId: string,
    raw: string
  ): Promise<void> {

    const packet = decodePacket(raw);

    if (!packet) {
      return;
    }

    const session =
      this.peers.get(endpointId);

    if (!session) {
      return;
    }

    switch (packet.type) {

      case 'hello': {

        const localId =
          await getRoutingIdentity();

        if (
          this.peers.get(endpointId) !== session
        ) {
          return;
        }

        if (packet.peerId === localId) {
          return;
        }

        // Do not allow identity changes during
        // an established connection.
        if (
          session.peerId &&
          session.peerId !== packet.peerId
        ) {
          return;
        }

        session.peerId = packet.peerId;

        await this.syncPeer(endpointId);

        break;
      }

      case 'gossip': {

        if (!session.peerId) {
          return;
        }

        const result = await receiveGossip({

          id: packet.gossipId,

          content: packet.content,

          createdAt: packet.createdAt,

          expiresAt: packet.expiresAt,

        });

        if (result === 'inserted') {

          this.callbacks.onDiscoveryChanged();
        }

        // Duplicates must also be acknowledged.
        // The previous ACK may have been lost.
        if (
          (result === 'inserted' ||
            result === 'duplicate') &&

          this.peers.get(endpointId) === session
        ) {

          await this.send(endpointId, {

            version: 1,

            type: 'gossip_ack',

            gossipId: packet.gossipId,

          });
        }

        break;
      }

      case 'gossip_ack': {

        if (!session.peerId) {
          return;
        }

        const confirmed =
          await confirmGossipDelivery(

            packet.gossipId,

            session.peerId
          );

        if (confirmed) {

          this.callbacks.onPublicationsChanged();
        }

        break;
      }
    }
  }
}
