
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Keyboard,
} from 'react-native';

import {
  PublicationCard,
} from '../components/PublicationCard';

import type {
  Publication,
} from '../types/publication.types';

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
  ContextRequestCard,
} from '../components/ContextRequestCard';

import type {
  IncomingContextRequest,
} from '../types/context.types';

import {
  BlockedPeersPanel,
} from '../components/BlockedPeersPanel';

import {
  LocalDataPanel,
} from '../components/LocalDataPanel';

type MyGossipScreenProps = {

  draft: string;

  publications: Publication[];

  dailyCount: number;

  remainingToday: number;

  loading: boolean;

  processing: boolean;

  error: string | null;

  onDraftChange: (value: string) => void;

  onPublish: () => Promise<void>;

  onWithdraw: (id: string) => Promise<void>;

  contextRequests: IncomingContextRequest[];

  contextRequestsLoading: boolean;

  contextRequestsError: string | null;

  onBlockPeer: (
    peerId: string
  ) => Promise<void>;

  privacyRevision: number;

  canClearLocalContent: boolean;

  onClearLocalContent: () => Promise<void>;

  onRefreshLocalData: () => Promise<void>;
};

export function MyGossipScreen({

  draft,

  publications,

  dailyCount,

  remainingToday,

  loading,

  processing,

  error,

  onDraftChange,

  onPublish,

  onWithdraw,

  contextRequests,

  contextRequestsLoading,

  contextRequestsError,
  onBlockPeer,
  privacyRevision,

  canClearLocalContent,

  onClearLocalContent,

  onRefreshLocalData,

}: MyGossipScreenProps) {

  const remainingCharacters =
    GOSSIP_LIMITS.MAX_CHARACTERS -
    draft.length;

  const dailyLimitReached =
    remainingToday <= 0;

  const publishDisabled =

    loading ||

    processing ||

    dailyLimitReached ||

    !draft.trim() ||

    draft.length >
      GOSSIP_LIMITS.MAX_CHARACTERS;

  const buttonLabel =

    loading
      ? 'Loading...'

      : processing
        ? 'Please wait...'

        : dailyLimitReached
          ? 'Daily limit reached'

          : 'Release the gossip';

  async function handlePublish() {

    if (publishDisabled) return;

    Keyboard.dismiss();

    await onPublish();
  }

  return (

    <View style={styles.container}>

      <Text style={styles.heading}>
        Spill the tea.
      </Text>

      <Text style={styles.description}>
        Give them a reason to ask for context.
      </Text>

      {/* Daily publication counter */}

      <View style={styles.dailyCard}>

        <View style={styles.row}>

          <Text style={styles.description}>
            {"Today's publications"}
          </Text>

          <Text style={styles.counter}>
            {dailyCount}
            {' / '}
            {GOSSIP_LIMITS.DAILY_POSTS}
          </Text>

        </View>

        <View style={styles.dailyProgress}>

          {Array.from({
            length: GOSSIP_LIMITS.DAILY_POSTS,
          }).map((_, index) => (

            <View
              key={index}
              style={[
                styles.dailySegment,
                index < dailyCount &&
                  styles.dailySegmentUsed,
              ]}
            />

          ))}

        </View>

        <Text style={styles.caption}>

          {loading
            ? 'Checking publication availability...'
            : dailyLimitReached
              ? 'You can publish again tomorrow.'
              : `${remainingToday} publication(s) remaining today.`}

        </Text>

      </View>

      {/* Gossip editor */}

      <View style={styles.editor}>

        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={onDraftChange}
          editable={!processing}
          multiline
          maxLength={
            GOSSIP_LIMITS.MAX_CHARACTERS
          }
          placeholder="So, something happened today..."
          placeholderTextColor={COLORS.textMuted}
          textAlignVertical="top"
          accessibilityLabel="Write your gossip"
        />

        <View style={styles.row}>

          <Text style={styles.caption}>
            Posting anonymously
          </Text>

          <Text
            style={[
              styles.counter,
              remainingCharacters <= 20 &&
                styles.counterWarning,
            ]}
          >
            {draft.length}
            {' / '}
            {GOSSIP_LIMITS.MAX_CHARACTERS}
          </Text>

        </View>

      </View>

      <Text style={styles.guidelines}>
        Keep it anonymous. Avoid names,
        private information, and identifying
        details about other people.
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{
          disabled: publishDisabled,
          busy: processing,
        }}
        disabled={publishDisabled}
        onPress={() => {
          void handlePublish();
        }}
        style={({ pressed }) => [

          styles.publishButton,

          publishDisabled &&
            styles.disabled,

          pressed &&
            !publishDisabled &&
            styles.pressed,

        ]}
      >

        <Text style={styles.publishText}>
          {buttonLabel}
        </Text>

      </Pressable>

      {error && (

        <Text style={styles.error}>
          {error}
        </Text>

      )}

      <Text style={styles.caption}>
        Publications expire after 72 hours.
        Enable Gossip Mode to share them
        with nearby participants.
      </Text>

      <View style={styles.divider} />


    {/* Incoming context requests */}

    <View style={styles.row}>

    <Text style={styles.subheading}>
        Context requests
    </Text>

    <Text style={styles.counter}>
        {contextRequests.length}
    </Text>

    </View>

    {contextRequestsError && (

    <Text style={styles.error}>
        {contextRequestsError}
    </Text>

    )}

    {contextRequestsLoading ? (

    <Text style={styles.caption}>
        Loading context requests...
    </Text>

    ) : contextRequests.length === 0 ? (

    <Text style={styles.caption}>
        Nobody has asked for context yet.
    </Text>

    ) : (

    contextRequests.map(request => (

        <ContextRequestCard
        key={request.id}
        request={request}
        onBlockPeer={onBlockPeer}
        />

    ))

    )}

    <View style={styles.divider} />


      {/* Persistent publication history */}

      <View style={styles.row}>

        <Text style={styles.subheading}>
          Your publications
        </Text>

        <Text style={styles.counter}>
          {publications.length}
        </Text>

      </View>

      {loading ? (

        <Text style={styles.description}>
          Loading publications...
        </Text>

      ) : publications.length === 0 ? (

        <View style={styles.empty}>

          <Text style={styles.description}>
            No publications yet.
          </Text>

        </View>

      ) : (

        publications.map(publication => (

          <PublicationCard
            key={publication.id}
            publication={publication}
            processing={processing}
            onWithdraw={onWithdraw}
          />

        ))

      )}

      <View style={styles.divider} />

      <BlockedPeersPanel
        key={privacyRevision}
      />

      <View style={styles.divider} />

      <LocalDataPanel

        canClear={canClearLocalContent}

        onClear={onClearLocalContent}

        onRefresh={onRefreshLocalData}

      />

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    width: '100%',
    gap: SPACING.lg,
  },

  heading: {
    color: COLORS.text,
    fontSize: FONT_SIZE.heading,
    fontWeight: FONT_WEIGHT.bold,
  },

  subheading: {
    color: COLORS.text,
    fontSize: FONT_SIZE.subtitle,
    fontWeight: FONT_WEIGHT.semibold,
  },

  description: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },

  dailyCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    gap: SPACING.md,
  },

  dailyProgress: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },

  dailySegment: {
    flex: 1,
    height: 6,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.surfaceElevated,
  },

  dailySegmentUsed: {
    backgroundColor: COLORS.primary,
  },

  editor: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.md,
  },

  input: {
    minHeight: 160,
    color: COLORS.text,
    fontSize: FONT_SIZE.message,
    lineHeight: 26,
    padding: 0,
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },

  counter: {
    color: COLORS.primary,
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.semibold,
  },

  counterWarning: {
    color: COLORS.warning,
  },

  caption: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.caption,
    lineHeight: 18,
  },

  guidelines: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
    lineHeight: 20,
  },

  publishButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    minHeight: 48,
    justifyContent: 'center',
  },

  publishText: {
    color: COLORS.primaryText,
    fontSize: FONT_SIZE.button,
    fontWeight: FONT_WEIGHT.bold,
    textAlign: 'center',
  },

  disabled: {
    opacity: 0.4,
  },

  pressed: {
    opacity: 0.8,
  },

  error: {
    color: COLORS.error,
    fontSize: FONT_SIZE.small,
    textAlign: 'center',
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },

  empty: {
    minHeight: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },

});
