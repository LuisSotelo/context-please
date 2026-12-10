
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

import { useState } from 'react';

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

export default function App() {
  const [activeTab, setActiveTab] =
    useState<AppTab>('discover');

  const [gossipDraft, setGossipDraft] =
    useState('');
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

  const {
    publications,
    dailyCount,
    remainingToday,
    loading: publicationsLoading,
    processing: publicationsProcessing,
    error: publicationsError,
    publish,
    withdraw,
  } = usePublications();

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
            onAccept={accept}
            onDismiss={dismiss}
            onRefresh={refreshDiscovery}
          />

        );

      case 'inbox':

        return (

          <InboxScreen
            conversations={conversations}
            loading={discoveryLoading}
            error={discoveryError}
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
            onDraftChange={setGossipDraft}
            onPublish={handlePublishGossip}
            onWithdraw={withdraw}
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

    if (success) {

      setGossipDraft(current =>
        current === submittedDraft
          ? ''
          : current
      );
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
          version="v0.7.0-alpha"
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
