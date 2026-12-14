
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  AppState,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Keyboard,
} from 'react-native';

import {
  getConversationMessages,
  queueConversationMessage,
} from '../repositories/conversation.repository';

import type {
  ConversationRole,
  ConversationMessage,
} from '../types/conversation.types';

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

type ConversationThreadProps = {

  requestId: string;

  role: ConversationRole;

  canReply: boolean;
};

export function ConversationThread({

  requestId,

  role,

  canReply,

}: ConversationThreadProps) {

  const [messages, setMessages] =
    useState<ConversationMessage[]>([]);

  const [draft, setDraft] =
    useState('');

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const mounted = useRef(false);

  const busy = useRef(false);

  // ========================================
  // Refresh thread
  // ========================================

  const refresh = useCallback(async () => {

    try {

      const data =
        await getConversationMessages(
          requestId,
          role
        );

      if (!mounted.current) return;

      setMessages(data);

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

  }, [requestId, role]);

  useEffect(() => {

    mounted.current = true;

    // Schedule the initial database refresh.
    const initialRefresh = setTimeout(() => {

      void refresh();

    }, 0);

    const interval = setInterval(() => {

      if (
        AppState.currentState === 'active' &&
        !busy.current
      ) {

        void refresh();
      }

    }, 3000);

    return () => {

      mounted.current = false;

      clearInterval(interval);

      clearTimeout(initialRefresh);
    };

  }, [refresh]);

  // ========================================
  // Message availability
  // ========================================

  const hasPendingMessage =
    messages.some(message =>

      message.direction === 'outgoing' &&

      message.deliveryStatus === 'queued'
    );

  const replyDisabled =

    loading ||

    processing ||

    !canReply ||

    hasPendingMessage ||

    !draft.trim();

  // ========================================
  // Queue reply
  // ========================================

  async function handleReply() {

    if (
      replyDisabled ||
      busy.current
    ) {

      return;
    }

    busy.current = true;

    setProcessing(true);
    setError(null);

    Keyboard.dismiss();

    const submittedDraft = draft;

    try {

      const result =
        await queueConversationMessage(

          requestId,

          role,

          submittedDraft
        );

      if (!mounted.current) return;

      if (result === 'success') {

        setDraft(current =>

          current === submittedDraft

            ? ''

            : current
        );

      } else if (
        result === 'pending_message'
      ) {

        setError(
          'You already have a pending message.'
        );

      } else if (
        result === 'unavailable'
      ) {

        setError(
          'This conversation is no longer available.'
        );

      } else {

        setError(
          'Enter a valid reply.'
        );
      }

      await refresh();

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

  return (

    <View style={styles.container}>

      {loading && (

        <Text style={styles.caption}>
          Loading conversation...
        </Text>

      )}

      {messages.map(message => {

        const outgoing =
          message.direction === 'outgoing';

        return (

          <View
            key={message.id}
            style={[
              styles.bubble,

              outgoing
                ? styles.outgoing
                : styles.incoming,
            ]}
          >

            <Text style={styles.sender}>

              {outgoing
                ? 'You'
                : 'Anonymous'}

            </Text>

            <Text style={styles.content}>
              {message.content}
            </Text>

            <Text style={styles.date}>

              {new Date(
                message.createdAt
              ).toLocaleString()}

            </Text>

            {outgoing && (

              <Text
                style={[
                  styles.deliveryStatus,
                  {
                    color:
                      message.deliveryStatus === 'queued'

                        ? COLORS.warning

                        : message.deliveryStatus === 'expired'

                          ? COLORS.error

                          : COLORS.success,
                  },
                ]}
              >

                {message.deliveryStatus === 'queued'

                  ? 'Waiting for your next encounter'

                  : message.deliveryStatus === 'expired'

                    ? 'Message expired'

                    : 'Delivered'}

              </Text>

            )}

          </View>

        );
      })}

      {!loading && messages.length === 0 && (

        <Text style={styles.caption}>

          {role === 'author'

            ? 'Give them some context.'

            : 'Waiting for the author to reply.'}

        </Text>

      )}

      {hasPendingMessage ? (

        <View style={styles.waitingCard}>

          <Text style={styles.waitingText}>
            Your reply is saved.
          </Text>

          <Text style={styles.caption}>
            Cross paths again to deliver it.
          </Text>

        </View>

      ) : canReply && !loading ? (

        <View style={styles.editor}>

          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            editable={!processing}
            multiline
            maxLength={
              GOSSIP_LIMITS.MAX_CHARACTERS
            }
            placeholder="Here's the context..."
            placeholderTextColor={
              COLORS.textMuted
            }
            textAlignVertical="top"
            accessibilityLabel="Write a reply"
          />

          <Text style={styles.counter}>
            {draft.length}
            {' / '}
            {GOSSIP_LIMITS.MAX_CHARACTERS}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: replyDisabled,
              busy: processing,
            }}
            disabled={replyDisabled}
            onPress={() => {
              void handleReply();
            }}
            style={[
              styles.replyButton,

              replyDisabled &&
                styles.disabled,
            ]}
          >

            <Text style={styles.replyText}>

              {processing

                ? 'Saving...'

                : 'Save reply'}

            </Text>

          </Pressable>

          <Text style={styles.caption}>
            Delivered during a future encounter.
          </Text>

        </View>

      ) : null}

      {error && (

        <Text style={styles.error}>
          {error}
        </Text>

      )}

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    width: '100%',
    gap: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  bubble: {
    maxWidth: '90%',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },

  incoming: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surfaceElevated,
  },

  outgoing: {
    alignSelf: 'flex-end',
    backgroundColor: '#38304c',
  },

  sender: {
    color: COLORS.primary,
    fontSize: FONT_SIZE.caption,
    fontWeight: FONT_WEIGHT.bold,
  },

  content: {
    color: COLORS.text,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },

  date: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.caption,
  },

  deliveryStatus: {
    fontSize: FONT_SIZE.caption,
    fontWeight: FONT_WEIGHT.medium,
  },

  caption: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
    lineHeight: 18,
  },

  waitingCard: {
    backgroundColor: COLORS.surfaceElevated,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    gap: SPACING.sm,
  },

  waitingText: {
    color: COLORS.warning,
    fontWeight: FONT_WEIGHT.semibold,
  },

  editor: {
    gap: SPACING.md,
  },

  input: {
    minHeight: 90,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    color: COLORS.text,
    padding: SPACING.md,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },

  counter: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.caption,
    textAlign: 'right',
  },

  replyButton: {
    minHeight: 48,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.md,
  },

  replyText: {
    color: COLORS.primaryText,
    fontSize: FONT_SIZE.button,
    fontWeight: FONT_WEIGHT.bold,
  },

  disabled: {
    opacity: 0.4,
  },

  error: {
    color: COLORS.error,
    fontSize: FONT_SIZE.small,
  },

});
