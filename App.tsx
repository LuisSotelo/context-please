
import {
  StyleSheet,
  ScrollView,
  StatusBar,
} from 'react-native';

import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';

// Hooks
import { useNearby } from './src/hooks/useNearby';
import { useIdentity } from './src/hooks/useIdentity';
import { useDiscovery } from './src/hooks/useDiscovery';

// Components
import { Header } from './src/components/Header';
import { Footer } from './src/components/Footer';

import {
  GossipModeCard,
} from './src/components/GossipModeCard';

// Screens
import {
  DiscoverScreen,
} from './src/screens/DiscoverScreen';

// Theme
import { COLORS } from './src/theme/colors';

import { SPACING } from './src/theme/spacing';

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

  const {
    gossips,
    conversations,
    loading: discoveryLoading,
    processing: discoveryProcessing,
    error: discoveryError,
    refresh: refreshDiscovery,
    accept,
    dismiss,
  } = useDiscovery();

  // ========================================
  // Application readiness
  // ========================================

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
  // Gossip Mode visual state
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
      ? COLORS.error
      : isBusy
        ? COLORS.warning
        : gossipMode
          ? COLORS.success
          : COLORS.inactive;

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

  const gossipButtonLabel =
    isBusy
      ? 'Please wait...'
      : gossipMode
        ? 'Go invisible'
        : !identityReady
          ? 'Identity unavailable'
          : !storageReady || storageError
            ? 'Storage unavailable'
            : 'Find some gossip';

  function handleToggleGossipMode() {

    if (isButtonDisabled) return;

    if (gossipMode) {
      stop();
    } else {
      void start();
    }
  }

  // ========================================
  // Application layout
  // ========================================

  return (

    <SafeAreaProvider>

      <SafeAreaView style={styles.container}>

        <StatusBar barStyle="light-content" />

        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.screenContent}
          showsVerticalScrollIndicator={false}
        >

          <Header />

          <GossipModeCard
            statusLabel={statusLabel}
            statusDescription={statusDescription}
            indicatorColor={indicatorColor}
            gossipMode={gossipMode}
            connectedCount={connectedPeers.length}
            busy={isBusy}
            disabled={isButtonDisabled}
            buttonLabel={gossipButtonLabel}
            identityError={identityError}
            storageError={storageError}
            transportError={error}
            onToggle={handleToggleGossipMode}
          />

          <DiscoverScreen
            gossips={gossips}
            conversations={conversations}
            loading={discoveryLoading}
            processing={discoveryProcessing}
            error={discoveryError}
            onAccept={accept}
            onDismiss={dismiss}
            onRefresh={refreshDiscovery}
          />

        </ScrollView>

        <Footer
          deviceId={deviceId}
          version="v0.6.0-alpha"
        />

      </SafeAreaView>

    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  screen: {
    flex: 1,
  },

  screenContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.xxl,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xxl,
    gap: SPACING.xl,
  },

});
