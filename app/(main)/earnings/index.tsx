import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AppHeader from '../../../src/components/AppHeader';
import BottomNav from '../../../src/components/BottomNav';
import {
  earningsApi,
  type DriverWalletTransaction,
  type EarningsSummary,
} from '../../../src/api/endpoints';
import { ApiError } from '../../../src/api/client';
import { useAuth } from '../../../src/store/auth';
import { colors, EARNING_TYPE_LABELS, fonts, radius } from '../../../src/theme';
import { formatDateTime, money } from '../../../src/utils/format';
import { Text, directional } from '../../../src/i18n';

/** Earnings tab — light emerald surfaces matching driver_app.html. */
export default function Earnings() {
  const { token, driver } = useAuth();

  const [summary, setSummary] = useState<EarningsSummary | null>(null);
  const [transactions, setTransactions] = useState<DriverWalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!token) return;
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);

      try {
        const [s, t] = await Promise.all([
          earningsApi.summary(token),
          earningsApi.transactions(token),
        ]);
        setSummary(s);
        setTransactions(t.transactions);
        setError(null);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'تعذر تحميل الأرباح.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <AppHeader
          balance={summary?.balance ?? driver?.balance ?? 245}
          profileImage={driver?.photo_url}
        />
      </SafeAreaView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.greenDark} size="large" />
        </View>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load('refresh')}
              tintColor={colors.greenDark}
            />
          }
          ListHeaderComponent={
            <View>
              <Text style={styles.pageTitle}>الأرباح</Text>

              <View style={styles.balanceCard}>
                <View style={styles.balanceHead}>
                  <View style={styles.balanceIcon}>
                    <MaterialIcons name="payments" size={24} color={colors.greenDark} />
                  </View>
                  <Text style={styles.balanceLabel}>الرصيد الحالي</Text>
                </View>
                <Text style={styles.balanceValue}>{money(summary?.balance ?? 0)}</Text>
                <View style={styles.balanceSplit}>
                  <Period label="اليوم" value={money(summary?.today ?? 0)} />
                  <View style={styles.balanceDivider} />
                  <Period label="هذا الأسبوع" value={money(summary?.week ?? 0)} />
                  <View style={styles.balanceDivider} />
                  <Period label="هذا الشهر" value={money(summary?.month ?? 0)} />
                </View>
              </View>

              <View style={styles.statsGrid}>
                <StatBox
                  icon="task-alt"
                  label="رحلات مكتملة"
                  value={String(summary?.delivered_trips ?? 0)}
                  tone={colors.greenDark}
                />
                <StatBox
                  icon="cancel"
                  label="رحلات ملغاة"
                  value={String(summary?.canceled_trips ?? 0)}
                  tone={colors.rose600}
                />
                <StatBox
                  icon="star"
                  label="متوسط التقييم"
                  value={(summary?.rating_avg ?? 5).toFixed(1)}
                  tone={colors.amber600}
                />
                <StatBox
                  icon="payments"
                  label="نصيبك للرحلة"
                  value={`${Math.round((summary?.share_per_trip ?? 0.7) * 100)}%`}
                  tone={colors.green700}
                />
              </View>

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>سجل المعاملات</Text>
                <Text style={styles.sectionCount}>{transactions.length}</Text>
              </View>

              {error && (
                <View style={styles.errorBox}>
                  <MaterialIcons name="error" size={16} color={colors.rose600} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}
            </View>
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <MaterialIcons name="receipt-long" size={44} color={colors.slate300} />
              <Text style={styles.emptyText}>لا توجد معاملات بعد</Text>
            </View>
          }
          renderItem={({ item }) => <TransactionRow transaction={item} />}
        />
      )}

      <BottomNav active="earnings" />
    </View>
  );
}

function Period({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.period}>
      <Text style={styles.periodValue}>{value}</Text>
      <Text style={styles.periodLabel}>{label}</Text>
    </View>
  );
}

function StatBox({
  icon,
  label,
  value,
  tone,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <View style={styles.statBox}>
      <View style={[styles.statIcon, { backgroundColor: `${tone}1A` }]}>
        <MaterialIcons name={icon} size={19} color={tone} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function TransactionRow({ transaction }: { transaction: DriverWalletTransaction }) {
  const isPayout = transaction.type === 'payout';
  const amount = Number(transaction.amount);
  const tone = isPayout ? colors.rose600 : colors.greenDark;

  return (
    <View style={styles.txRow}>
      <View style={[styles.txIcon, { backgroundColor: `${tone}1A` }]}>
        <MaterialIcons
          name={isPayout ? 'arrow-upward' : 'arrow-downward'}
          size={18}
          color={tone}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.txTitle}>
          {transaction.description ?? EARNING_TYPE_LABELS[transaction.type] ?? transaction.type}
        </Text>
        <Text style={styles.txTime}>{formatDateTime(transaction.created_at)}</Text>
      </View>
      <Text style={[styles.txAmount, { color: tone }]}>
        {isPayout ? '-' : '+'} {money(amount)}
      </Text>
    </View>
  );
}

const styles = directional({
  root: { flex: 1, backgroundColor: colors.background },
  safe: { backgroundColor: 'rgba(255,255,255,0.96)', borderBottomWidth: 1, borderBottomColor: colors.border },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 18 },
  pageTitle: { fontFamily: fonts.extraBold, fontSize: 19, color: colors.slate900, marginBottom: 12, textAlign: 'right' },
  balanceCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.emerald200,
    padding: 18,
    marginBottom: 14,
    shadowColor: colors.greenDark,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  balanceHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  balanceIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.slate600, textAlign: 'right' },
  balanceValue: {
    fontFamily: fonts.black,
    fontSize: 32,
    color: colors.greenDark,
    textAlign: 'right',
    marginTop: 8,
  },
  balanceSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 12,
    marginTop: 14,
  },
  balanceDivider: { width: 1, height: 30, backgroundColor: colors.border },
  period: { flex: 1, alignItems: 'center', gap: 2 },
  periodValue: { fontFamily: fonts.extraBold, fontSize: 13.5, color: colors.slate900 },
  periodLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.slate500 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 18,
  },
  statBox: {
    width: '48%',
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
  },
  statValue: { fontFamily: fonts.extraBold, fontSize: 19, color: colors.slate900, textAlign: 'right' },
  statLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.slate500, textAlign: 'right' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.slate900 },
  sectionCount: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.greenDark,
    backgroundColor: colors.emerald50,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 8,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.slate900, textAlign: 'right' },
  txTime: { fontFamily: fonts.regular, fontSize: 11, color: colors.slate400, textAlign: 'right', marginTop: 2 },
  txAmount: { fontFamily: fonts.bold, fontSize: 14 },
  errorBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.rose50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.rose200,
    padding: 10,
    marginBottom: 10,
  },
  errorText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.rose600, textAlign: 'right' },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.slate400, marginTop: 10 },
});
