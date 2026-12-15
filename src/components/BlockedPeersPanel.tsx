
import {
  useState,
} from 'react';

import {
  Alert,
  Pressable,
  Text,
  View,
  StyleSheet,
} from 'react-native';

import type {
  BlockedPeer,
} from '../types/privacy.types';

import {
  getBlockedPeers,
  unblockPeer,
} from '../repositories/privacy.repository';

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

export function BlockedPeersPanel() {

  const [expanded, setExpanded] =
    useState(false);

  const [peers, setPeers] =
    useState<BlockedPeer[]>([]);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  async function refresh() {

    const data =
      await getBlockedPeers();

    setPeers(data);
  }

  async function togglePanel() {

    if (processing) return;

    if (expanded) {

      setExpanded(false);

      return;
    }

    setExpanded(true);

    setProcessing(true);

    setError(null);

    try {

      await refresh();

    } catch {

      setError(
        'Unable to load blocked participants.'
      );

    } finally {

      setProcessing(false);
    }
  }

  async function handleUnblock(
    peerId: string
  ) {

    if (processing) return;

    setProcessing(true);

    setError(null);

    try {

      await unblockPeer(peerId);

      await refresh();

    } catch {

      setError(
        'Unable to unblock participant.'
      );

    } finally {

      setProcessing(false);
    }
  }

  function confirmUnblock(
    peerId: string
  ) {

    Alert.alert(

      'Unblock participant?',

      'Future interactions will be allowed. ' +
      'Previously closed conversations ' +
      'will not be restored.',

      [

        {
          text: 'Cancel',
          style: 'cancel',
        },

        {
          text: 'Unblock',
          onPress: () => {
            void handleUnblock(peerId);
          },
        },

      ]
    );
  }

  return (

    <View style={styles.container}>

      <Text style={styles.heading}>

        Privacy &amp; Safety

      </Text>

      <Text style={styles.caption}>

        Control who can interact with you.

      </Text>

      <Pressable

        accessibilityRole="button"

        accessibilityState={{
          expanded,
          disabled: processing,
        }}

        disabled={processing}

        onPress={() => {
          void togglePanel();
        }}

        style={styles.manageButton}

      >

        <Text style={styles.actionText}>

          {expanded

            ? 'Hide blocked participants'

            : 'Manage blocked participants'}

        </Text>

      </Pressable>

      {expanded && (

        <View style={styles.list}>

          {processing && (

            <Text style={styles.caption}>

              Loading...

            </Text>

          )}

          {!processing &&
            peers.length === 0 && (

              <Text style={styles.caption}>

                No blocked participants.

              </Text>

          )}

          {peers.map(peer => (

            <View

              key={peer.peerId}

              style={styles.peerRow}

            >

              <View style={styles.peerInfo}>

                <Text style={styles.peerName}>

                  Anonymous ·{' '}

                  {peer.peerId
                    .slice(0, 8)
                    .toUpperCase()}

                </Text>

                <Text style={styles.caption}>

                  Blocked{' '}

                  {new Date(
                    peer.blockedAt
                  ).toLocaleDateString()}

                </Text>

              </View>

              <Pressable

                accessibilityRole="button"

                accessibilityLabel={
                  'Unblock participant ' +
                  peer.peerId.slice(0, 8)
                }

                disabled={processing}

                onPress={() =>
                  confirmUnblock(peer.peerId)
                }

                style={styles.unblockButton}

              >

                <Text style={styles.actionText}>

                  Unblock

                </Text>

              </Pressable>

            </View>

          ))}

        </View>

      )}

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
  },

  manageButton: {

    backgroundColor: COLORS.surfaceElevated,

    borderRadius: RADIUS.md,

    alignItems: 'center',

    padding: SPACING.md,
  },

  actionText: {

    color: COLORS.primary,

    fontSize: FONT_SIZE.small,

    fontWeight: FONT_WEIGHT.semibold,
  },

  list: {

    gap: SPACING.md,
  },

  peerRow: {

    flexDirection: 'row',

    alignItems: 'center',

    gap: SPACING.md,

    paddingVertical: SPACING.md,

    borderTopWidth: 1,

    borderTopColor: COLORS.border,
  },

  peerInfo: {

    flex: 1,

    gap: SPACING.xs,
  },

  peerName: {

    color: COLORS.text,

    fontSize: FONT_SIZE.body,
  },

  unblockButton: {

    minHeight: 44,

    justifyContent: 'center',

    paddingHorizontal: SPACING.md,

    borderRadius: RADIUS.md,

    borderWidth: 1,

    borderColor: COLORS.border,
  },

  error: {

    color: COLORS.error,

    fontSize: FONT_SIZE.small,
  },

});
