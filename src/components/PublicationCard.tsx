
import {
  View,
  Text,
  Pressable,
  Alert,
  StyleSheet,
} from 'react-native';

import type {
  Publication,
  PublicationStatus,
} from '../types/publication.types';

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

type PublicationCardProps = {

  publication: Publication;

  processing: boolean;

  onWithdraw: (id: string) => Promise<void>;
};

const STATUS_LABELS:
  Record<PublicationStatus, string> = {

    published: 'Published locally',

    limit_reached: 'Recipient limit reached',

    expired: 'Expired',

    withdrawn: 'Withdrawn',

  };

const STATUS_COLORS:
  Record<PublicationStatus, string> = {

    published: COLORS.success,

    limit_reached: COLORS.primary,

    expired: COLORS.textMuted,

    withdrawn: COLORS.dismiss,

  };

export function PublicationCard({

  publication,

  processing,

  onWithdraw,

}: PublicationCardProps) {

  const canWithdraw =
    publication.status === 'published' ||
    publication.status === 'limit_reached';

  const progress = Math.min(

    1,

    publication.recipientCount /
      GOSSIP_LIMITS.MAX_RECIPIENTS
  );

  function confirmWithdraw() {

    Alert.alert(

      'Withdraw gossip?',

      'This will stop future distribution. Previously delivered copies cannot be removed.',

      [

        {
          text: 'Cancel',
          style: 'cancel',
        },

        {
          text: 'Withdraw',
          style: 'destructive',
          onPress: () => {
            void onWithdraw(publication.id);
          },
        },

      ]
    );
  }

  return (

    <View style={styles.container}>

      <View style={styles.header}>

        <Text style={styles.sender}>
          Your publication
        </Text>

        <Text
          style={[
            styles.status,
            {
              color:
                STATUS_COLORS[publication.status],
            },
          ]}
        >
          {STATUS_LABELS[publication.status]}
        </Text>

      </View>

      <Text style={styles.content}>
        {publication.content}
      </Text>

      <View style={styles.deliveryHeader}>

        <Text style={styles.caption}>
          Delivered to
        </Text>

        <Text style={styles.counter}>
          {publication.recipientCount}
          {' / '}
          {GOSSIP_LIMITS.MAX_RECIPIENTS}
        </Text>

      </View>

      <View style={styles.progressTrack}>

        <View
          style={[
            styles.progressFill,
            {
              width:
                `${progress * 100}%`,
            },
          ]}
        />

      </View>

      <Text style={styles.caption}>
        Published:{' '}
        {new Date(
          publication.createdAt
        ).toLocaleString()}
      </Text>

      <Text style={styles.caption}>
        Expires:{' '}
        {new Date(
          publication.expiresAt
        ).toLocaleString()}
      </Text>

      {canWithdraw && (

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            disabled: processing,
          }}
          disabled={processing}
          onPress={confirmWithdraw}
          style={[
            styles.withdrawButton,
            processing && styles.disabled,
          ]}
        >

          <Text style={styles.withdrawText}>
            Withdraw gossip
          </Text>

        </Pressable>

      )}

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    backgroundColor: COLORS.surface,
    padding: SPACING.xl,
    borderRadius: RADIUS.lg,
    gap: SPACING.md,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },

  sender: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
  },

  status: {
    fontSize: FONT_SIZE.caption,
    fontWeight: FONT_WEIGHT.semibold,
  },

  content: {
    color: COLORS.text,
    fontSize: FONT_SIZE.message,
    lineHeight: 24,
  },

  deliveryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  caption: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.caption,
  },

  counter: {
    color: COLORS.primary,
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.semibold,
  },

  progressTrack: {
    height: 6,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.round,
  },

  withdrawButton: {
    borderWidth: 1,
    borderColor: COLORS.dismiss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },

  withdrawText: {
    color: COLORS.dismiss,
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.semibold,
  },

  disabled: {
    opacity: 0.5,
  },

});
