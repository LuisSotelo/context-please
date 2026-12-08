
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

type NearbyStatus =
  | 'idle'
  | 'starting'
  | 'active'
  | 'stopping'
  | 'error';

export function useNearby() {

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
    useState<string[]>([]);

  const [connectedPeers, setConnectedPeers] =
    useState<string[]>([]);

  // ========================================
  // Session control
  // ========================================

  const busy = useRef(false);
  const running = useRef(false);
  const generation = useRef(0);

  // ========================================
  // Stop networking
  // ========================================

  const stop = useCallback(() => {

    // Invalidate pending asynchronous operations.
    generation.current++;

    setStatus('stopping');

    // Ignore incoming events while stopping.
    running.current = false;

    try {

      NearbyTransport.stopAll();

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

      // Keep received messages until
      // the next discovery session.
    }

  }, []);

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
        }
      );

    // Connected device disconnected.
    const disconnectedSubscription =
      NearbyTransport.addListener(
        'onDisconnected',
        ({ endpointId }) => {

          if (!running.current) return;

          console.log('Disconnected:', endpointId);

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

          try {

            const data = JSON.parse(message);

            console.log(
              'Message received:',
              endpointId,
              data
            );

            // Validate the temporary hello protocol.
            if (
              data?.version === 1 &&
              data?.type === 'hello' &&
              data?.message ===
                'Hello from Context Please!'
            ) {

              const text: string = data.message;

              setReceivedMessages(previous =>
                [text, ...previous].slice(0, 10)
              );
            }

          } catch (err) {

            console.error(
              'Invalid message:',
              err
            );
          }
        }
      );

    // Message accepted for transmission.
    const sentSubscription =
      NearbyTransport.addListener(
        'onMessageSent',
        ({ endpointId, message }) => {

          if (!running.current) return;

          console.log(
            'Message queued for sending:',
            endpointId,
            message
          );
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

    // Disable discovery in the background.
    const appStateSubscription =
      AppState.addEventListener(
        'change',
        state => {

          if (
            state === 'background' &&
            running.current
          ) {
            stop();
          }
        }
      );

    // ========================================
    // Cleanup
    // ========================================

    return () => {

      generation.current++;
      running.current = false;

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
        console.warn('Transport cleanup failed:', err);
      }
    };

  }, [stop]);

  // ========================================
  // Start networking
  // ========================================

  async function start() {

    // Prevent duplicated discovery sessions.
    if (busy.current || running.current) return;

    busy.current = true;

    const session = ++generation.current;

    setStatus('starting');
    setError(null);

    setPeers([]);
    setReceivedMessages([]);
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

      if (AppState.currentState === 'background') {
        throw new Error(
          'Return to the app before starting discovery.'
        );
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

      try {
        NearbyTransport.stopAll();
      } catch (cleanupError) {
        console.warn('Transport cleanup failed:', cleanupError);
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
    error,
    start,
    stop,
    isActive: status === 'active',
  };
}