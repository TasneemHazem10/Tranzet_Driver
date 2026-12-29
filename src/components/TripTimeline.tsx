import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ShipmentStatusRow } from '../api/endpoints';
import { colors, fonts } from '../theme';
import { formatDateTime } from '../utils/format';
import { Text, directional } from '../i18n';

type Props = {
  statuses: ShipmentStatusRow[];
};

/** Flat status rail, matching the customer app's tracking timeline. */
export default function TripTimeline({ statuses }: Props) {
  if (statuses.length === 0) {
    return (
      <View style={styles.empty}>
        <Ionicons name="hourglass-outline" size={44} color={colors.border} />
        <Text style={styles.emptyText}>لا توجد تحديثات بعد</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {statuses.map((row, index) => {
        const isCurrent = index === statuses.length - 1;

        return (
          <View key={row.id ?? index} style={styles.row}>
            <View style={styles.rail}>
              <View style={[styles.dot, isCurrent && styles.dotCurrent]}>
                <Ionicons name="checkmark" size={12} color={colors.white} />
              </View>
              {!isCurrent && <View style={styles.line} />}
            </View>

            <View style={styles.body}>
              <Text style={styles.label}>{row.note ?? row.status}</Text>
              <Text style={[styles.time, isCurrent && styles.timeCurrent]}>
                {formatDateTime(row.occurred_at)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = directional({
  wrap: {
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row-reverse',
    gap: 12,
    minHeight: 44,
  },
  rail: {
    alignItems: 'center',
    width: 22,
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.green,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  dotCurrent: {
    borderColor: colors.orange,
    borderWidth: 3,
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: colors.green,
    marginVertical: 2,
  },
  body: {
    flex: 1,
    paddingTop: 1,
    paddingBottom: 14,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 13.5,
    color: colors.dark,
    textAlign: 'right',
    lineHeight: 20,
  },
  time: {
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: colors.textLight,
    textAlign: 'right',
    marginTop: 1,
  },
  timeCurrent: {
    color: colors.orange,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textLight,
    marginTop: 10,
  },
});
