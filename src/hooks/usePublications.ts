
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { AppState } from 'react-native';

import {
  getPublicationSnapshot,
  publishGossip,
  withdrawPublication,
} from '../repositories/publications.repository';

import type {
  Publication,
} from '../types/publication.types';

export function usePublications() {

  const [publications, setPublications] =
    useState<Publication[]>([]);

  const [dailyCount, setDailyCount] =
    useState(0);

  const [remainingToday, setRemainingToday] =
    useState(0);

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const mounted = useRef(false);

  const busy = useRef(false);

  // ========================================
  // Refresh publication state
  // ========================================

  const refresh = useCallback(async () => {

    try {

      const snapshot =
        await getPublicationSnapshot();

      if (!mounted.current) return;

      setPublications(snapshot.publications);

      setDailyCount(snapshot.dailyCount);

      setRemainingToday(
        snapshot.remainingToday
      );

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

  // ========================================
  // Initialize and refresh periodically
  // ========================================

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

          if (
            state === 'active' &&
            !busy.current
          ) {

            void refresh();
          }
        }
      );

    // Refresh expiration and daily limits.
    const interval = setInterval(() => {

      if (
        AppState.currentState === 'active' &&
        !busy.current
      ) {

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

  // ========================================
  // Publish gossip
  // ========================================

  async function publish(
    content: string
  ): Promise<boolean> {

    if (busy.current || loading) {
      return false;
    }

    busy.current = true;

    setProcessing(true);
    setError(null);

    try {

      const result =
        await publishGossip(content);

      if (result.status === 'success') {

        await refresh();

        return true;
      }

      await refresh();

      if (!mounted.current) {
        return false;
      }

      if (result.status === 'daily_limit') {

        setError(
          'You have reached your daily publication limit.'
        );

      } else {

        setError(
          'Enter a valid gossip of up to 280 characters.'
        );
      }

      return false;

    } catch (err) {

      if (mounted.current) {

        setError(
          err instanceof Error
            ? err.message
            : String(err)
        );
      }

      return false;

    } finally {

      busy.current = false;

      if (mounted.current) {
        setProcessing(false);
      }
    }
  }

  // ========================================
  // Withdraw gossip
  // ========================================

  async function withdraw(
    publicationId: string
  ): Promise<void> {

    if (busy.current || loading) return;

    busy.current = true;

    setProcessing(true);
    setError(null);

    try {

      const withdrawn =
        await withdrawPublication(
          publicationId
        );

      await refresh();

      if (!withdrawn && mounted.current) {

        setError(
          'This publication is no longer available.'
        );
      }

    } catch (err) {

      if (mounted.current) {

        setError(
          err instanceof Error
            ? err.message
            : String(err)
        );
      }

    } finally {

      busy.current = false;

      if (mounted.current) {
        setProcessing(false);
      }
    }
  }

  return {

    publications,

    dailyCount,

    remainingToday,

    loading,

    processing,

    error,

    refresh,

    publish,

    withdraw,

  };
}
