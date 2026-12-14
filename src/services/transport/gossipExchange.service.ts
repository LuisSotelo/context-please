import {
  getQueuedRequestsForPeer,
  receiveContextRequest,
  confirmContextRequest,
} from '../../repositories/context.repository';

import NearbyTransport from
  '../../../modules/nearby-transport';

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

import {
  createAuthHello,
  validateAuthHello,
  createAuthProof,
  verifyAuthProof,
} from '../security/peerAuthentication';

import type {
  AuthHello,
  AuthProof,
} from '../security/peerAuthentication';

import {
  PROTOCOL_CONFIG,
} from '../../constants/protocol.constants';


type PeerSession = {

  peerId: string | null;

  syncing: boolean;

  connectedAt: number;

  authenticated: boolean;

  localHello: Promise<AuthHello>;

  remoteHello: AuthHello | null;

  localProof: AuthProof | null;

  authenticationExpired: boolean;
};

type ExchangeCallbacks = {
  onDiscoveryChanged: () => void;
  onPublicationsChanged: () => void;
  onContextRequestsChanged: () => void;
};

export class GossipExchangeService {

  private peers = new Map<string, PeerSession>();

  private callbacks: ExchangeCallbacks = {
    onDiscoveryChanged: () => {},
    onPublicationsChanged: () => {},
    onContextRequestsChanged: () => {},
  };

  setCallbacks(callbacks: ExchangeCallbacks): void {
    this.callbacks = callbacks;
  }

  private isCurrentSession(
    endpointId: string,
    session: PeerSession
  ): boolean {

    return this.peers.get(endpointId) === session;
  }

  // ========================================
  // Send protocol packets
  // ========================================

  private async send(

    endpointId: string,

    packet: ProtocolPacket,

    expectedSession?: PeerSession

  ): Promise<void> {

    const session =
      this.peers.get(endpointId);

    if (!session) return;

    if (
      expectedSession &&
      session !== expectedSession
    ) {

      return;
    }

    if (session.authenticationExpired) {
      return;
    }

    const authenticationPacket =

      packet.type === 'hello' ||

      packet.type === 'auth_proof';

    if (

      !authenticationPacket &&

      !session.authenticated

    ) {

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

    if (

      !session ||

      session.authenticationExpired

    ) {

      return;
    }

    const hello =
      await session.localHello;

    if (
      !this.isCurrentSession(
        endpointId,
        session
      )
    ) {

      return;
    }

    await this.send(

      endpointId,

      {

        version: PROTOCOL_CONFIG.VERSION,

        type: 'hello',

        ...hello,

      },

      session
    );
  }

  private async sendAuthProof(
    endpointId: string
  ): Promise<void> {

    const session =
      this.peers.get(endpointId);

    if (

      !session ||

      !session.remoteHello ||

      session.authenticationExpired

    ) {

      return;
    }

    const remoteHello =
      session.remoteHello;

    const localHello =
      await session.localHello;

    if (
      !this.isCurrentSession(
        endpointId,
        session
      )
    ) {

      return;
    }

    if (!session.localProof) {

      const proof =
        await createAuthProof(

          localHello,

          remoteHello
        );

      if (
        !this.isCurrentSession(
          endpointId,
          session
        )
      ) {

        return;
      }

      session.localProof = proof;
    }

    await this.send(

      endpointId,

      {

        version: PROTOCOL_CONFIG.VERSION,

        type: 'auth_proof',

        ...session.localProof,

      },

      session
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

      connectedAt: Date.now(),

      authenticated: false,

      localHello: createAuthHello(),

      remoteHello: null,

      localProof: null,

      authenticationExpired: false,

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

          version: PROTOCOL_CONFIG.VERSION,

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

            version: PROTOCOL_CONFIG.VERSION,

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

            version: PROTOCOL_CONFIG.VERSION,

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

    if (!packet) return;

    const session =
      this.peers.get(endpointId);

    if (

      !session ||

      session.authenticationExpired

    ) {

      return;
    }

    // Authentication packets are allowed
    // before establishing peer trust.

    if (packet.type === 'hello') {

      await this.handleHello(

        endpointId,

        session,

        {

          peerId: packet.peerId,

          publicKey: packet.publicKey,

          nonce: packet.nonce,

        }
      );

      return;
    }

    if (packet.type === 'auth_proof') {

      await this.handleAuthProof(

        endpointId,

        session,

        {

          signature: packet.signature,

        }
      );

      return;
    }

    // Reject all application packets
    // from unauthenticated connections.

    if (

      !session.authenticated ||

      !session.peerId

    ) {

      return;
    }

    switch (packet.type) {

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

            version: PROTOCOL_CONFIG.VERSION,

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

          version: PROTOCOL_CONFIG.VERSION,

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

          version: PROTOCOL_CONFIG.VERSION,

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


  private async handleHello(

    endpointId: string,

    session: PeerSession,

    remoteHello: AuthHello

  ): Promise<void> {

    const localHello =
      await session.localHello;

    const valid =
      await validateAuthHello(remoteHello);

    if (
      !this.isCurrentSession(
        endpointId,
        session
      )
    ) {

      return;
    }

    if (

      !valid ||

      remoteHello.peerId === localHello.peerId ||

      session.authenticationExpired

    ) {

      return;
    }

    // Keep the remote identity and challenge
    // immutable throughout the connection.
    if (session.remoteHello) {

      const previous = session.remoteHello;

      if (

        previous.peerId !== remoteHello.peerId ||

        previous.publicKey !== remoteHello.publicKey ||

        previous.nonce !== remoteHello.nonce

      ) {

        return;
      }

    } else {

      session.remoteHello = remoteHello;
    }

    if (!session.authenticated) {

      await this.sendAuthProof(endpointId);
    }
  }


  private async handleAuthProof(

    endpointId: string,

    session: PeerSession,

    proof: AuthProof

  ): Promise<void> {

    if (

      !session.remoteHello ||

      session.authenticationExpired ||

      session.authenticated

    ) {

      return;
    }

    const remoteHello =
      session.remoteHello;

    const localHello =
      await session.localHello;

    const valid =
      await verifyAuthProof(

        localHello,

        remoteHello,

        proof
      );

    if (
      !this.isCurrentSession(
        endpointId,
        session
      )
    ) {

      return;
    }

    if (

      !valid ||

      session.authenticationExpired ||

      session.authenticated

    ) {

      return;
    }

    // Ensure our own proof is sent as well.
    await this.sendAuthProof(endpointId);

    if (

      !this.isCurrentSession(
        endpointId,
        session
      ) ||

      session.authenticationExpired ||

      session.authenticated

    ) {

      return;
    }

    session.peerId =
      remoteHello.peerId;

    session.authenticated = true;

    if (__DEV__) {

      console.log(
        '[Security] Peer authenticated.'
      );
    }

    await this.syncPeer(endpointId);
  }


}
