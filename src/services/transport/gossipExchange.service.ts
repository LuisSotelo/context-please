import {
  getQueuedRequestsForPeer,
  receiveContextRequest,
  confirmContextRequest,
} from '../../repositories/context.repository';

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

import {
  getQueuedMessagesForPeer,
  receiveConversationMessage,
  confirmConversationMessage,
} from '../../repositories/conversation.repository';

type PeerSession = {

  peerId: string | null;

  syncing: boolean;

  connectedAt: number;
};

type ExchangeCallbacks = {

  onDiscoveryChanged: () => void;

  onPublicationsChanged: () => void;

  onContextRequestsChanged: () => void;
};

export class GossipExchangeService {

  private peers =
    new Map<string, PeerSession>();

  private callbacks: ExchangeCallbacks = {
    onDiscoveryChanged: () => {},
    onPublicationsChanged: () => {},
    onContextRequestsChanged: () => {},
  };

  setCallbacks(callbacks: ExchangeCallbacks): void {
    this.callbacks = callbacks;
  }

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

  private async sendHello(
    endpointId: string
    ): Promise<void> {

    const session =
        this.peers.get(endpointId);

    if (!session) return;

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

        connectedAt: Date.now(),
    };

    this.peers.set(endpointId, session);

    await this.sendHello(endpointId);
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

        if (
        this.peers.get(endpointId) !== session
        ) {
        return;
        }

        // Retrieve queued requests intended
        // exclusively for this participant.
        const requests =
        await getQueuedRequestsForPeer(
            session.peerId
        );

        for (const request of requests) {

        if (
            this.peers.get(endpointId) !== session
        ) {
            break;
        }

        if (request.expiresAt <= Date.now()) {
            continue;
        }

        await this.send(endpointId, {

            version: 1,

            type: 'context_request',

            requestId: request.id,

            gossipId: request.gossipId,

            createdAt: request.createdAt,

            expiresAt: request.expiresAt,

        });
        }

        // ========================================
        // Deferred conversation messages
        // ========================================

        if (
        this.peers.get(endpointId) !== session
        ) {

        return;
        }

        const messages =
        await getQueuedMessagesForPeer(

            session.peerId,

            session.connectedAt
        );

        for (const message of messages) {

        if (
            this.peers.get(endpointId) !== session
        ) {

            break;
        }

        await this.send(endpointId, {

            version: 1,

            type: 'conversation_message',

            messageId: message.id,

            requestId: message.requestId,

            senderRole: message.role,

            content: message.content,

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

        endpoints.map(async endpointId => {

        const session =
            this.peers.get(endpointId);

        if (!session) return;

        await this.sendHello(endpointId);

        if (
            this.peers.get(endpointId) !== session
        ) {
            return;
        }

        await this.syncPeer(endpointId);

        })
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

        const firstHandshake =
        session.peerId === null;

        session.peerId = packet.peerId;

        if (firstHandshake) {

        await this.syncPeer(endpointId);
        }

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

          authorRoutingId: session.peerId,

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

        case 'context_request': {

        if (!session.peerId) return;

        const result =
            await receiveContextRequest({

            id: packet.requestId,

            gossipId: packet.gossipId,

            requesterRoutingId: session.peerId,

            createdAt: packet.createdAt,

            expiresAt: packet.expiresAt,

            });

        if (result === 'inserted') {

            this.callbacks.onContextRequestsChanged();
        }

        if (
            this.peers.get(endpointId) !== session
        ) {
            return;
        }

        await this.send(endpointId, {

            version: 1,

            type: 'context_request_ack',

            requestId: packet.requestId,

            accepted:

            result === 'inserted' ||

            result === 'duplicate',

        });

        break;
        }

        case 'context_request_ack': {

        if (!session.peerId) return;

        const confirmed =
            await confirmContextRequest(

            packet.requestId,

            session.peerId,

            packet.accepted
            );

        if (confirmed) {

            this.callbacks.onDiscoveryChanged();
        }

        break;
        }

        case 'conversation_message': {

        if (!session.peerId) return;

        const result =
            await receiveConversationMessage(

            packet.messageId,

            packet.requestId,

            packet.senderRole,

            session.peerId,

            packet.content
            );

        if (result === 'inserted') {

            this.callbacks.onDiscoveryChanged();

            this.callbacks.onContextRequestsChanged();
        }

        if (

            (
            result === 'inserted' ||

            result === 'duplicate'
            ) &&

            this.peers.get(endpointId) === session

        ) {

            await this.send(endpointId, {

            version: 1,

            type: 'conversation_message_ack',

            messageId: packet.messageId,

            requestId: packet.requestId,

            senderRole: packet.senderRole,

            });
        }

        break;
        }

        case 'conversation_message_ack': {

        if (!session.peerId) return;

        const confirmed =
            await confirmConversationMessage(

            packet.messageId,

            packet.requestId,

            packet.senderRole,

            session.peerId
            );

        if (confirmed) {

            this.callbacks.onDiscoveryChanged();

            this.callbacks.onContextRequestsChanged();
        }

        break;
        }

    }
  }
}
