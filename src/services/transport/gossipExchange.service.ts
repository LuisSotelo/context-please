import { getQueuedRequestsForPeer, receiveContextRequest, confirmContextRequest, } from '../../repositories/context.repository';
import NearbyTransport from '../../../modules/nearby-transport';
import { receiveGossip, } from '../../repositories/gossips.repository';
import { reservePublicationsForPeer, confirmGossipDelivery, } from '../../repositories/publications.repository';
import { decodeWirePacket, decodeSecurePayload, encodePacket, } from './protocol';
import type { ApplicationPacket, SecurePayload, WirePacket, } from '../../types/protocol.types';
import { getQueuedMessagesForPeer, receiveConversationMessage, confirmConversationMessage, } from '../../repositories/conversation.repository';
import { createAuthHello, validateAuthHello, createAuthProof, verifyAuthProof, type AuthHello, type AuthProof, } from '../security/peerAuthentication';
import { PROTOCOL_CONFIG, } from '../../constants/protocol.constants';
import { generateEphemeralKeyPair, deriveSessionKeys, } from '../security/keyExchange';
import { SecureChannel, } from '../security/secureChannel';
import type { EphemeralKeyPair, } from '../../types/security.types';
import {
  isPeerBlocked,
} from '../../repositories/privacy.repository';

import {
  TokenBucket,
} from '../security/rateLimiter';

