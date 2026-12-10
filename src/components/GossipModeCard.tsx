
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

import { COLORS } from '../theme/colors';

import {
  SPACING,
  RADIUS,
} from '../theme/spacing';

import {
  FONT_SIZE,
  FONT_WEIGHT,
} from '../theme/typography';

type GossipModeCardProps = {

  statusLabel: string;

  statusDescription: string;

  indicatorColor: string;

  gossipMode: boolean;

  connectedCount: number;

  busy: boolean;

  disabled: boolean;

  buttonLabel: string;

  identityError: string | null;

  storageError: string | null;

  transportError: string | null;

  onToggle: () => void;
};

export function GossipModeCard({
  statusLabel,
  statusDescription,
  indicatorColor,
  gossipMode,
  connectedCount,
  busy,
  disabled,
  buttonLabel,
  identityError,
  storageError,
  transportError,
  onToggle,
}: GossipModeCardProps) {

  return (

    <View style={styles.container}>

      <View
        style={[
          styles.indicator,
          {
            backgroundColor: indicatorColor,
          },
        ]}
      />

      <Text style={styles.status}>
        {statusLabel}
      </Text>

      <Text style={styles.description}>
        {statusDescription}
      </Text>

      {gossipMode && (

        <Text style={styles.connectionCount}>
          {connectedCount} connected device(s)
        </Text>

      )}

      {identityError && (

        <Text style={styles.error}>
          Identity error: {identityError}
        </Text>

      )}

      {storageError && (

        <Text style={styles.error}>
          Storage error: {storageError}
        </Text>

      )}

      {transportError && (

        <Text style={styles.error}>
          {transportError}
        </Text>

      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{
          disabled,
          busy,
        }}
        disabled={disabled}
        onPress={onToggle}
        style={({ pressed }) => [

          styles.button,

          disabled && styles.buttonDisabled,

          pressed &&
            !disabled &&
            styles.buttonPressed,

        ]}
      >

        <Text style={styles.buttonText}>
          {buttonLabel}
        </Text>

      </Pressable>

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
    flexShrink: 0,
  },

  indicator: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginBottom: SPACING.sm,
  },

  status: {
    color: COLORS.text,
    fontSize: FONT_SIZE.subtitle,
    fontWeight: FONT_WEIGHT.bold,
    textAlign: 'center',
  },

  description: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
    textAlign: 'center',
  },

  connectionCount: {
    color: COLORS.primary,
    fontSize: FONT_SIZE.small,
    textAlign: 'center',
  },

  error: {
    color: COLORS.error,
    fontSize: FONT_SIZE.small,
    lineHeight: 20,
    textAlign: 'center',
  },

  button: {
    width: '100%',
    minHeight: 48,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    marginTop: SPACING.md,
    justifyContent: 'center',
  },

  buttonText: {
    color: COLORS.primaryText,
    fontSize: FONT_SIZE.button,
    fontWeight: FONT_WEIGHT.bold,
    textAlign: 'center',
  },

  buttonDisabled: {
    opacity: 0.5,
  },

  buttonPressed: {
    opacity: 0.8,
  },

});
