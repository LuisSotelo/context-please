
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import type {
  IncomingContextRequest,
} from '../types/context.types';

import { COLORS } from '../theme/colors';

import {
  SPACING,
  RADIUS,
} from '../theme/spacing';

import {
  FONT_SIZE,
  FONT_WEIGHT,
} from '../theme/typography';

type ContextRequestCardProps = {

  request: IncomingContextRequest;
};

export function ContextRequestCard({
  request,
}: ContextRequestCardProps) {

  return (

    <View style={styles.container}>

      <View style={styles.header}>

        <Text style={styles.title}>
          Someone wants context!
        </Text>

        <View style={styles.indicator} />

      </View>

      <Text style={styles.caption}>
        Regarding your gossip:
      </Text>

      <View style={styles.quote}>

        <Text style={styles.content}>
          {request.gossipContent}
        </Text>

      </View>

      <Text style={styles.caption}>
        An anonymous participant requested
        more context.
      </Text>

      <Text style={styles.date}>
        Received:{' '}
        {new Date(
          request.receivedAt
        ).toLocaleString()}
      </Text>

      <Text style={styles.date}>
        Expires:{' '}
        {new Date(
          request.expiresAt
        ).toLocaleString()}
      </Text>

      <View style={styles.pendingReply}>

        <Text style={styles.pendingText}>
          Reply support is coming next.
        </Text>

      </View>

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    gap: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },

  title: {
    flex: 1,
    color: COLORS.primary,
    fontSize: FONT_SIZE.message,
    fontWeight: FONT_WEIGHT.bold,
  },

  indicator: {
    width: 9,
    height: 9,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.success,
  },

  caption: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
    lineHeight: 20,
  },

  quote: {
    backgroundColor: COLORS.surfaceElevated,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
  },

  content: {
    color: COLORS.text,
    fontSize: FONT_SIZE.message,
    lineHeight: 24,
  },

  date: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.caption,
  },

  pendingReply: {
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    padding: SPACING.md,
    alignItems: 'center',
  },

  pendingText: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
    textAlign: 'center',
  },

});
