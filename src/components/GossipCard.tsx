
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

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

  onAccept: (id: string) => void;

  onDismiss: (id: string) => void;
};

export function GossipCard({
  gossip,
  processing,
  inboxFull,
  onAccept,
  onDismiss,
}: GossipCardProps) {

  const acceptDisabled =
    processing || inboxFull;

  return (

    <View style={styles.container}>

      <Text style={styles.sender}>
        Overheard nearby · Anonymous
      </Text>

      <Text style={styles.content}>
        {gossip.content}
      </Text>

      <Text style={styles.receivedAt}>
        {new Date(
          gossip.receivedAt
        ).toLocaleString()}
      </Text>

      <View style={styles.decisionRow}>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss gossip"
          accessibilityState={{
            disabled: processing,
            busy: processing,
          }}
          disabled={processing}
          onPress={() => onDismiss(gossip.id)}
          style={({ pressed }) => [

            styles.dismissButton,

            processing && styles.disabled,

            pressed &&
              !processing &&
              styles.pressed,

          ]}
        >

          <Text style={styles.dismissText}>
            Pass
          </Text>

        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Request context"
          accessibilityState={{
            disabled: acceptDisabled,
            busy: processing,
          }}
          disabled={acceptDisabled}
          onPress={() => onAccept(gossip.id)}
          style={({ pressed }) => [

            styles.acceptButton,

            acceptDisabled && styles.disabled,

            pressed &&
              !acceptDisabled &&
              styles.pressed,

          ]}
        >

          <Text style={styles.acceptText}>

            {inboxFull
              ? 'Inbox full'
              : 'Context please!'}

          </Text>

        </Pressable>

      </View>

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    width: '100%',
    minHeight: 220,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: SPACING.lg,
    justifyContent: 'space-between',
  },

  sender: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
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

  decisionRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    width: '100%',
  },

  dismissButton: {
    flex: 1,
    minHeight: 48,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dismissBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },

  acceptButton: {
    flex: 1,
    minHeight: 48,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  dismissText: {
    color: COLORS.dismiss,
    fontWeight: FONT_WEIGHT.bold,
    fontSize: FONT_SIZE.button,
    textAlign: 'center',
  },

  acceptText: {
    color: COLORS.primaryText,
    fontWeight: FONT_WEIGHT.bold,
    fontSize: FONT_SIZE.button,
    textAlign: 'center',
  },

  disabled: {
    opacity: 0.5,
  },

  pressed: {
    opacity: 0.8,
  },

});
