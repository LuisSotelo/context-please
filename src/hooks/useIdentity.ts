
import {
  useEffect,
  useState,
} from 'react';

import {
  getDeviceIdentity,
} from '../services/identity/identity.service';

export function useIdentity() {

  const [deviceId, setDeviceId] =
    useState<string | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {

    let cancelled = false;

    async function initializeIdentity() {

      try {

        const identity =
          await getDeviceIdentity();

        if (cancelled) return;

        setDeviceId(identity);

        console.log(
          'Device identity initialized.'
        );

      } catch (err) {

        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : String(err)
        );

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void initializeIdentity();

    return () => {
      cancelled = true;
    };

  }, []);

  return {
    deviceId,
    loading,
    error,
    isReady: !loading && deviceId !== null,
  };
}
