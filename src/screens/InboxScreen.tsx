
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import type {
  Conversation,
} from '../types/gossip.types';

import {
  GOSSIP_LIMITS,
} from '../constants/gossip.constants';

import { COLORS } from '../theme/colors';

import {
  SPACING,
  RADIUS,
} from '../theme/spacing';

import {
  FONT_SIZE,
  FONT_WEIGHT,
} from '../theme/typography';

import type {
  ContextRequestStatus,
} from '../types/context.types';

import {
  ConversationThread,
} from '../components/ConversationThread';

const REQUEST_LABELS:
  Record<ContextRequestStatus, string> = {

    unavailable:
      'Author routing unavailable',

    queued:
      'Waiting to cross paths again',

    delivered:
      'Request delivered · Awaiting reply',

    rejected:
      'Context request unavailable',

    expired:
      'Request expired',

  };

type InboxScreenProps = {
  conversations: Conversation[];
  loading: boolean;
  error: string | null;
};

export function InboxScreen({
  conversations,
  loading,
  error,
}: InboxScreenProps) {

  return (

    <View style={styles.container}>

      <View style={styles.header}>

        <Text style={styles.heading}>
          Your gossip
        </Text>

        <Text style={styles.counter}>
          {conversations.length}
          {' / '}
          {GOSSIP_LIMITS.ACTIVE_CONVERSATIONS}
        </Text>

      </View>

      <Text style={styles.description}>
        Stories you decided to follow.
      </Text>

      {error && (

        <Text style={styles.error}>
          {error}
        </Text>

      )}

      {loading ? (

        <Text style={styles.description}>
          Loading conversations...
        </Text>

      ) : conversations.length === 0 ? (

        <View style={styles.empty}>

          <Text style={styles.emptyTitle}>
            Nothing suspicious... yet.
          </Text>

          <Text style={styles.emptyDescription}>
            Ask for context on a gossip to start
            a conversation.
          </Text>

        </View>

      ) : (

        conversations.map(conversation => (

          <View
            key={conversation.id}
            style={styles.conversationCard}
          >

            <View style={styles.cardHeader}>

              <Text style={styles.sender}>
                Anonymous
              </Text>

              <View
                style={[
                  styles.statusIndicator,
                  {
                    backgroundColor:
                      conversation.status === 'active'
                        ? COLORS.success
                        : COLORS.warning,
                  },
                ]}
              />

            </View>

            <Text style={styles.content}>
              {conversation.gossipContent}
            </Text>

            <Text
            style={[
                styles.status,
                {
                color:
                    conversation.status === 'active'
                    ? COLORS.success
                    : conversation.requestStatus === 'delivered'
                        ? COLORS.primary
                        : COLORS.warning,
                },
            ]}
            >

            {conversation.status === 'active'

                ? 'Conversation active'

                : REQUEST_LABELS[
                    conversation.requestStatus
                ]}

            </Text>

            <Text style={styles.date}>
              {new Date(
                conversation.createdAt
              ).toLocaleString()}
            </Text>

            {conversation.authorRoutingId && (

            <ConversationThread
                requestId={conversation.id}
                role="requester"
                canReply={
                conversation.status === 'active'
                }
            />

            )}

          </View>

        ))

      )}

    </View>

  );
}

const styles = StyleSheet.create({

  container: {
    width: '100%',
    gap: SPACING.lg,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  heading: {
    color: COLORS.text,
    fontSize: FONT_SIZE.heading,
    fontWeight: FONT_WEIGHT.bold,
  },

  counter: {
    color: COLORS.primary,
    fontWeight: FONT_WEIGHT.semibold,
  },

  description: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },

  empty: {
    minHeight: 200,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
    gap: SPACING.md,
  },

  emptyTitle: {
    color: COLORS.text,
    fontSize: FONT_SIZE.message,
    fontWeight: FONT_WEIGHT.semibold,
    textAlign: 'center',
  },

  emptyDescription: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },

  conversationCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.xl,
    borderRadius: RADIUS.lg,
    gap: SPACING.md,
  },

  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  sender: {
    color: COLORS.primary,
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.semibold,
  },

  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: RADIUS.round,
  },

  content: {
    color: COLORS.text,
    fontSize: FONT_SIZE.message,
    fontWeight: FONT_WEIGHT.medium,
    lineHeight: 24,
  },

  status: {
    fontSize: FONT_SIZE.small,
  },

  date: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.caption,
  },

  error: {
    color: COLORS.error,
    fontSize: FONT_SIZE.small,
  },

});
