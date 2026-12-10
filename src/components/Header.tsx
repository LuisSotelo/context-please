
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import { COLORS } from '../theme/colors';

import { SPACING } from '../theme/spacing';

import {
  FONT_SIZE,
  FONT_WEIGHT,
} from '../theme/typography';

export function Header() {

  return (

    <View style={styles.container}>

      <Text style={styles.logo}>
        context please.
      </Text>

      <Text style={styles.tagline}>
        No names. No profiles. Just context.
      </Text>

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    width: '100%',
    gap: SPACING.xs,
  },

  logo: {
    color: COLORS.logo,
    fontSize: FONT_SIZE.logo,
    fontWeight: FONT_WEIGHT.extraBold,
    letterSpacing: -1.5,
  },

  tagline: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.body,
  },

});
