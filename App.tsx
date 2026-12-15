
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

import {
  useState,
  useCallback,
} from 'react';

import type {
  AppTab,
} from './src/types/navigation.types';

import {
  BottomNavigation,
} from './src/components/BottomNavigation';

import {
  InboxScreen,
} from './src/screens/InboxScreen';

import {
  MyGossipScreen,
} from './src/screens/MyGossipScreen';

import {
  usePublications,
} from './src/hooks/usePublications';

import {
  useContextRequests,
} from './src/hooks/useContextRequests';

import {
  blockPeer,
} from './src/repositories/privacy.repository';

import {
  getRoutingIdentity,
} from './src/services/identity/routingIdentity';

import {
  useMaintenance,
} from './src/hooks/useMaintenance';

import {
  clearLocalContent,
} from './src/repositories/retention.repository';

export default function App() {
  const [activeTab, setActiveTab] =
    useState<AppTab>('discover');

  const [gossipDraft, setGossipDraft] =
    useState('');

  const [privacyRevision, setPrivacyRevision] =
    useState(0);

  const {
    deviceId,
    loading: identityLoading,
    error: identityError,
    isReady: identityReady,
  } = useIdentity();

  const {

    gossips,
    conversations,

    loading: discoveryLoading,
    processing: discoveryProcessing,
    error: discoveryError,

    refresh: refreshDiscovery,

    accept,
    dismiss,
    unfollow,

  } = useDiscovery();

  const {
    publications,
    dailyCount,
    remainingToday,
    loading: publicationsLoading,
    processing: publicationsProcessing,
    error: publicationsError,
    refresh: refreshPublications,
    publish,
    withdraw,
  } = usePublications();

  const {

    requests: contextRequests,

    loading: contextRequestsLoading,

    error: contextRequestsError,

    refresh: refreshContextRequests,

  } = useContextRequests();

  const {
    status,
    peers,
    connectedPeers,
    storageReady,
    storageError,
    error,
    start,
    stop,
    syncPublications,
    isActive: gossipMode,
  } = useNearby({

    onDiscoveryChanged: () => {

      void refreshDiscovery();
    },

    onPublicationsChanged: () => {

      void refreshPublications();
    },

    onContextRequestsChanged: () => {

      void refreshContextRequests();
    },

  });

  const refreshLocalData = useCallback(
  async (): Promise<void> => {

    await Promise.all([

      refreshDiscovery(),

      refreshPublications(),

      refreshContextRequests(),

    ]);

  },
  [
    refreshDiscovery,
    refreshPublications,
    refreshContextRequests,
  ]
);

useMaintenance({

  enabled:
    storageReady && !storageError,

  onCleanup: refreshLocalData,

});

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

  async function handleAcceptGossip(
    gossipId: string
  ) {

    await accept(gossipId);

    // Attempt delivery if the author is nearby.
    void syncPublications();
  }

  function renderActiveScreen() {

    switch (activeTab) {

      case 'discover':

        return (

          <DiscoverScreen
            gossips={gossips}
            conversations={conversations}
            loading={discoveryLoading}
            processing={discoveryProcessing}
            error={discoveryError}
            onAccept={handleAcceptGossip}
            onDismiss={dismiss}
            onRefresh={refreshDiscovery}
            onBlockPeer={handleBlockPeer}
          />

        );

      case 'inbox':

        return (

          <InboxScreen

            conversations={conversations}

            loading={discoveryLoading}
            processing={discoveryProcessing}

            error={discoveryError}

            onClose={unfollow}
            onBlockPeer={handleBlockPeer}

          />

        );

      case 'my-gossip':

        return (

          <MyGossipScreen
            draft={gossipDraft}
            publications={publications}
            dailyCount={dailyCount}
            remainingToday={remainingToday}
            loading={publicationsLoading}
            processing={publicationsProcessing}
            error={publicationsError}
            contextRequests={contextRequests}
            contextRequestsLoading={contextRequestsLoading}
            contextRequestsError={contextRequestsError}
            onDraftChange={setGossipDraft}
            onPublish={handlePublishGossip}
            onWithdraw={withdraw}
            onBlockPeer={handleBlockPeer}
            privacyRevision={privacyRevision}
            canClearLocalContent={
              storageReady &&
              !storageError &&
              status === 'idle'
            }

            onClearLocalContent={handleClearLocalContent}

            onRefreshLocalData={refreshLocalData}
          />

        );

      default:

        return null;
    }
  }

  async function handlePublishGossip() {

  const submittedDraft = gossipDraft;

  const success =
    await publish(submittedDraft);

  if (!success) return;

  setGossipDraft(current =>
    current === submittedDraft
      ? ''
      : current
  );

  // Attempt immediate delivery to connected peers.
  void syncPublications();
}


  async function handleBlockPeer(
    peerId: string
  ): Promise<void> {

    const localPeerId =
      await getRoutingIdentity();

    if (peerId === localPeerId) {

      throw new Error(
        'Cannot block local identity.'
      );
    }

    const result =
      await blockPeer(peerId);

    if (result === 'invalid') {

      throw new Error(
        'Invalid participant identity.'
      );
    }

    setPrivacyRevision(
      previous => previous + 1
    );

    await Promise.all([

      refreshDiscovery(),

      refreshContextRequests(),

    ]);

    // Prompt the transport to invalidate
    // any matching secure session.
    void syncPublications();
  }

  async function handleClearLocalContent():
    Promise<void> {

    if (
      !storageReady ||
      storageError ||
      status !== 'idle' ||
      gossipMode
    ) {
      throw new Error(
        'Disable Gossip Mode before clearing local content.'
      );
    }

    await clearLocalContent();

    setGossipDraft('');

    await refreshLocalData();
  }


  // ========================================
  // Application layout
  // ========================================

  
  return (

    <SafeAreaProvider>

      <SafeAreaView style={styles.container}>

        <StatusBar barStyle="light-content" />

        <ScrollView
          key={activeTab}
          style={styles.screen}
          contentContainerStyle={
            styles.screenContent
          }
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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

          {renderActiveScreen()}

        </ScrollView>

        <BottomNavigation
          activeTab={activeTab}
          discoveryCount={gossips.length}
          conversationCount={conversations.length}
          onTabChange={setActiveTab}
        />

        <Footer
          deviceId={deviceId}
          version="v0.9.2-alpha"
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
