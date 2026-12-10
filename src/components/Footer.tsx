
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import { COLORS } from '../theme/colors';

import { SPACING } from '../theme/spacing';

import { FONT_SIZE } from '../theme/typography';

type FooterProps = {

  deviceId: string | null;

  version: string;
};

export function Footer({
  deviceId,
  version,
}: FooterProps) {

  return (

    <View style={styles.container}>

      {__DEV__ && deviceId && (

        <Text style={styles.identity}>
          Local identity: {deviceId.slice(0, 8)}
        </Text>

      )}

      <Text style={styles.version}>
        Experimental build — {version}
      </Text>

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    flexShrink: 0,
    paddingHorizontal: SPACING.xxl,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.surface,
    gap: SPACING.xs,
  },

  identity: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.caption,
    textAlign: 'center',
  },

  version: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.small,
    textAlign: 'center',
  },

});
