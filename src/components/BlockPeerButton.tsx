
import {
  useState,
} from 'react';

import {
  Alert,
  Pressable,
  Text,
  StyleSheet,
} from 'react-native';

import {
  COLORS,
} from '../theme/colors';

import {
  SPACING,
} from '../theme/spacing';

import {
  FONT_SIZE,
  FONT_WEIGHT,
} from '../theme/typography';

type BlockPeerButtonProps = {

  peerId: string | null | undefined;

  onBlock: (
    peerId: string
  ) => Promise<void>;

  disabled?: boolean;
};

export function BlockPeerButton({

  peerId,

  onBlock,

  disabled = false,

}: BlockPeerButtonProps) {

  const [processing, setProcessing] =
    useState(false);

  if (!peerId) return null;

  const targetPeerId = peerId;

  async function handleBlock() {

    if (processing || disabled) return;

    setProcessing(true);

    try {

      await onBlock(targetPeerId);

    } catch {

      Alert.alert(

        'Unable to block participant',

        'Please try again.'
      );

    } finally {

      setProcessing(false);
    }
  }

  function confirmBlock() {

    Alert.alert(

      'Block participant?',

      'You will no longer exchange gossips, ' +
      'context requests or messages with this ' +
      'participant. Existing conversations ' +
      'will be closed.',

      [

        {
          text: 'Cancel',
          style: 'cancel',
        },

        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            void handleBlock();
          },
        },

      ]
    );
  }

  return (

    <Pressable

      accessibilityRole="button"

      accessibilityLabel="Block participant"

      disabled={disabled || processing}

      onPress={confirmBlock}

      style={[

        styles.button,

        (disabled || processing) &&
          styles.disabled,

      ]}

    >

      <Text style={styles.label}>

        {processing

          ? 'Blocking...'

          : 'Block participant'}

      </Text>

    </Pressable>
  );
}

const styles = StyleSheet.create({

  button: {

    alignItems: 'center',

    justifyContent: 'center',

    minHeight: 44,

    padding: SPACING.md,

    borderTopWidth: 1,

    borderTopColor: COLORS.border,
  },

  label: {

    color: COLORS.error,

    fontSize: FONT_SIZE.small,

    fontWeight: FONT_WEIGHT.medium,
  },

  disabled: {

    opacity: 0.4,
  },

});
