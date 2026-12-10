
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

import type {
  AppTab,
  NavigationItem,
} from '../types/navigation.types';

import { COLORS } from '../theme/colors';
import { SPACING, RADIUS } from '../theme/spacing';
import {
  FONT_SIZE,
  FONT_WEIGHT,
} from '../theme/typography';

type BottomNavigationProps = {
  activeTab: AppTab;
  discoveryCount: number;
  conversationCount: number;
  onTabChange: (tab: AppTab) => void;
};

const TABS: NavigationItem[] = [
  {
    id: 'discover',
    label: 'Discover',
    icon: '▱',
  },
  {
    id: 'inbox',
    label: 'Inbox',
    icon: '☏',
  },
  {
    id: 'my-gossip',
    label: 'My Gossip',
    icon: '+',
  },
];

export function BottomNavigation({
  activeTab,
  discoveryCount,
  conversationCount,
  onTabChange,
}: BottomNavigationProps) {

  function getCount(tab: AppTab): number {

    if (tab === 'discover') {
      return discoveryCount;
    }

    if (tab === 'inbox') {
      return conversationCount;
    }

    return 0;
  }

  return (

    <View style={styles.container}>

      {TABS.map(tab => {

        const selected =
          activeTab === tab.id;

        const count = getCount(tab.id);

        return (

          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityLabel={
              `${tab.label}${
                count > 0 ? `, ${count} items` : ''
              }`
            }
            accessibilityState={{ selected }}
            onPress={() => onTabChange(tab.id)}
            style={({ pressed }) => [

              styles.tab,

              selected && styles.activeTab,

              pressed && styles.pressed,

            ]}
          >

            <View style={styles.iconContainer}>

              <Text
                style={[
                  styles.icon,
                  selected && styles.activeText,
                ]}
              >
                {tab.icon}
              </Text>

              {count > 0 && (

                <View style={styles.badge}>

                  <Text style={styles.badgeText}>
                    {count}
                  </Text>

                </View>

              )}

            </View>

            <Text
              style={[
                styles.label,
                selected && styles.activeText,
              ]}
            >
              {tab.label}
            </Text>

          </Pressable>

        );
      })}

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    flexDirection: 'row',
    flexShrink: 0,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },

  tab: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    gap: SPACING.xs,
  },

  activeTab: {
    backgroundColor: COLORS.surfaceElevated,
  },

  iconContainer: {
    position: 'relative',
    minWidth: 28,
    alignItems: 'center',
  },

  icon: {
    color: COLORS.textMuted,
    fontSize: 26,
    fontWeight: FONT_WEIGHT.semibold,
  },

  label: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.medium,
    textAlign: 'center',
  },

  activeText: {
    color: COLORS.primary,
  },

  badge: {
    position: 'absolute',
    top: -4,
    right: -14,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  badgeText: {
    color: COLORS.primaryText,
    fontSize: 10,
    fontWeight: FONT_WEIGHT.bold,
  },

  pressed: {
    opacity: 0.7,
  },

});
