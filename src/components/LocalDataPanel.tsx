
import {
  useState,
} from 'react';

import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  cleanupExpiredData,
  getLocalDataSnapshot,
} from '../repositories/retention.repository';

import type {
  LocalDataSnapshot,
} from '../types/retention.types';

import {
  COLORS,
} from '../theme/colors';

import {
  SPACING,
  RADIUS,
} from '../theme/spacing';

import {
  FONT_SIZE,
  FONT_WEIGHT,
} from '../theme/typography';

type LocalDataPanelProps = {

  canClear: boolean;

  onClear: () => Promise<void>;

  onRefresh: () => Promise<void>;
};

export function LocalDataPanel({

  canClear,

  onClear,

  onRefresh,

}: LocalDataPanelProps) {

  const [snapshot, setSnapshot] =
    useState<LocalDataSnapshot | null>(null);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  async function refresh() {

    const data =
      await getLocalDataSnapshot();

    setSnapshot(data);
  }

  async function loadStatistics() {

    if (busy) return;

    setBusy(true);

    setError(null);

    try {

      await refresh();

    } catch {

      setError(
        'Unable to load local data.'
      );

    } finally {

      setBusy(false);
    }
  }

  async function handleCleanup() {

    if (busy) return;

    setBusy(true);

    setError(null);

    try {

      await cleanupExpiredData();

      await onRefresh();

      await refresh();

      Alert.alert(

        'Cleanup completed',

        'Expired local data has been removed.'
      );

    } catch {

      setError(
        'Unable to clean expired data.'
      );

    } finally {

      setBusy(false);
    }
  }

  async function handleClear() {

    if (busy || !canClear) return;

    setBusy(true);

    setError(null);

    try {

      await onClear();

      await refresh();

      Alert.alert(

        'Local content cleared',

        'Your blocking preferences and security identity have been preserved.'
      );

    } catch {

      setError(
        'Unable to clear local content.'
      );

    } finally {

      setBusy(false);
    }
  }

  function confirmClear() {

    if (!canClear || busy) return;

    Alert.alert(

      'Clear local content?',

      'This permanently removes your locally stored ' +
      'gossips, conversations and messages from the app. ' +
      'Your identity, blocking preferences and abuse ' +
      'prevention records will be preserved. ' +
      'Content already received by other participants ' +
      'will not be removed.',

      [

        {
          text: 'Cancel',
          style: 'cancel',
        },

        {
          text: 'Clear content',
          style: 'destructive',
          onPress: () => {

            void handleClear();
          },
        },

      ]
    );
  }

  const statistics = snapshot

    ? [

        {
          label: 'Discovery gossips',
          value: snapshot.discoveryCount,
        },

        {
          label: 'Active conversations',
          value: snapshot.conversationCount,
        },

        {
          label: 'Local publication records',
          value: snapshot.publicationCount,
        },

        {
          label: 'Conversation messages',
          value: snapshot.messageCount,
        },

        {
          label: 'Context requests',
          value: snapshot.requestCount,
        },

        {
          label: 'Blocked participants',
          value: snapshot.blockedPeerCount,
        },

      ]

    : [];

  return (

    <View style={styles.container}>

      <Text style={styles.heading}>
        Local Data
      </Text>

      <Text style={styles.caption}>
        Your content is stored on this device.
        Expired content is cleaned automatically.
      </Text>

      <Pressable

        accessibilityRole="button"

        disabled={busy}

        onPress={() => {
          void loadStatistics();
        }}

        style={[
          styles.button,
          busy && styles.disabled,
        ]}

      >

        <Text style={styles.actionText}>

          {busy
            ? 'Please wait...'
            : 'Refresh local data statistics'}

        </Text>

      </Pressable>

      {statistics.map(item => (

        <View

          key={item.label}

          style={styles.row}

        >

          <Text style={styles.caption}>
            {item.label}
          </Text>

          <Text style={styles.value}>
            {item.value}
          </Text>

        </View>

      ))}

      <Pressable

        accessibilityRole="button"

        disabled={busy}

        onPress={() => {
          void handleCleanup();
        }}

        style={[
          styles.button,
          busy && styles.disabled,
        ]}

      >

        <Text style={styles.actionText}>
          Clean expired data
        </Text>

      </Pressable>

      <Pressable

        accessibilityRole="button"

        disabled={busy || !canClear}

        onPress={confirmClear}

        style={[

          styles.dangerButton,

          (busy || !canClear) &&
            styles.disabled,

        ]}

      >

        <Text style={styles.dangerText}>
          Clear local content
        </Text>

      </Pressable>

      {!canClear && (

        <Text style={styles.caption}>
          Disable Gossip Mode to clear local content.
        </Text>

      )}

      <Text style={styles.caption}>
        Your identity and blocked participants
        will be preserved.
      </Text>

      {error && (

        <Text style={styles.dangerText}>
          {error}
        </Text>

      )}

    </View>
  );
}

const styles = StyleSheet.create({

  container: {

    backgroundColor: COLORS.surface,

    borderRadius: RADIUS.lg,

    padding: SPACING.lg,

    gap: SPACING.md,
  },

  heading: {

    color: COLORS.text,

    fontSize: FONT_SIZE.subtitle,

    fontWeight: FONT_WEIGHT.bold,
  },

  caption: {

    color: COLORS.textSecondary,

    fontSize: FONT_SIZE.small,

    lineHeight: 20,
  },

  row: {

    flexDirection: 'row',

    alignItems: 'center',

    justifyContent: 'space-between',

    gap: SPACING.md,
  },

  value: {

    color: COLORS.text,

    fontSize: FONT_SIZE.body,

    fontWeight: FONT_WEIGHT.semibold,
  },

  button: {

    backgroundColor: COLORS.surfaceElevated,

    borderRadius: RADIUS.md,

    padding: SPACING.md,

    minHeight: 44,

    alignItems: 'center',

    justifyContent: 'center',
  },

  actionText: {

    color: COLORS.primary,

    fontSize: FONT_SIZE.small,

    fontWeight: FONT_WEIGHT.medium,
  },

  dangerButton: {

    backgroundColor: COLORS.dismissBackground,

    borderRadius: RADIUS.md,

    padding: SPACING.md,

    minHeight: 44,

    justifyContent: 'center',

    alignItems: 'center',
  },

  dangerText: {

    color: COLORS.error,

    fontSize: FONT_SIZE.small,

    fontWeight: FONT_WEIGHT.medium,
  },

  disabled: {

    opacity: 0.4,
  },

});