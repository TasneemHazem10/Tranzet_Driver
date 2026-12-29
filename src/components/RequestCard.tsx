import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Shipment } from '../api/endpoints';
import {
  colors,
  fonts,
  radius,
  PACKAGE_LABELS,
  PAYMENT_METHODS,
  STATUS_COLOR,
  STATUS_TEXT,
} from '../theme';
import { distance, money, scheduledAt } from '../utils/format';
import StatusPill from './StatusPill';
import { Text, directional } from '../i18n';

type Props = {
  shipment: Shipment;
  onPress?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  /** Plays the entrance + highlight used for a request that just appeared. */
  isNew?: boolean;
  busy?: boolean;
};

/** One job on the board, or one row in trip history. */
export default function RequestCard({
  shipment,
  onPress,
  onAccept,
  onDecline,
  isNew,
  busy,
}: Props) {
  const enter = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(enter, {
      toValue: 1,
      useNativeDriver: true,
      speed: 14,
      bounciness: 8,
    }).start();
  }, [enter]);

  useEffect(() => {
    if (!isNew) {
      glow.setValue(0);
      return;
    }

    // A freshly arrived request breathes its border for a few seconds so the
    // driver's eye is drawn to it while scanning the board.
    Animated.timing(glow, { toValue: 1, duration: 350, useNativeDriver: false }).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 0.25, duration: 900, useNativeDriver: false }),
        Animated.timing(glow, { toValue: 1, duration: 900, useNativeDriver: false }),
      ]),
    );
    loop.start();

    const stop = setTimeout(() => loop.stop(), 12000);
    return () => {
      loop.stop();
      clearTimeout(stop);
    };
  }, [isNew, glow]);

  const borderColor = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.divider, colors.green],
  });

  const km = distance(shipment.distance_km);
  const when = scheduledAt(shipment.scheduled_at);

  return (
    <Animated.View
      style={[
        styles.card,
        { borderColor, opacity: enter },
        {
          transform: [
            {
              translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }),
            },
            {
              scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }),
            },
          ],
        },
      ]}>
      <Pressable onPress={onPress} disabled={!onPress}>
        <View style={styles.headerRow}>
          <View style={styles.codeBlock}>
            <Text style={styles.code}>#{shipment.tracking_code}</Text>
            {isNew && (
              <View style={styles.newBadge}>
                <Text style={styles.newText}>جديد</Text>
              </View>
            )}
          </View>
          <StatusPill
            label={STATUS_TEXT[shipment.status] ?? shipment.status}
            color={STATUS_COLOR[shipment.status] ?? colors.dark}
            small
          />
        </View>

        <View style={styles.route}>
          <View style={styles.routeMarkers}>
            <View style={[styles.marker, { backgroundColor: colors.orange }]} />
            <View style={styles.dashed} />
            <View style={[styles.marker, { backgroundColor: colors.dark }]} />
          </View>

          <View style={styles.routeText}>
            <Text style={styles.address} numberOfLines={1}>
              {shipment.pickup_address || 'نقطة الشحن'}
            </Text>
            <Text style={styles.addressMuted} numberOfLines={1}>
              {shipment.dropoff_address || 'نقطة التسليم'}
            </Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaChip}>
            <Ionicons name="cube-outline" size={14} color={colors.textGray} />
            <Text style={styles.metaText}>{PACKAGE_LABELS[shipment.package_type] ?? '—'}</Text>
          </View>

          <View style={styles.metaChip}>
            <Ionicons name="cash-outline" size={14} color={colors.textGray} />
            <Text style={styles.metaText}>{PAYMENT_METHODS[shipment.payment_method] ?? '—'}</Text>
          </View>

          {km && (
            <View style={styles.metaChip}>
              <Ionicons name="navigate-outline" size={14} color={colors.greenDark} />
              <Text style={[styles.metaText, { color: colors.greenDark }]}>{km}</Text>
            </View>
          )}

          {when && (
            <View style={styles.metaChip}>
              <Ionicons name="time-outline" size={14} color={colors.textGray} />
              <Text style={styles.metaText} numberOfLines={1}>
                {when}
              </Text>
            </View>
          )}
        </View>

        {!!shipment.notes && (
          <View style={styles.notes}>
            <Ionicons name="chatbox-ellipses-outline" size={14} color={colors.textGray} />
            <Text style={styles.notesText} numberOfLines={2}>
              {shipment.notes}
            </Text>
          </View>
        )}

        <View style={styles.footer}>
          <View>
            <Text style={styles.earningsLabel}>أرباحك من الرحلة</Text>
            <Text style={styles.earnings}>{money(shipment.earnings)}</Text>
          </View>

          {onAccept && onDecline ? (
            <View style={styles.actions}>
              <Pressable
                onPress={onDecline}
                disabled={busy}
                style={[styles.declineBtn, busy && { opacity: 0.5 }]}>
                <Text style={styles.declineText}>رفض</Text>
              </Pressable>
              <Pressable
                onPress={onAccept}
                disabled={busy}
                style={[styles.acceptBtn, busy && { opacity: 0.5 }]}>
                <Text style={styles.acceptText}>قبول</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={onPress} disabled={!onPress} style={styles.detailsBtn}>
              <Text style={styles.detailsText}>التفاصيل</Text>
              <Ionicons name="chevron-back" size={16} color={colors.white} />
            </Pressable>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = directional({
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 14,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  codeBlock: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  code: {
    fontFamily: fonts.extraBold,
    fontSize: 15,
    color: colors.dark,
  },
  newBadge: {
    backgroundColor: colors.greenDark,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  newText: {
    fontFamily: fonts.bold,
    fontSize: 10,
    color: colors.white,
  },
  route: {
    flexDirection: 'row-reverse',
    gap: 10,
  },
  routeMarkers: {
    alignItems: 'center',
    paddingTop: 5,
  },
  marker: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.white,
  },
  dashed: {
    width: 2,
    flex: 1,
    minHeight: 18,
    backgroundColor: colors.border,
    marginVertical: 2,
    borderRadius: 1,
  },
  routeText: {
    flex: 1,
    gap: 12,
  },
  address: {
    fontFamily: fonts.semiBold,
    fontSize: 13.5,
    color: colors.dark,
    textAlign: 'right',
    lineHeight: 20,
  },
  addressMuted: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textGray,
    textAlign: 'right',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  metaChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  metaText: {
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: colors.textGray,
  },
  notes: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    padding: 10,
    marginTop: 10,
  },
  notesText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textGray,
    textAlign: 'right',
    lineHeight: 19,
  },
  footer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  earningsLabel: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.textGray,
  },
  earnings: {
    fontFamily: fonts.extraBold,
    fontSize: 19,
    color: colors.green,
  },
  actions: {
    flexDirection: 'row-reverse',
    gap: 8,
  },
  declineBtn: {
    paddingHorizontal: 20,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.textGray,
  },
  acceptBtn: {
    paddingHorizontal: 26,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.green,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  acceptText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.white,
  },
  detailsBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.brand,
    paddingHorizontal: 18,
    height: 42,
    borderRadius: radius.md,
  },
  detailsText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.white,
  },
});
