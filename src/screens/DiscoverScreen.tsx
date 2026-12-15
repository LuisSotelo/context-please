
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

import { Fragment, useRef, useState } from 'react';

import { GossipCard } from '../components/GossipCard';

import type {
  StoredGossip,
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

import {
  seedTestGossips,
} from '../dev/gossip.fixtures';

import {
  runSecurityTests,
} from '../dev/security.tests';

import {
  runEncryptionTests,
} from '../dev/encryption.tests';

import {
  BlockPeerButton,
} from '../components/BlockPeerButton';

import {
  runAbuseTests,
} from '../dev/abuse.tests';

type DiscoverScreenProps = {

  gossips: StoredGossip[];

  conversations: Conversation[];

  loading: boolean;

  processing: boolean;

  error: string | null;

  onAccept: (id: string) => Promise<void>;

  onDismiss: (id: string) => Promise<void>;

  onRefresh: () => Promise<void>;

  onBlockPeer: (
  peerId: string
) => Promise<void>;
};

export function DiscoverScreen({
  gossips,
  conversations,
  loading,
  processing,
  error,
  onAccept,
  onDismiss,
  onRefresh,
  onBlockPeer,
}: DiscoverScreenProps) {

  const currentGossip =
    gossips[0] ?? null;

  const inboxFull =
    conversations.length >=
    GOSSIP_LIMITS.ACTIVE_CONVERSATIONS;

  const [seeding, setSeeding] =
    useState(false);

  const [seedError, setSeedError] =
    useState<string | null>(null);

  const seedLock = useRef(false);

  async function generateTestGossips() {

    if (!__DEV__ || seedLock.current || processing) {
      return;
    }

    seedLock.current = true;

    setSeeding(true);
    setSeedError(null);

    try {

      await seedTestGossips();

      await onRefresh();

    } catch (err) {

      setSeedError(
        err instanceof Error
          ? err.message
          : String(err)
      );

    } finally {

      seedLock.current = false;
      setSeeding(false);
    }
  }

  return (

    <View style={styles.container}>

      <View style={styles.header}>

        <Text style={styles.heading}>
          Discover
        </Text>

        <Text style={styles.counter}>
          {gossips.length} / {GOSSIP_LIMITS.DISCOVERY_QUEUE}
        </Text>

      </View>

      {loading ? (

        <Text style={styles.description}>
          Loading gossips...
        </Text>

      ) : currentGossip ? (

        <Fragment key={currentGossip.id}>
        <GossipCard
        key={currentGossip.id}
        gossip={currentGossip}
        processing={processing || seeding}
        inboxFull={inboxFull}
        onAccept={onAccept}
        onDismiss={onDismiss}
        />
        <BlockPeerButton
          peerId={currentGossip.authorRoutingId}
          onBlock={onBlockPeer}
          disabled={processing || seeding}
        />
        </Fragment>

      ) : (

        <View style={styles.empty}>

          <Text style={styles.emptyTitle}>
            {"You're all caught up."}
          </Text>

          <Text style={styles.description}>
            Cross paths with someone new.
          </Text>

        </View>

      )}

      {error && (

        <Text style={styles.error}>
          {error}
        </Text>

      )}

      <Text style={styles.description}>
        Conversations: {conversations.length}
        {' / '}
        {GOSSIP_LIMITS.ACTIVE_CONVERSATIONS}
      </Text>


      {__DEV__ && (

        <View style={styles.devTools}>

          <Text style={styles.devLabel}>
            Development tools
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: seeding || processing || loading,
              busy: seeding,
            }}
            disabled={seeding || processing || loading}
            onPress={() => {
              void generateTestGossips();
            }}
            style={[
              styles.devButton,
              (seeding || processing || loading) &&
                styles.disabled,
            ]}
          >

            <Text style={styles.devButtonText}>
              {seeding
                ? 'Generating...'
                : 'Generate test gossips'}
            </Text>

          </Pressable>

          {seedError && (
            <Text style={styles.error}>
              {seedError}
            </Text>
          )}

          <Pressable
              onPress={() => {

                void runSecurityTests().catch(error => {

                  console.error(
                    'Security tests failed:',
                    error
                  );
                });
              }}
              style={{
                backgroundColor: COLORS.surfaceElevated,
                padding: SPACING.lg,
                borderRadius: RADIUS.md,
              }}
            >

              <Text
                style={{
                  color: COLORS.primary,
                  textAlign: 'center',
                }}
              >
                Run security tests
              </Text>

            </Pressable>

            <Pressable

              onPress={() => {

                void runEncryptionTests().catch(error => {

                  console.error(
                    'Encryption tests failed:',
                    error
                  );
                });
              }}

              style={{

                backgroundColor: COLORS.surfaceElevated,

                padding: SPACING.lg,

                borderRadius: RADIUS.md,

              }}

            >

              <Text
                style={{
                  color: COLORS.primary,
                  textAlign: 'center',
                }}
              >

                Run encryption tests

              </Text>

            </Pressable>

            <Pressable

              onPress={() => {

                try {

                  runAbuseTests();

                } catch (error) {

                  console.error(
                    'Abuse protection tests failed:',
                    error
                  );
                }
              }}

              style={styles.devButton}

            >

              <Text style={styles.devButtonText}>

                Run abuse tests

              </Text>

            </Pressable>

        </View>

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
    textAlign: 'center',
    lineHeight: 22,
  },

  empty: {
    minHeight: 160,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
    gap: SPACING.sm,
  },

  emptyTitle: {
    color: COLORS.text,
    fontSize: FONT_SIZE.message,
    fontWeight: FONT_WEIGHT.semibold,
    textAlign: 'center',
  },

  error: {
    color: COLORS.error,
    fontSize: FONT_SIZE.small,
    textAlign: 'center',
  },

  devTools: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.lg,
    gap: SPACING.md,
  },

  devLabel: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.caption,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  devButton: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },

  devButtonText: {
    color: COLORS.primary,
    fontWeight: FONT_WEIGHT.semibold,
  },

  disabled: {
    opacity: 0.5,
  },

});
