import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import Symbol from './Symbol';
import { colors, fonts } from '../theme';
import { Text, directional } from '../i18n';

export type NavKey =
  | 'radar'
  | 'bidding'
  | 'ride'
  | 'earnings'
  | 'notifications'
  | 'profile'
  | 'trips'
  | 'ratings';

type Item = {
  key: NavKey;
  label: string;
  icon: string;
  href: Href;
};

/**
 * Exact 4-tab light navigation bar from driver_app.html:
 * الرادار والطلبات • المزايدة • الرحلة (#FF461E) • الأرباح
 */
const ITEMS: Item[] = [
  { key: 'radar', label: 'الرادار والطلبات', icon: 'radar', href: '/' },
  { key: 'bidding', label: 'المزايدة', icon: 'gavel', href: '/bidding' },
  { key: 'ride', label: 'الرحلة', icon: 'navigation', href: '/ride' },
  { key: 'earnings', label: 'الأرباح', icon: 'account_balance_wallet', href: '/earnings' },
];

export default function BottomNav({ active }: { active: NavKey }) {
  const router = useRouter();

  return (
    <View style={styles.bar}>
      <View style={styles.row}>
        {ITEMS.map((item) => {
          const isActive = item.key === active;
          return (
            <Pressable
              key={item.key}
              onPress={() => router.replace(item.href)}
              hitSlop={4}
              style={styles.tab}>
              <Symbol
                name={item.icon}
                size={isActive && item.key === 'ride' ? 23 : 22}
                color={isActive ? colors.tabActive : colors.slate500}
              />
              <Text
                style={[
                  styles.label,
                  isActive && styles.labelActive,
                  isActive && item.key === 'ride' && styles.labelRide,
                ]}
                numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = directional({
  bar: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -4 },
    elevation: 10,
  },
  row: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  tab: {
    minWidth: 66,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 11, lineHeight: 16,
    color: colors.slate500,
    textAlign: 'center',
  },
  labelActive: {
    color: colors.dark,
    fontFamily: fonts.bold,
  },
  labelRide: {
    color: colors.tabActive,
  },
});
