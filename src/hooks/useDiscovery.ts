import { AppState } from 'react-native';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  getDiscoveryQueue,
  getConversations,
  decideGossip,
  closeConversation,
} from '../repositories/gossips.repository';

import type {
  StoredGossip,
  Conversation,
  GossipDecision,
} from '../types/gossip.types';

export function useDiscovery() {

  const [gossips, setGossips] =
    useState<StoredGossip[]>([]);

  const [conversations, setConversations] =
    useState<Conversation[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [refreshError, setRefreshError] =
    useState<string | null>(null);

  const busy = useRef(false);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {

  try {

    const queue =
      await getDiscoveryQueue();

    const inbox =
      await getConversations();

    if (!mounted.current) return;

    setGossips(queue);

    setConversations(inbox);

    setRefreshError(null);

  } catch (err) {

    if (!mounted.current) return;

    setRefreshError(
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

  async function decide(
    gossipId: string,
    decision: GossipDecision
  ) {

    if (busy.current) return;

    busy.current = true;

    setProcessing(true);
    setError(null);

    try {

      const result = await decideGossip(
        gossipId,
        decision
      );

      if (!mounted.current) return;

      if (result === 'inbox_full') {

        setError(
          'Your conversation inbox is full.'
        );

      } else if (result === 'expired') {

        setError(
          'This gossip has expired.'
        );

      } else if (result === 'not_found') {

        setError(
          'This gossip is no longer available.'
        );
      }

      await refresh();

    } catch (err) {

      if (!mounted.current) return;

      setError(
        err instanceof Error
          ? err.message
          : String(err)
      );

    } finally {

      busy.current = false;

      if (mounted.current) {
        setProcessing(false);
      }
    }
  }

  // ========================================
  // Unfollow a conversation
  // ========================================

  async function unfollow(conversationId: string) {

    if (busy.current) return;

    busy.current = true;

    setProcessing(true);
    setError(null);

    try {

      const success =
        await closeConversation(conversationId);

      if (!mounted.current) return;

      if (!success) {

        setError(
          'This conversation is no longer available.'
        );
      }

      // Refresh Discovery and Inbox.
      await refresh();

    } catch (err) {

      if (!mounted.current) return;

      setError(
        err instanceof Error
          ? err.message
          : String(err)
      );

    } finally {

      busy.current = false;

      if (mounted.current) {
        setProcessing(false);
      }
    }
  }

  return {

    gossips,
    conversations,
    currentGossip: gossips[0] ?? null,

    loading,
    processing,
    error: error ?? refreshError,
    refresh,

    dismiss: (id: string) =>
      decide(id, 'dismissed'),

    accept: (id: string) =>
      decide(id, 'accepted'),

    unfollow,
  };
}
