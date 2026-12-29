import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '../theme';
import { Text, directional } from '../i18n';

type Props = {
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  busy?: boolean;
  /** Just the switch, for cards that already explain the state. */
  compact?: boolean;
};

/**
 * The driver's "visible to dispatch" switch. Deliberately louder than the
 * customer app's equivalent because flipping it on is the whole job — the
 * knob springs to its new side and the track colour tweens, and the whole
 * control pulses while a request is waiting.
 */
export default function OnlineToggle({ value, onChange, disabled, busy, compact }: Props) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      useNativeDriver: false,
      speed: 16,
      bounciness: 6,
    }).start();
  }, [value, anim]);

  useEffect(() => {
    if (!value) {
      pulse.setValue(1);
      return;
    }

    // Breathing halo while online, so the state reads at a glance even when
    // the driver is looking at the map rather than the header.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 1400, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value, pulse]);

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [-2, -30] });
  // The app is always right-to-left, so the knob starts on the right and travels left.
  const trackColor = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.border, colors.green],
  });

  return (
    <Pressable
      onPress={() => !disabled && !busy && onChange(!value)}
      style={[compact ? null : styles.row, disabled && { opacity: 0.5 }]}>
      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        <Animated.View style={[styles.track, { backgroundColor: trackColor }]}>
          <Animated.View style={[styles.knob, { transform: [{ translateX }] }]}>
            {busy ? (
              <Ionicons name="sync" size={12} color={colors.white} />
            ) : (
              <Ionicons name={value ? 'flash' : 'moon'} size={12} color={colors.white} />
            )}
          </Animated.View>
        </Animated.View>
      </Animated.View>

      {!compact && (
      <View style={styles.textBlock}>
        <Text style={styles.title}>{value ? 'أنت متصل' : 'أنت غير متصل'}</Text>
        <Text style={styles.subtitle}>
          {value ? 'تظهر لك طلبات الشحن الجديدة' : 'فعّل الاتصال لاستلام الطلبات'}
        </Text>
      </View>
      )}
    </Pressable>
  );
}

const styles = directional({
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.divider,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  track: {
    width: 64,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
  },
  knob: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  textBlock: { flex: 1 },
  title: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.dark,
    textAlign: 'right',
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textGray,
    textAlign: 'right',
    marginTop: 1,
  },
});
