import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import Symbol from './Symbol';
import { colors, fonts } from '../theme';
import { egp } from '../utils/format';
import { Text, directional } from '../i18n';

type Props = {
  /** Balance shown in the header pill (falls back to the driver's balance). */
  balance?: number | null;
  /** Amount earned on the active trip, preferred over balance if provided. */
  tripAmount?: number | null;
  profileImage?: string | null;
  onProfile?: () => void;
};

const LOGO = require('../../assets/images/design-logo.jpg');
const DEFAULT_AVATAR = require('../../assets/images/design-avatar.jpg');

/** Light header from driver_app.html: Tranzet Active Ride badge + balance + avatar. */
export default function AppHeader({ balance, tripAmount, profileImage, onProfile }: Props) {
  const router = useRouter();
  const amount = tripAmount ?? balance ?? 0;

  return (
    <View style={styles.header}>
      <View style={styles.brandRow}>
        <Image source={LOGO} style={styles.logo} />
        <View style={styles.brandText}>
          <Text style={styles.brandTitle}>Tranzet Active Ride</Text>
          <View style={styles.liveRow}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>ترانزيت ملاحة ميدانية</Text>
          </View>
        </View>
      </View>

      <View style={styles.actions}>
        <View style={styles.balancePill}>
          <Symbol name="payments" size={18} color={colors.greenDark} />
          <Text style={styles.balanceText}>{egp(amount)}</Text>
        </View>
        <Pressable
          onPress={() => (onProfile ? onProfile() : router.push('/profile'))}
          style={styles.avatarWrap}>
          <Image source={profileImage ? { uri: profileImage } : DEFAULT_AVATAR} style={styles.avatar} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = directional({
  header: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226,232,240,0.8)',
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.slate100,
    backgroundColor: colors.white,
  },
  brandText: {
    flex: 1,
  },
  brandTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 11, lineHeight: 16,
    color: colors.slate500,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  liveText: {
    fontFamily: fonts.bold,
    fontSize: 12, lineHeight: 17,
    color: colors.green700,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.slate100,
    borderWidth: 1,
    borderColor: colors.border,
  },
  balanceText: {
    fontFamily: fonts.bold,
    fontSize: 12, lineHeight: 17,
    color: colors.slate900,
  },
  avatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(34,197,94,0.2)',
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
});
