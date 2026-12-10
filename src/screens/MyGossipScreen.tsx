
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native';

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

type MyGossipScreenProps = {
  draft: string;
  onDraftChange: (value: string) => void;
};

export function MyGossipScreen({
  draft,
  onDraftChange,
}: MyGossipScreenProps) {

  const remaining =
    GOSSIP_LIMITS.MAX_CHARACTERS -
    draft.length;

  return (

    <View style={styles.container}>

      <Text style={styles.heading}>
        Spill the tea.
      </Text>

      <Text style={styles.description}>
        Give them a reason to ask for context.
      </Text>

      <View style={styles.editor}>

        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={onDraftChange}
          multiline
          maxLength={
            GOSSIP_LIMITS.MAX_CHARACTERS
          }
          placeholder="So, something happened today..."
          placeholderTextColor={COLORS.textMuted}
          textAlignVertical="top"
          accessibilityLabel="Write your gossip"
        />

        <View style={styles.editorFooter}>

          <Text style={styles.anonymous}>
            Posting anonymously
          </Text>

          <Text
            style={[
              styles.counter,
              remaining <= 20 &&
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
        Keep it anonymous. Avoid sharing names,
        private information, or identifying
        details about other people.
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: true }}
        disabled
        style={styles.publishButton}
      >

        <Text style={styles.publishText}>
          Release the gossip
        </Text>

      </Pressable>

      <Text style={styles.notice}>
        Gossip publishing will be enabled in
        the next development phase.
      </Text>

      <View style={styles.divider} />

      <Text style={styles.subheading}>
        Your publications
      </Text>

      <View style={styles.empty}>

        <Text style={styles.description}>
          No publications yet.
        </Text>

      </View>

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

  editor: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.md,
  },

  input: {
    color: COLORS.text,
    fontSize: FONT_SIZE.message,
    lineHeight: 26,
    minHeight: 160,
    padding: 0,
  },

  editorFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },

  anonymous: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.caption,
  },

  counter: {
    color: COLORS.primary,
    fontSize: FONT_SIZE.small,
  },

  counterWarning: {
    color: COLORS.warning,
  },

  guidelines: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
    lineHeight: 20,
  },

  publishButton: {
    backgroundColor: COLORS.primary,
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    opacity: 0.4,
    minHeight: 48,
    justifyContent: 'center',
  },

  publishText: {
    color: COLORS.primaryText,
    fontWeight: FONT_WEIGHT.bold,
    fontSize: FONT_SIZE.button,
    textAlign: 'center',
  },

  notice: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.caption,
    textAlign: 'center',
    lineHeight: 18,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.sm,
  },

  empty: {
    minHeight: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },

});
