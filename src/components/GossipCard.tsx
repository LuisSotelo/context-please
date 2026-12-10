
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
} from 'react-native';

import {
  useSwipeGesture,
} from '../hooks/useSwipeGesture';

import type {
  StoredGossip,
} from '../types/gossip.types';

import { COLORS } from '../theme/colors';

import {
  SPACING,
  RADIUS,
} from '../theme/spacing';

import {
  FONT_SIZE,
  FONT_WEIGHT,
} from '../theme/typography';

type GossipCardProps = {

  gossip: StoredGossip;

  processing: boolean;

  inboxFull: boolean;

  onAccept: (id: string) => Promise<void>;

  onDismiss: (id: string) => Promise<void>;
};

export function GossipCard({

  gossip,

  processing,

  inboxFull,

  onAccept,

  onDismiss,

}: GossipCardProps) {

  const {

    panHandlers,

    animatedStyle,

    acceptOpacity,

    dismissOpacity,

    animating,

    swipeLeft,

    swipeRight,

  } = useSwipeGesture({

    disabled: processing,

    canSwipeRight: !inboxFull,

    onSwipeLeft: () =>
      onDismiss(gossip.id),

    onSwipeRight: () =>
      onAccept(gossip.id),

  });

  const busy =
    processing || animating;

  const acceptDisabled =
    busy || inboxFull;

  return (

    <View style={styles.wrapper}>

      {/* Animated gossip card */}

      <Animated.View
        style={[
          styles.container,
          animatedStyle,
        ]}
        {...panHandlers}
      >

        <Text style={styles.sender}>
          Overheard nearby · Anonymous
        </Text>

        <View style={styles.contentContainer}>

          <Text style={styles.content}>
            {gossip.content}
          </Text>

        </View>

        <Text style={styles.receivedAt}>
          {new Date(
            gossip.receivedAt
          ).toLocaleString()}
        </Text>

        {/* Dismiss indicator */}

        <Animated.View
          pointerEvents="none"
          style={[
            styles.stamp,
            styles.dismissStamp,
            {
              opacity: dismissOpacity,
            },
          ]}
        >

          <Text style={styles.dismissStampText}>
            PASS
          </Text>

        </Animated.View>

        {/* Accept indicator */}

        <Animated.View
          pointerEvents="none"
          style={[
            styles.stamp,
            styles.acceptStamp,
            inboxFull && styles.blockedStamp,
            {
              opacity: acceptOpacity,
            },
          ]}
        >

          <Text
            style={[
              styles.acceptStampText,
              inboxFull &&
                styles.blockedStampText,
            ]}
          >

            {inboxFull
              ? 'INBOX FULL'
              : 'CONTEXT PLEASE!'}

          </Text>

        </Animated.View>

      </Animated.View>

      {/* Accessible decision buttons */}

      <View style={styles.decisionRow}>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss gossip"
          accessibilityState={{
            disabled: busy,
            busy,
          }}
          disabled={busy}
          onPress={swipeLeft}
          style={({ pressed }) => [

            styles.dismissButton,

            busy && styles.disabled,

            pressed &&
              !busy &&
              styles.pressed,

          ]}
        >

          <Text style={styles.decisionIcon}>
            ×
          </Text>

          <Text style={styles.dismissText}>
            Pass
          </Text>

        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Request context"
          accessibilityState={{
            disabled: acceptDisabled,
            busy,
          }}
          disabled={acceptDisabled}
          onPress={swipeRight}
          style={({ pressed }) => [

            styles.acceptButton,

            acceptDisabled &&
              styles.disabled,

            pressed &&
              !acceptDisabled &&
              styles.pressed,

          ]}
        >

          <Text style={styles.acceptIcon}>
            →
          </Text>

          <Text style={styles.acceptText}>

            {inboxFull
              ? 'Inbox full'
              : 'Context please!'}

          </Text>

        </Pressable>

      </View>

      <Text style={styles.hint}>

        {inboxFull

          ? 'Your conversation inbox is full.'

          : 'Swipe left to pass · Swipe right for context'}

      </Text>

    </View>
  );
}

const styles = StyleSheet.create({

  wrapper: {
    width: '100%',
    gap: SPACING.lg,
  },

  container: {
    width: '100%',
    minHeight: 260,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    gap: SPACING.xl,
    justifyContent: 'space-between',
  },

  sender: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
    letterSpacing: 0.3,
  },

  contentContainer: {
    minHeight: 120,
    justifyContent: 'center',
  },

  content: {
    color: COLORS.text,
    fontSize: FONT_SIZE.gossip,
    fontWeight: FONT_WEIGHT.semibold,
    lineHeight: 30,
  },

  receivedAt: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.caption,
  },

  stamp: {
    position: 'absolute',
    top: SPACING.lg,
    left: SPACING.lg,
    right: SPACING.lg,
    borderWidth: 3,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    zIndex: 10,
  },

  dismissStamp: {
    borderColor: COLORS.dismiss,
    transform: [
      { rotate: '-10deg' },
    ],
  },

  acceptStamp: {
    borderColor: COLORS.success,
    transform: [
      { rotate: '10deg' },
    ],
  },

  blockedStamp: {
    borderColor: COLORS.warning,
  },

  dismissStampText: {
    color: COLORS.dismiss,
    fontSize: FONT_SIZE.heading,
    fontWeight: FONT_WEIGHT.extraBold,
  },

  acceptStampText: {
    color: COLORS.success,
    fontSize: FONT_SIZE.subtitle,
    fontWeight: FONT_WEIGHT.extraBold,
    textAlign: 'center',
  },

  blockedStampText: {
    color: COLORS.warning,
  },

  decisionRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    width: '100%',
  },

  dismissButton: {
    flex: 1,
    minHeight: 72,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.dismissBackground,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.sm,
    gap: SPACING.xs,
  },

  acceptButton: {
    flex: 1,
    minHeight: 72,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.sm,
    gap: SPACING.xs,
  },

  decisionIcon: {
    color: COLORS.dismiss,
    fontSize: 30,
    fontWeight: FONT_WEIGHT.bold,
  },

  acceptIcon: {
    color: COLORS.primaryText,
    fontSize: 26,
    fontWeight: FONT_WEIGHT.bold,
  },

  dismissText: {
    color: COLORS.dismiss,
    fontSize: FONT_SIZE.button,
    fontWeight: FONT_WEIGHT.bold,
    textAlign: 'center',
  },

  acceptText: {
    color: COLORS.primaryText,
    fontSize: FONT_SIZE.button,
    fontWeight: FONT_WEIGHT.bold,
    textAlign: 'center',
  },

  hint: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.caption,
    textAlign: 'center',
    lineHeight: 18,
  },

  disabled: {
    opacity: 0.5,
  },

  pressed: {
    opacity: 0.8,
  },

});
