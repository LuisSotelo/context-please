
import { useNearby } from './src/hooks/useNearby';
import { useIdentity } from './src/hooks/useIdentity';

import {
  StyleSheet,
  Text,
  View,
  Pressable,
  StatusBar,
  ScrollView,
} from 'react-native';

import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';

import { useDiscovery } from './src/hooks/useDiscovery';

import {
  seedTestGossips,
} from './src/dev/gossip.fixtures';

import {
  GOSSIP_LIMITS,
} from './src/constants/gossip.constants';

export default function App() {

  const {
    deviceId,
    loading: identityLoading,
    error: identityError,
    isReady: identityReady,
  } = useIdentity();

  const {
    status,
    peers,
    connectedPeers,
    storageReady,
    storageError,
    error,
    start,
    stop,
    isActive: gossipMode,
  } = useNearby();

  const isBusy =
    identityLoading ||
    (!storageReady && !storageError) ||
    status === 'starting' ||
    status === 'stopping';

  const isButtonDisabled =
    isBusy ||
    (!gossipMode && (
      !identityReady ||
      !storageReady ||
      !!storageError
    ));

    const {
      gossips,
      conversations,
      currentGossip,
      loading: discoveryLoading,
      processing: discoveryProcessing,
      error: discoveryError,
      refresh: refreshDiscovery,
      accept,
      dismiss,
    } = useDiscovery();

    const isInboxFull =
      conversations.length >=
      GOSSIP_LIMITS.ACTIVE_CONVERSATIONS;

    const isAcceptDisabled =
      discoveryProcessing || isInboxFull;

  // ========================================
  // Determine the current visual status
  // ========================================

  const statusLabel =
  identityLoading
    ? 'Initializing identity...'
    : identityError
      ? 'Identity unavailable'
      : storageError
        ? 'Storage unavailable'
        : !storageReady
          ? 'Initializing storage...'
          : status === 'starting'
            ? 'Starting Gossip Mode...'
            : status === 'stopping'
              ? 'Going invisible...'
              : status === 'error'
                ? 'Something went wrong'
                : gossipMode
                  ? 'Gossip mode enabled'
                  : 'Gossip mode disabled';

const indicatorColor =
  identityError ||
  storageError ||
  status === 'error'
    ? '#f87171'
    : isBusy
      ? '#fbbf24'
      : gossipMode
        ? '#4ade80'
        : '#71717a';

const statusDescription =
  identityLoading
    ? 'Preparing your local identity...'
    : identityError
      ? 'Unable to initialize your local identity.'
      : storageError
        ? 'A local storage error occurred.'
        : !storageReady
          ? 'Preparing your local database...'
          : status === 'starting'
            ? 'Starting nearby discovery...'
            : status === 'stopping'
              ? 'Stopping nearby discovery...'
              : status === 'error'
                ? 'Unable to start nearby discovery.'
                : gossipMode
                  ? `${peers.length} nearby device(s)`
                  : 'You are currently invisible.';

  return (
    <SafeAreaProvider>

      <SafeAreaView style={styles.container}>

        <StatusBar barStyle="light-content" />

        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.screenContent}
          showsVerticalScrollIndicator={false}
        >

        {/* Application header */}

        <Text style={styles.logo}>
          context please.
        </Text>

        <Text style={styles.tagline}>
          No names. No profiles. Just context.
        </Text>

        {/* Gossip Mode card */}

        <View style={styles.card}>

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

          {identityError && (
            <Text style={styles.errorText}>
              Identity initialization failed: {identityError}
            </Text>
          )}

          {/* Connection counter */}

          {gossipMode && (
            <Text style={styles.connectionCount}>
              {connectedPeers.length} connected device(s)
            </Text>
          )}

          {/* Display transport errors */}

          {error && (
            <Text style={styles.errorText}>
              {error}
            </Text>
          )}

          {storageError && (
            <Text style={styles.errorText}>
              Storage error: {storageError}
            </Text>
          )}

          {/* Toggle Gossip Mode */}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: isButtonDisabled,
              busy: isBusy,
            }}
            style={({ pressed }) => [
              styles.button,
              isButtonDisabled && styles.buttonDisabled,
              pressed && !isButtonDisabled && styles.buttonPressed,
            ]}
            disabled={isButtonDisabled}
            onPress={() => {
              if (gossipMode) {
                stop();
              } else {
                void start();
              }
            }}
          >

            <Text style={styles.buttonText}>
              {isBusy
                ? 'Please wait...'
                : gossipMode
                  ? 'Go invisible'
                  : !identityReady
                    ? 'Identity unavailable'
                    : !storageReady || storageError
                      ? 'Storage unavailable'
                      : 'Find some gossip'}
            </Text>

          </Pressable>

        </View>

        {/* Inbox header */}

        
      <View style={styles.inboxHeader}>

        <Text style={styles.heading}>
          Discover
        </Text>

        <Text style={styles.counter}>
          {gossips.length} / {GOSSIP_LIMITS.DISCOVERY_QUEUE}
        </Text>

      </View>

      <View style={styles.inbox}>

        {discoveryLoading ? (

          <Text style={styles.description}>
            Loading gossips...
          </Text>

        ) : currentGossip ? (

          <View style={styles.discoveryCard}>

            <Text style={styles.messageSender}>
              Overheard nearby · Anonymous
            </Text>

            <Text style={styles.gossipContent}>
              {currentGossip.content}
            </Text>

            
          <View style={styles.decisionRow}>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                disabled: discoveryProcessing,
                busy: discoveryProcessing,
              }}
              style={({ pressed }) => [
                styles.dismissButton,
                discoveryProcessing &&
                  styles.buttonDisabled,
                pressed &&
                  !discoveryProcessing &&
                  styles.buttonPressed,
              ]}
              disabled={discoveryProcessing}
              onPress={() => {
                void dismiss(currentGossip.id);
              }}
            >

              <Text style={styles.dismissText}>
                Pass
              </Text>

            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                disabled: isAcceptDisabled,
                busy: discoveryProcessing,
              }}
              style={({ pressed }) => [
                styles.acceptButton,
                isAcceptDisabled &&
                  styles.buttonDisabled,
                pressed &&
                  !isAcceptDisabled &&
                  styles.buttonPressed,
              ]}
              disabled={isAcceptDisabled}
              onPress={() => {
                void accept(currentGossip.id);
              }}
            >

              <Text style={styles.buttonText}>
                {isInboxFull
                  ? 'Inbox full'
                  : 'Context please!'}
              </Text>

            </Pressable>

          </View>


          </View>

        ) : (

          <View style={styles.empty}>

            <Text style={styles.emptyTitle}>
              You're all caught up.
            </Text>

            <Text style={styles.description}>
              Cross paths with someone new.
            </Text>

          </View>
        )}

        {discoveryError && (

          <Text style={styles.errorText}>
            {discoveryError}
          </Text>

        )}

        <Text style={styles.description}>
          Conversations: {conversations.length} /{' '}
          {GOSSIP_LIMITS.ACTIVE_CONVERSATIONS}
        </Text>

        {__DEV__ && (

          <Pressable
            style={styles.button}
            onPress={async () => {

              try {

                await seedTestGossips();

                await refreshDiscovery();

              } catch (err) {

                console.error(
                  'Failed to seed test gossips:',
                  err
                );
              }
            }}
          >

            <Text style={styles.buttonText}>
              Generate test gossips
            </Text>

          </Pressable>
        )}

      </View>


        </ScrollView>

        {/* Application footer */}

      <View style={styles.footerContainer}>

        {deviceId && (
          <Text style={styles.identityDebug}>
            Local identity: {deviceId.slice(0, 8)}
          </Text>
        )}

        <Text style={styles.footer}>
          Experimental build — v0.5.1-alpha
        </Text>

      </View>

      </SafeAreaView>

    </SafeAreaProvider>
  );
}

