
import {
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

  const [status, setStatus] =
    useState<NearbyStatus>('idle');

  const [peers, setPeers] =
    useState<string[]>([]);

  const [error, setError] =
    useState<string | null>(null);

  const busy = useRef(false);
  const running = useRef(false);
  const generation = useRef(0);

  useEffect(() => {

    const foundSubscription =
      NearbyTransport.addListener(
        'onPeerFound',
        ({ endpointId }) => {

          if (!running.current) return;

          setPeers(previous =>
            previous.includes(endpointId)
              ? previous
              : [...previous, endpointId]
          );
        }
      );

    const lostSubscription =
      NearbyTransport.addListener(
        'onPeerLost',
        ({ endpointId }) => {

          setPeers(previous =>
            previous.filter(
              peer => peer !== endpointId
            )
          );
        }
      );

    const appStateSubscription =
      AppState.addEventListener('change', state => {
        if (state === 'background') {
          stop();
        }
      });

    return () => {
      generation.current++;
      running.current = false;

      foundSubscription.remove();
      lostSubscription.remove();
      appStateSubscription.remove();

      NearbyTransport.stopAll();
    };

  }, []);

  async function start() {

    if (busy.current || running.current) return;

    busy.current = true;

    const session = ++generation.current;

    setStatus('starting');
    setError(null);
    setPeers([]);

    try {

      const granted =
        await requestNearbyPermissions();

      if (session !== generation.current) return;

      if (!granted) {
        throw new Error(
          'Nearby permissions were denied.'
        );
      }

      await NearbyTransport.startAdvertising();

      if (session !== generation.current) {
        NearbyTransport.stopAll();
        return;
      }

      running.current = true;

      await NearbyTransport.startDiscovery();

      if (session !== generation.current) {
        NearbyTransport.stopAll();
        return;
      }

      setStatus('active');

    } catch (err) {

      NearbyTransport.stopAll();
      running.current = false;

      if (session === generation.current) {
        setPeers([]);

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

  function stop() {

    generation.current++;

    setStatus('stopping');

    running.current = false;

    NearbyTransport.stopAll();

    setPeers([]);
    setError(null);
    setStatus('idle');
  }

  return {
    status,
    peers,
    error,
    start,
    stop,
    isActive: status === 'active',
  };
}
