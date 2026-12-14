
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { AppState } from 'react-native';

import NearbyTransport from '../../modules/nearby-transport';

import {
  requestNearbyPermissions,
} from '../services/transport/permissions';

import {
  getMessages,
} from '../repositories/messages.repository';

import type {
  StoredMessage,
} from '../types/message.types';

import {
  GossipExchangeService,
} from '../services/transport/gossipExchange.service';

import {
  PROTOCOL_CONFIG,
} from '../constants/protocol.constants';

type NearbyStatus =
  | 'idle'
  | 'starting'
  | 'active'
  | 'stopping'
  | 'error';

type UseNearbyOptions = {
  onDiscoveryChanged?: () => void;

  onPublicationsChanged?: () => void;

  onContextRequestsChanged?: () => void;
};

export function useNearby(
  options: UseNearbyOptions = {}
) {
  // ========================================
  // React state
  // ========================================

  const [status, setStatus] =
    useState<NearbyStatus>('idle');

  const [peers, setPeers] =
    useState<string[]>([]);

  const [error, setError] =
    useState<string | null>(null);

  const [receivedMessages, setReceivedMessages] =
  useState<StoredMessage[]>([]);

  const [storageReady, setStorageReady] =
    useState(false);

  const [storageError, setStorageError] =
    useState<string | null>(null);

  const [connectedPeers, setConnectedPeers] =
    useState<string[]>([]);

  // ========================================
  // Session control
  // ========================================

  const busy = useRef(false);
  const running = useRef(false);
  const generation = useRef(0);
  const syncing = useRef(false);

  const invalidateSession = useCallback(() => {
    generation.current += 1;
  }, []);

  // ========================================
// Gossip Exchange Service
// ========================================

const [exchange] = useState(
    () => new GossipExchangeService()
  );

  useEffect(() => {

    exchange.setCallbacks({

      onDiscoveryChanged: () => {

        options.onDiscoveryChanged?.();

      },

      onPublicationsChanged: () => {

        options.onPublicationsChanged?.();

      },

      onContextRequestsChanged: () => {

        options.onContextRequestsChanged?.();

      },

    });

  }, [exchange, options]);


  // ========================================
  // Stop networking
  // ========================================

  const stop = useCallback(() => {
    // Invalidate pending asynchronous operations.
    invalidateSession();

    setStatus('stopping');

    // Ignore incoming events while stopping.
    running.current = false;

    try {
      // Stop native networking.
      NearbyTransport.stopAll();

      // Clear application-level peer sessions.
      exchange.reset();

      setError(null);
      setStatus('idle');

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : String(err)
      );

      setStatus('error');

    } finally {
      setPeers([]);
      setConnectedPeers([]);
    }
  }, [exchange, invalidateSession]);

  // Initialize persistent storage.
  useEffect(() => {
    let cancelled = false;

    async function initializeStorage() {
      try {
        const messages = await getMessages();

        if (cancelled) return;

        setReceivedMessages(messages);

        setStorageReady(true);

        console.log(
          'Stored messages loaded:',
          messages.length
        );
      } catch (err) {
        if (cancelled) return;

        setStorageError(
          err instanceof Error
            ? err.message
            : String(err)
        );
      }
    }

    void initializeStorage();

    return () => {
      cancelled = true;
    };
  }, []);

  // ========================================
  // Manual publication synchronization
  // ========================================

  const syncPublications = useCallback(async () => {
    if (!running.current || syncing.current) {
      return;
    }

    syncing.current = true;

    try {
      await exchange.syncAll();

    } catch (err) {
      console.warn(
        'Publication synchronization failed:',
        err
      );

    } finally {
      syncing.current = false;
    }
  }, [exchange]);

  // ========================================
  // Native event listeners
  // ========================================

  useEffect(() => {
    // Nearby device discovered.
    const foundSubscription =
      NearbyTransport.addListener(
        'onPeerFound',
        ({ endpointId }) => {
          if (!running.current) return;

          console.log('Peer found:', endpointId);

          setPeers(previous =>
            previous.includes(endpointId)
              ? previous
              : [...previous, endpointId]
          );
        }
      );

    // Nearby device no longer discoverable.
    const lostSubscription =
      NearbyTransport.addListener(
        'onPeerLost',
        ({ endpointId }) => {
          if (!running.current) return;

          console.log('Peer lost:', endpointId);

          setPeers(previous =>
            previous.filter(
              peer => peer !== endpointId
            )
          );
        }
      );

    // Connection successfully established.
    const connectionSubscription =
      NearbyTransport.addListener(
        'onConnectionEstablished',
        ({ endpointId }) => {
          if (!running.current) return;

          console.log('Connected:', endpointId);

          setConnectedPeers(previous =>
            previous.includes(endpointId)
              ? previous
              : [...previous, endpointId]
          );

          void exchange.onConnected(endpointId)
            .catch(error => {
              console.error('Peer handshake failed:', error);
            });
        }
      );

    const syncInterval = setInterval(() => {
      if (!running.current) return;

      void syncPublications();
    }, PROTOCOL_CONFIG.SYNC_INTERVAL);

    // Connected device disconnected.
    const disconnectedSubscription =
      NearbyTransport.addListener(
        'onDisconnected',
        ({ endpointId }) => {
          if (!running.current) return;

          console.log('Disconnected:', endpointId);

          exchange.onDisconnected(endpointId);

          setConnectedPeers(previous =>
            previous.filter(
              peer => peer !== endpointId
            )
          );
        }
      );

    // Incoming message.

    const messageSubscription =
      NearbyTransport.addListener(
        'onMessageReceived',
        ({ endpointId, message }) => {
          if (!running.current) return;

          void exchange.onMessage(endpointId, message)
            .catch(error => {
              console.error('Packet processing failed:', error);
            });
        }
      );

    // Message accepted for transmission.
    const sentSubscription =
      NearbyTransport.addListener(
        'onMessageSent',
        ({ endpointId }) => {
          if (!running.current) return;

          if (__DEV__) {
            console.log(
              'Packet queued for sending:',
              endpointId
            );
          }
        }
      );

    // Payload transfer completed.
    const deliverySubscription =
      NearbyTransport.addListener(
        'onPayloadDelivered',
        event => {
          if (!running.current) return;

          console.log(
            'Payload transfer completed:',
            event
          );
        }
      );

    // Native transport error.
    const errorSubscription =
      NearbyTransport.addListener(
        'onTransportError',
        event => {
          if (!running.current) return;

          console.warn(
            'Transport error:',
            event
          );
        }
      );

    //Keep discovery in background mode
    const appStateSubscription =
      AppState.addEventListener(
        'change',
        nextState => {

          // Resume synchronization when returning
          // to the application.
          if (
            nextState === 'active' &&
            running.current
          ) {
            void syncPublications();
          }

        }
      );

    // ========================================
    // Cleanup
    // ========================================

    return () => {
      invalidateSession();
      running.current = false;

      clearInterval(syncInterval);

      exchange.reset();

      foundSubscription.remove();
      lostSubscription.remove();
      connectionSubscription.remove();
      disconnectedSubscription.remove();
      messageSubscription.remove();
      sentSubscription.remove();
      deliverySubscription.remove();
      errorSubscription.remove();
      appStateSubscription.remove();

      try {
        NearbyTransport.stopAll();
      } catch (err) {
        console.warn(
          'Transport cleanup failed:',
          err
        );
      }
    };
  }, [exchange, syncPublications,invalidateSession,]);

  // ========================================
  // Start networking
  // ========================================

  async function start() {
    // Prevent duplicated discovery sessions.
    if (
      busy.current ||
      running.current ||
      !storageReady ||
      storageError
    ) {
      return;
    }

    busy.current = true;

    const session = ++generation.current;

    setStatus('starting');
    setError(null);

    setPeers([]);
    setConnectedPeers([]);

    try {
      // Request Android runtime permissions.
      const granted =
        await requestNearbyPermissions();

      // Ignore cancelled sessions.
      if (session !== generation.current) return;

      if (!granted) {
        throw new Error(
          'Nearby permissions were denied.'
        );
      }

      if (AppState.currentState !== 'active') {
        throw new Error(
          'Return to the app before starting discovery.'
        );
      }

      await NearbyTransport.startBackgroundMode();

      if (session !== generation.current) {

        NearbyTransport.stopAll();

        return;
      }

      // Enable native event processing before
      // advertising to avoid missing early events.
      running.current = true;

      // Start advertising.
      await NearbyTransport.startAdvertising();

      if (session !== generation.current) {
        NearbyTransport.stopAll();
        return;
      }

      console.log('Advertising started.');

      // Start discovering nearby devices.
      await NearbyTransport.startDiscovery();

      if (session !== generation.current) {
        NearbyTransport.stopAll();
        return;
      }

      console.log('Discovery started.');

      setStatus('active');
    } catch (err) {
      running.current = false;

      exchange.reset();

      try {
        NearbyTransport.stopAll();
      } catch (cleanupError) {
        console.warn(
          'Transport cleanup failed:',
          cleanupError
        );
      }

      if (session === generation.current) {
        setPeers([]);
        setConnectedPeers([]);

        setError(
          err instanceof Error
            ? err.message
            : String(err)
        );

        setStatus('error');
      }
    } finally {
      busy.current = false;
    }
  }

  // ========================================
  // Public Hook interface
  // ========================================

  return {
    status,
    peers,
    connectedPeers,
    receivedMessages,
    storageReady,
    storageError,
    error,
    start,
    stop,
    syncPublications,
    isActive: status === 'active',
  };
}
