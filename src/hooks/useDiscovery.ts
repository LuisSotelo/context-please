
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

    void refresh();

    return () => {
      mounted.current = false;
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

  return {

    gossips,

    conversations,

    currentGossip: gossips[0] ?? null,

    loading,

    processing,

    error,

    refresh,

    dismiss: (id: string) =>
      decide(id, 'dismissed'),

    accept: (id: string) =>
      decide(id, 'accepted'),
  };
}
