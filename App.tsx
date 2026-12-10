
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
    receivedMessages,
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

  // ========================================
  // Determine the current visual status
  // ========================================

  const statusLabel =
  identityLoading
    ? 'Initializing identity...'
    : identityError
      ? 'Identity unavailable'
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
  identityError || status === 'error'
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
                    : 'Find some gossip'}
            </Text>

          </Pressable>

        </View>

        {/* Inbox header */}

        <View style={styles.inboxHeader}>

          <Text style={styles.heading}>
            Your gossip
          </Text>

          <Text style={styles.counter}>
            {receivedMessages.length} / 10
          </Text>

        </View>

        {/* Gossip inbox */}

        <View style={styles.inbox}>

          {receivedMessages.length === 0 ? (

            // Empty inbox

            <View style={styles.empty}>

              <Text style={styles.emptyTitle}>
                Nothing suspicious... yet.
              </Text>

              <Text style={styles.description}>
                Cross paths with someone to discover a story.
              </Text>

            </View>

          ) : (

            // Received messages

            <ScrollView
              style={styles.messageList}
              contentContainerStyle={
                styles.messageListContent
              }
              showsVerticalScrollIndicator={false}
            >
          
            {receivedMessages.map(message => (

              <View
                key={message.id}
                style={styles.messageCard}
              >

                <Text style={styles.messageSender}>
                  Anonymous · Test message
                </Text>

                <Text style={styles.messageText}>
                  {message.content}
                </Text>

                <Text style={styles.messageDate}>
                  {new Date(
                    message.receivedAt
                  ).toLocaleString()}
                </Text>

              </View>

            ))}


            </ScrollView>

          )}

        </View>

        {/* Application footer */}

        {deviceId && (
          <Text style={styles.identityDebug}>
            Local identity: {deviceId.slice(0, 8)}
          </Text>
        )}
        <Text style={styles.footer}>
          Experimental build — v0.5.0-alpha
        </Text>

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
    padding: 24,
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
    marginBottom: 32,
  },

  card: {
    backgroundColor: '#24232d',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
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
    marginTop: 32,
    alignItems: 'center',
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
    flex: 1,
    marginTop: 16,
  },

  empty: {
    flex: 1,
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

  messageList: {
    flex: 1,
    width: '100%',
  },

  messageListContent: {
    paddingBottom: 16,
  },

  messageCard: {
    backgroundColor: '#24232d',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },

  messageSender: {
    color: '#a1a1aa',
    fontSize: 12,
    marginBottom: 8,
  },

  messageText: {
    color: '#ffffff',
    fontSize: 16,
    lineHeight: 24,
  },

  footer: {
    color: '#71717a',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 12,
  },

  identityDebug: {
    color: '#71717a',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
  },

  messageDate: {
    color: '#71717a',
    fontSize: 11,
    marginTop: 10,
  },

});
