
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { AppState } from 'react-native';

import {
  getIncomingContextRequests,
} from '../repositories/context.repository';

import type {
  IncomingContextRequest,
} from '../types/context.types';

export function useContextRequests() {

  const [requests, setRequests] =
    useState<IncomingContextRequest[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const mounted = useRef(false);

  const refresh = useCallback(async () => {

    try {

      const data =
        await getIncomingContextRequests();

      if (!mounted.current) return;

      setRequests(data);
      setError(null);

    } catch (err) {

      if (!mounted.current) return;

      setError(
        err instanceof Error
          ? err.message
          : String(err)
      );

    } finally {

      if (mounted.current) {
        setLoading(false);
      }
    }

  }, []);

  useEffect(() => {

    mounted.current = true;

    // Schedule the initial database refresh.
    const initialRefresh = setTimeout(() => {

      void refresh();

    }, 0);

    const subscription =
      AppState.addEventListener(
        'change',
        state => {

          if (state === 'active') {
            void refresh();
          }
        }
      );

    const interval = setInterval(() => {

      if (AppState.currentState === 'active') {
        void refresh();
      }

    }, 60_000);

    return () => {

      mounted.current = false;

      subscription.remove();

      clearInterval(interval);

      clearTimeout(initialRefresh);
    };

  }, [refresh]);

  return {

    requests,

    loading,

    error,

    refresh,

  };
}