import {
  ABUSE_LIMITS,
} from '../../constants/abuse.constants';
type LocalHandshake = {
    hello: AuthHello;
    keys: EphemeralKeyPair;
};
type PeerSession = {
    peerId: string | null;
    syncing: boolean;
    connectedAt: number;
    authenticated: boolean;
    localHandshake: Promise<LocalHandshake>;
    remoteHello: AuthHello | null;
    localProof: AuthProof | null;
    authenticationExpired: boolean;
    channel: SecureChannel | null;
    sessionId: string | null;
    remoteReady: boolean;
    handshakeQueue: Promise<void>;
    rateLimiter: TokenBucket;
    pendingPackets: number;
    disconnectRequested: boolean;
};
type ExchangeCallbacks = {
    onDiscoveryChanged: () => void;
    onPublicationsChanged: () => void;
    onContextRequestsChanged: () => void;
};
export class GossipExchangeService {
    private peers = new Map<string, PeerSession>();
    private endpointCooldowns =
        new Map<string, number>();
    private callbacks: ExchangeCallbacks = {
        onDiscoveryChanged: () => { },
        onPublicationsChanged: () => { },
        onContextRequestsChanged: () => { },
    };
    setCallbacks(callbacks: ExchangeCallbacks): void {
        this.callbacks = callbacks;
    }
    private isCurrentSession(endpointId: string, session: PeerSession): boolean {
        return this.peers.get(endpointId) === session;
    }
    // ========================================
    // Send protocol packets
    // ========================================
    private async send(endpointId: string, packet: ApplicationPacket, expectedSession: PeerSession): Promise<void> {
        const session = this.peers.get(endpointId);
        if (!session ||
            !this.isSecureSession(session) ||
            expectedSession !== session) {
            return;
        }
        await this.sendEncrypted(endpointId, packet, session);
    }
    private async sendWire(endpointId: string, packet: WirePacket, session: PeerSession): Promise<void> {
        if (!this.isCurrentSession(endpointId, session) ||
            this.hasExpired(session)) {
            return;
        }
        await NearbyTransport.sendMessage(endpointId, encodePacket(packet));
    }
    private async sendEncrypted(endpointId: string, packet: SecurePayload, session: PeerSession): Promise<void> {
        const channel = session.channel;
        if (!channel ||
            !session.authenticated ||
            session.authenticationExpired ||
            !this.isCurrentSession(endpointId, session)) {
            return;
        }
        if (
            await this.rejectBlockedSession(
              endpointId,
              session
            )
          ) {

            return;
          }
        const encrypted = await channel.encrypt(encodePacket(packet));
        if (!this.isCurrentSession(endpointId, session) ||
            session.channel !== channel) {
            return;
        }
        if (
            await this.rejectBlockedSession(
              endpointId,
              session
            )
          ) {

            return;
          }
        await this.sendWire(endpointId, encrypted, session);
    }
    private async sendHello(endpointId: string): Promise<void> {
        const session = this.peers.get(endpointId);
        if (!session ||
            session.authenticationExpired) {
            return;
        }
        const { hello } = await session.localHandshake;
        if (!this.isCurrentSession(endpointId, session)) {
            return;
        }
        await this.sendWire(endpointId, {
            version: 3,
            type: 'hello',
            ...hello,
        }, session);
    }
    private async sendAuthProof(endpointId: string): Promise<void> {
        const session = this.peers.get(endpointId);
        if (!session ||
            !session.remoteHello ||
            session.authenticationExpired) {
            return;
        }
        const remoteHello = session.remoteHello;
        const { hello } = await session.localHandshake;
        if (!this.isCurrentSession(endpointId, session)) {
            return;
        }
        if (!session.localProof) {
            const proof = await createAuthProof(hello, remoteHello);
            if (!this.isCurrentSession(endpointId, session)) {
                return;
            }
            session.localProof = proof;
        }
        await this.sendWire(endpointId, {
            version: 3,
            type: 'auth_proof',
            ...session.localProof,
        }, session);
    }
    // ========================================
    // Connection lifecycle
    // ========================================
    async onConnected(endpointId: string): Promise<void> {
        if (this.peers.has(endpointId)) {
            return;
        }
        if (
            this.isEndpointCoolingDown(
                endpointId
            )
            ) {

            await NearbyTransport.disconnectPeer(
                endpointId
            );

            return;
            }

        const session: PeerSession = {
            peerId: null,
            syncing: false,
            connectedAt: Date.now(),
            authenticated: false,
            localHandshake: this.createLocalHandshake(),
            remoteHello: null,
            localProof: null,
            authenticationExpired: false,
            channel: null,
            sessionId: null,
            remoteReady: false,
            handshakeQueue: Promise.resolve(),
            rateLimiter: new TokenBucket(

            ABUSE_LIMITS.PACKET_CAPACITY,

            ABUSE_LIMITS.PACKET_REFILL_PER_SECOND
            ),

            pendingPackets: 0,

            disconnectRequested: false,
        };
        this.peers.set(endpointId, session);
        try {
            await session.localHandshake;
        }
        catch (error) {
            this.destroySession(session);
            throw error;
        }
        // A transient send failure can be recovered by syncAll().
        if (this.isCurrentSession(endpointId, session)) {
            await this.sendHello(endpointId);
        }
    }
    private destroySession(session: PeerSession): void {
        session.authenticationExpired = true;
        session.authenticated = false;
        session.remoteReady = false;
        session.channel?.destroy();
        session.channel = null;
        session.sessionId = null;
        session.peerId = null;
        session.localProof = null;
        void session.localHandshake.then(handshake => {
            handshake.keys.privateKey.fill(0);
        }).catch(() => {
            // Initialization failed.
        });
    }
    onDisconnected(endpointId: string): void {
        const session = this.peers.get(endpointId);
        this.peers.delete(endpointId);
        if (session) {
            this.destroySession(session);
        }
    }
    reset(): void {
        for (const session of this.peers.values()) {
            this.destroySession(session);
        }
        this.peers.clear();
    }
    // ========================================
    // Send local publications
    // ========================================
    async syncPeer(endpointId: string): Promise<void> {
        const session = this.peers.get(endpointId);
        if (!session ||
            !session.peerId ||
            !this.isSecureSession(session) ||
            session.syncing) {
            return;
        }
        const peerId = session.peerId;
        if (
            await this.rejectBlockedSession(
              endpointId,
              session
            )
          ) {

            return;
          }

        if (
            session.syncing ||
            !this.isSecureSession(session) ||
            !session.peerId
          ) {

            return;
          }
        session.syncing = true;
        try {
            const publications = await reservePublicationsForPeer(peerId);
            for (const publication of publications) {
                if (!this.isCurrentSession(endpointId, session) || !this.isSecureSession(session)) {
                    break;
                }
                if (publication.expiresAt <= Date.now()) {
                    continue;
                }
                await this.send(endpointId, {
                    version: PROTOCOL_CONFIG.VERSION,
                    type: 'gossip',
                    gossipId: publication.id,
                    content: publication.content,
                    createdAt: publication.createdAt,
                    expiresAt: publication.expiresAt,
                }, session);
            }
            if (!this.isCurrentSession(endpointId, session) || !this.isSecureSession(session)) {
                return;
            }
            // Retrieve queued requests intended
            // exclusively for this participant.
            const requests = await getQueuedRequestsForPeer(peerId);
            for (const request of requests) {
                if (!this.isCurrentSession(endpointId, session) || !this.isSecureSession(session)) {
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
                }, session);
            }
            // ========================================
            // Deferred conversation messages
            // ========================================
            if (!this.isCurrentSession(endpointId, session) || !this.isSecureSession(session)) {
                return;
            }
            const messages = await getQueuedMessagesForPeer(peerId, session.connectedAt);
            for (const message of messages) {
                if (!this.isCurrentSession(endpointId, session) || !this.isSecureSession(session)) {
                    break;
                }
                await this.send(endpointId, {
                    version: PROTOCOL_CONFIG.VERSION,
                    type: 'conversation_message',
                    messageId: message.id,
                    requestId: message.requestId,
                    senderRole: message.role,
                    content: message.content,
                }, session);
            }
        }
        finally {
            session.syncing = false;
        }
    }
    
    async syncAll(): Promise<void> {

        const results = await Promise.allSettled(

            Array.from(this.peers.entries()).map(
                async ([endpointId, session]) => {

                    if (
                        !this.isCurrentSession(endpointId, session)
                    ) {
                        return;
                    }

                    // Disconnect expired sessions.
                    if (this.hasExpired(session)) {

                        await this.terminateSession(
                            endpointId,
                            session
                        );

                        return;
                    }

                    // Enforce persistent blocking.
                    if (
                        await this.rejectBlockedSession(
                            endpointId,
                            session
                        )
                    ) {
                        return;
                    }

                    // ========================================
                    // Established secure session
                    // ========================================

                    if (this.isSecureSession(session)) {

                        // Keep encrypted confirmation retries
                        // in case the previous READY was lost.
                        await this.sendSecureReady(
                            endpointId,
                            session
                        );

                        if (
                            this.isCurrentSession(endpointId, session) &&
                            this.isSecureSession(session)
                        ) {

                            await this.syncPeer(endpointId);
                        }

                        return;
                    }

                    // ========================================
                    // Incomplete handshake
                    // ========================================

                    await this.sendHello(endpointId);

                    if (
                        !this.isCurrentSession(endpointId, session) ||
                        this.hasExpired(session)
                    ) {
                        return;
                    }

                    if (session.remoteHello) {

                        await this.sendAuthProof(endpointId);
                    }

                    if (
                        !this.isCurrentSession(endpointId, session) ||
                        this.hasExpired(session)
                    ) {
                        return;
                    }

                    if (session.channel) {

                        await this.sendSecureReady(
                            endpointId,
                            session
                        );
                    }

                    if (
                        this.isCurrentSession(endpointId, session) &&
                        this.isSecureSession(session)
                    ) {

                        await this.syncPeer(endpointId);
                    }
                }
            )
        );

        for (const result of results) {

            if (
                result.status === 'rejected' &&
                __DEV__
            ) {

                console.warn(
                    '[Security] Peer synchronization failed.'
                );
            }
        }
    }
    
    private hasExpired(session: PeerSession): boolean {
        if (session.authenticationExpired)
            return true;
        if (!this.isSecureSession(session) &&
            Date.now() - session.connectedAt >= PROTOCOL_CONFIG.AUTH_TIMEOUT) {
            this.destroySession(session);
            return true;
        }
        return false;
    }
    
    async onMessage(

    endpointId: string,

    raw: string

    ): Promise<void> {

    const session =
        this.peers.get(endpointId);

    if (

        !session ||

        session.authenticationExpired ||

        session.disconnectRequested

    ) {

        return;
    }

    if (this.hasExpired(session)) {

        await this.terminateSession(

        endpointId,

        session
        );

        return;
    }

    // Apply rate limiting before parsing
    // or cryptographic processing.
    if (!session.rateLimiter.consume()) {

        await this.terminateSession(

        endpointId,

        session,

        true
        );

        return;
    }

    // Prevent an unbounded processing queue.
    if (

        session.pendingPackets >=
        ABUSE_LIMITS.MAX_PENDING_PACKETS

    ) {

        await this.terminateSession(

        endpointId,

        session,

        true
        );

        return;
    }

    const packet =
        decodeWirePacket(raw);

    if (!packet) return;

    session.pendingPackets += 1;

    const operation =
        session.handshakeQueue.then(
        async () => {

            if (

            !this.isCurrentSession(
                endpointId,
                session
            ) ||

            this.hasExpired(session)

            ) {

            return;
            }

            switch (packet.type) {

            case 'hello':

                await this.handleHello(

                endpointId,

                session,

                {

                    peerId: packet.peerId,

                    publicKey: packet.publicKey,

                    nonce: packet.nonce,

                    ephemeralPublicKey:
                    packet.ephemeralPublicKey,

                }
                );

                break;

            case 'auth_proof':

                await this.handleAuthProof(

                endpointId,

                session,

                {
                    signature: packet.signature,
                }
                );

                break;

            case 'encrypted':

                await this.handleEncryptedPacket(

                endpointId,

                session,

                packet
                );

                break;
            }
        }
        );

    const trackedOperation =
        operation.finally(() => {

        session.pendingPackets -= 1;

        });

    session.handshakeQueue =
        trackedOperation.catch(() => {});

    await trackedOperation;
    }

    private async handleEncryptedPacket(endpointId: string, session: PeerSession, packet: Extract<WirePacket, {
        type: 'encrypted';
    }>): Promise<void> {
        if (!this.isCurrentSession(endpointId, session) || this.hasExpired(session) ||
            !session.authenticated || !session.channel)
            return;
        if (
              await this.rejectBlockedSession(
                endpointId,
                session
              )
            ) {

              return;
            }

            const channel = session.channel;

        if (!channel) return;

        const plaintext =
          channel.decrypt(packet);
        if (plaintext === null)
            return;
        const payload = decodeSecurePayload(plaintext);
        if (!payload)
            return;
        if (payload.type === 'secure_ready') {
            if (payload.sessionId !== session.sessionId)
                return;
            const firstConfirmation = !session.remoteReady;
            session.remoteReady = true;
            if (firstConfirmation) {
                await this.sendSecureReady(endpointId, session);
                if (this.isCurrentSession(endpointId, session) && this.isSecureSession(session)) {
                    if (__DEV__)
                        console.log('[Security] Secure channel established.');
                    await this.syncPeer(endpointId);
                }
            }
            return;
        }
        if (!this.isSecureSession(session))
            return;
        await this.handleApplicationPacket(endpointId, session, payload);
    }
    private async handleApplicationPacket(endpointId: string, session: PeerSession, packet: ApplicationPacket): Promise<void> {
        if (!this.isCurrentSession(endpointId, session) || !this.isSecureSession(session) || !session.peerId)
            return;
        const peerId = session.peerId;
        switch (packet.type) {
            case 'gossip': {
                const result = await receiveGossip({
                    id: packet.gossipId,
                    content: packet.content,
                    createdAt: packet.createdAt,
                    expiresAt: packet.expiresAt,
                    authorRoutingId: peerId,
                });
                if (result === 'inserted') {
                    this.callbacks.onDiscoveryChanged();
                }
                // Duplicates must also be acknowledged.
                // The previous ACK may have been lost.
                if ((result === 'inserted' ||
                    result === 'duplicate') &&
                    this.peers.get(endpointId) === session) {
                    await this.send(endpointId, {
                        version: PROTOCOL_CONFIG.VERSION,
                        type: 'gossip_ack',
                        gossipId: packet.gossipId,
                    }, session);
                }
                break;
            }
            case 'gossip_ack': {
                const confirmed = await confirmGossipDelivery(packet.gossipId, peerId);
                if (confirmed) {
                    this.callbacks.onPublicationsChanged();
                }
                break;
            }
            case 'context_request': {
                const result = await receiveContextRequest({
                    id: packet.requestId,
                    gossipId: packet.gossipId,
                    requesterRoutingId: peerId,
                    createdAt: packet.createdAt,
                    expiresAt: packet.expiresAt,
                });
                if (result === 'inserted') {
                    this.callbacks.onContextRequestsChanged();
                }
                if (this.peers.get(endpointId) !== session) {
                    return;
                }
                await this.send(endpointId, {
                    version: PROTOCOL_CONFIG.VERSION,
                    type: 'context_request_ack',
                    requestId: packet.requestId,
                    accepted: result === 'inserted' ||
                        result === 'duplicate',
                }, session);
                break;
            }
            case 'context_request_ack': {
                const confirmed = await confirmContextRequest(packet.requestId, peerId, packet.accepted);
                if (confirmed) {
                    this.callbacks.onDiscoveryChanged();
                }
                break;
            }
            case 'conversation_message': {
                const result = await receiveConversationMessage(packet.messageId, packet.requestId, packet.senderRole, peerId, packet.content);
                if (result === 'inserted') {
                    this.callbacks.onDiscoveryChanged();
                    this.callbacks.onContextRequestsChanged();
                }
                if ((result === 'inserted' ||
                    result === 'duplicate') &&
                    this.peers.get(endpointId) === session) {
                    await this.send(endpointId, {
                        version: PROTOCOL_CONFIG.VERSION,
                        type: 'conversation_message_ack',
                        messageId: packet.messageId,
                        requestId: packet.requestId,
                        senderRole: packet.senderRole,
                    }, session);
                }
                break;
            }
            case 'conversation_message_ack': {
                const confirmed = await confirmConversationMessage(packet.messageId, packet.requestId, packet.senderRole, peerId);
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

        if (
            !this.isCurrentSession(endpointId, session) ||
            this.hasExpired(session)
        ) {
            return;
        }

        // An established secure session does not
        // require another authentication handshake.
        if (this.isSecureSession(session)) {
            return;
        }

        const { hello } =
            await session.localHandshake;

        const valid =
            await validateAuthHello(remoteHello);

        if (
            !this.isCurrentSession(endpointId, session) ||
            this.hasExpired(session) ||
            !valid ||
            hello.peerId === remoteHello.peerId
        ) {
            return;
        }

        if (session.remoteHello) {

            const previous = session.remoteHello;

            if (
                previous.peerId !== remoteHello.peerId ||
                previous.publicKey !== remoteHello.publicKey ||
                previous.nonce !== remoteHello.nonce ||
                previous.ephemeralPublicKey !==
                    remoteHello.ephemeralPublicKey
            ) {
                return;
            }

        } else {

            session.remoteHello = remoteHello;
        }

        await this.sendAuthProof(endpointId);
    }
    private async handleAuthProof(endpointId: string, session: PeerSession, proof: AuthProof): Promise<void> {
        if (!session.remoteHello ||
            session.authenticationExpired) {
            return;
        }
        if (session.authenticated)
            return;
        const remoteHello = session.remoteHello;
        const { hello } = await session.localHandshake;
        const valid = await verifyAuthProof(hello, remoteHello, proof);
        if (!this.isCurrentSession(endpointId, session) ||
            this.hasExpired(session) ||
            !valid) {
            return;
        }
        await this.sendAuthProof(endpointId);
        if (!this.isCurrentSession(endpointId, session) ||
            this.hasExpired(session)) {
            return;
        }
        // The signature has been verified; only now bind the peer ID.
        session.peerId = remoteHello.peerId;
        if (await this.rejectBlockedSession(endpointId, session)) return;
        if (this.hasExpired(session)) return;
        session.authenticated = true;
        await this.establishSecureChannel(endpointId, session);
        await this.sendSecureReady(endpointId, session);
    }
    private async createLocalHandshake(): Promise<LocalHandshake> {
        const keys = await generateEphemeralKeyPair();
        try {
            const hello = await createAuthHello(keys.publicKey);
            return {
                hello,
                keys,
            };
        }
        catch (error) {
            keys.privateKey.fill(0);
            throw error;
        }
    }
    private isSecureSession(session: PeerSession): boolean {
        return (session.authenticated &&
            session.remoteReady &&
            session.channel !== null &&
            session.peerId !== null &&
            !session.authenticationExpired);
    }
    private async establishSecureChannel(endpointId: string, session: PeerSession): Promise<void> {
        if (!session.authenticated ||
            !session.remoteHello ||
            session.authenticationExpired ||
            session.channel) {
            return;
        }
        const remoteHello = session.remoteHello;
        const { hello, keys } = await session.localHandshake;
        if (!this.isCurrentSession(endpointId, session) ||
            session.authenticationExpired ||
            session.channel) {
            return;
        }
        try {
            const sessionKeys = deriveSessionKeys(keys.privateKey, hello, remoteHello);
            try {
                session.channel =
                    new SecureChannel(sessionKeys);
                session.sessionId =
                    sessionKeys.sessionId;
            }
            finally {
                sessionKeys.sendKey.fill(0);
                sessionKeys.receiveKey.fill(0);
            }
        }
        catch (error) {
            this.destroySession(session);
            throw error;
        }
        finally {
            keys.privateKey.fill(0);
        }
    }
    private async sendSecureReady(endpointId: string, session: PeerSession): Promise<void> {
        if (!session.channel ||
            !session.sessionId) {
            return;
        }
        await this.sendEncrypted(endpointId, {
            version: 3,
            type: 'secure_ready',
            sessionId: session.sessionId,
        }, session);
    }
    private async rejectBlockedSession(

      endpointId: string,

      session: PeerSession

    ): Promise<boolean> {

      if (
        !this.isCurrentSession(endpointId, session) ||
        session.authenticationExpired
      ) {

        return true;
      }

      const peerId =
        session.peerId;

      if (!peerId) {

        return false;
      }

      const blocked =
        await isPeerBlocked(peerId);

      if (
        !this.isCurrentSession(endpointId, session) ||
        session.authenticationExpired
      ) {

        return true;
      }

      if (!blocked) {

        return false;
      }

      await this.terminateSession(

        endpointId,

        session
        );

        return true;
    }

    private pruneCooldowns(): void {

    const now = Date.now();

    for (
        const [endpointId, expiresAt]
        of this.endpointCooldowns
    ) {

        if (expiresAt <= now) {

        this.endpointCooldowns.delete(
            endpointId
        );
        }
    }
    }

    private isEndpointCoolingDown(
    endpointId: string
    ): boolean {

    this.pruneCooldowns();

    return this.endpointCooldowns.has(
        endpointId
    );
    }

    private addEndpointCooldown(
    endpointId: string
    ): void {

    this.pruneCooldowns();

    this.endpointCooldowns.delete(
        endpointId
    );

    this.endpointCooldowns.set(

        endpointId,

        Date.now() +
        ABUSE_LIMITS.ENDPOINT_COOLDOWN
    );

    while (

        this.endpointCooldowns.size >
        ABUSE_LIMITS.MAX_ENDPOINT_COOLDOWNS

    ) {

        const oldest =
        this.endpointCooldowns
            .keys()
            .next().value;

        if (oldest === undefined) break;

        this.endpointCooldowns.delete(
        oldest
        );
    }
    }

    private async terminateSession(

    endpointId: string,

    session: PeerSession,

    applyCooldown = false

    ): Promise<void> {

    if (

        !this.isCurrentSession(
        endpointId,
        session
        ) ||

        session.disconnectRequested

    ) {

        return;
    }

    session.disconnectRequested = true;

    if (applyCooldown) {

        this.addEndpointCooldown(
        endpointId
        );
    }

    this.destroySession(session);

    try {

        await NearbyTransport.disconnectPeer(
        endpointId
        );

    } catch {

        session.disconnectRequested = false;

        if (__DEV__) {

        console.warn(
            '[Transport] Peer disconnection failed.'
        );
        }
    }
    }
}