// ========================================
// Application styles
// ========================================

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#141419',
  },

  screen: {
    flex: 1,
  },

  screenContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 20,
  },

  logo: {
    color: '#e2d5ff',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -1.5,
  },

  tagline: {
    color: '#a1a1aa',
    fontSize: 14,
    marginTop: 6,
  },

  card: {
    backgroundColor: '#24232d',
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
    flexShrink: 0,
  },

  indicator: {
    height: 14,
    width: 14,
    borderRadius: 7,
    marginBottom: 16,
  },

  status: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },

  description: {
    color: '#a1a1aa',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 22,
  },

  connectionCount: {
    color: '#c4b0f8',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 4,
  },

  errorText: {
    color: '#f87171',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 12,
  },

  button: {
    backgroundColor: '#c4b0f8',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    width: '100%',
  },

  buttonDisabled: {
    opacity: 0.5,
  },

  buttonPressed: {
    opacity: 0.8,
  },

  buttonText: {
    color: '#211831',
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
  },

  inboxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  header: {
    width: '100%',
  },

  heading: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
  },

  counter: {
    color: '#c4b0f8',
    fontWeight: '600',
  },

  inbox: {
    width: '100%',
    gap: 16,
  },

  section: {
    width: '100%',
    gap: 12,
  },

  empty: {
    minHeight: 160,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },

  emptyTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 10,
    textAlign: 'center',
  },

  messageSender: {
    color: '#a1a1aa',
    fontSize: 12,
    marginBottom: 8,
  },

  footer: {
    color: '#71717a',
    fontSize: 12,
    textAlign: 'center',
  },

  identityDebug: {
    color: '#71717a',
    fontSize: 11,
    textAlign: 'center',
  },

  discoveryCard: {
    backgroundColor: '#24232d',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    minHeight: 220,
    justifyContent: 'space-between',
    gap: 20,
  },

  gossipContent: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 30,
  },

  decisionRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },

  dismissButton: {
    flex: 1,
    minHeight: 48,
    backgroundColor: '#392832',
    padding: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  dismissText: {
    color: '#fb7185',
    fontWeight: '700',
    textAlign: 'center',
  },

  acceptButton: {
    flex: 1,
    minHeight: 48,
    backgroundColor: '#c4b0f8',
    padding: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  footerContainer: {
    flexShrink: 0,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#24232d',
    gap: 6,
  },

});
