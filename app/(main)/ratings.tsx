import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ScreenHeader from '../../src/components/ScreenHeader';
import Stars from '../../src/components/Stars';
import { earningsApi, type RatingsResponse } from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { colors, fonts, radius } from '../../src/theme';
import { formatDate } from '../../src/utils/format';
import { Text, directional, tr } from '../../src/i18n';

export default function Ratings() {
  const { token } = useAuth();

  const [data, setData] = useState<RatingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!token) return;
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);

      try {
        setData(await earningsApi.ratings(token));
        setError(null);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'تعذر تحميل التقييمات.');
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

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader title="التقييمات" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.dark} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const ratings = data?.ratings ?? [];
  const total = ratings.length;
  const avg = data?.rating_avg ?? 5;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="التقييمات" />

      <FlatList
        data={ratings}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load('refresh')}
            tintColor={colors.dark}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.summaryCard}>
              <Text style={styles.avgValue}>{avg.toFixed(1)}</Text>
              <Stars rating={avg} size={26} />
              <Text style={styles.avgCount}>
                {data?.rating_count ? `${tr('من', 'From')} ${data.rating_count} ${tr('تقييم', 'ratings')}` : 'لا توجد تقييمات بعد'}
              </Text>

              <View style={styles.distribution}>
                {[5, 4, 3, 2, 1].map(star => {
                  const count = Number(data?.distribution?.[String(star)] ?? 0);
                  const pct = total > 0 ? (count / total) * 100 : 0;
                  return (
                    <View key={star} style={styles.distRow}>
                      <View style={styles.distBarTrack}>
                        <View style={[styles.distBarFill, { width: `${pct}%` }]} />
                      </View>
                      <Text style={styles.distCount}>{count}</Text>
                      <Ionicons name="star" size={12} color={colors.orange} />
                      <Text style={styles.distStar}>{star}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>آراء العملاء</Text>
              <Text style={styles.sectionCount}>{total}</Text>
            </View>

            {error && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={colors.red} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="star-outline" size={46} color={colors.border} />
            <Text style={styles.emptyTitle}>لا توجد تقييمات</Text>
            <Text style={styles.emptyBody}>
              بعد كل رحلة يستطيع العميل تقييم خدمتك، وستظهر تقييماته هنا.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.ratingCard}>
            <View style={styles.ratingTop}>
              <Stars rating={item.stars} size={15} />
              <Text style={styles.ratingDate}>{formatDate(item.created_at)}</Text>
            </View>
            {!!item.comment && <Text style={styles.comment}>{item.comment}</Text>}
            {!!item.tracking_code && (
              <View style={styles.codeRow}>
                <Ionicons name="cube-outline" size={13} color={colors.textLight} />
                <Text style={styles.codeText}>#{item.tracking_code}</Text>
              </View>
            )}
          </View>
        )}
      />

      <View style={styles.footer}>
        <Text style={styles.footerText}>التقييمات تأتي من تطبيق العملاء</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  summaryCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: 18,
    marginBottom: 18,
  },
  avgValue: { fontFamily: fonts.black, fontSize: 32, color: colors.dark, lineHeight: 40 },
  avgCount: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.textGray,
    marginTop: 8,
  },
  distribution: { width: '100%', marginTop: 18, gap: 7 },
  distRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  distBarTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  distBarFill: { height: '100%', borderRadius: 4, backgroundColor: colors.orange },
  distCount: {
    fontFamily: fonts.semiBold,
    fontSize: 11.5,
    color: colors.textGray,
    minWidth: 18,
    textAlign: 'left',
  },
  distStar: { fontFamily: fonts.bold, fontSize: 12, color: colors.dark, minWidth: 10 },
  sectionHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.dark },
  sectionCount: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.textGray,
    backgroundColor: colors.card,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  ratingCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 14,
    marginBottom: 8,
    gap: 8,
  },
  ratingTop: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratingDate: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textLight },
  comment: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.dark,
    textAlign: 'right',
    lineHeight: 22,
  },
  codeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5 },
  codeText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textLight },
  errorBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.red + '14',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.red + '33',
    padding: 10,
    marginBottom: 10,
  },
  errorText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.red, textAlign: 'right' },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.dark, marginTop: 12 },
  emptyBody: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.textGray,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 21,
  },
  footer: { paddingVertical: 12, alignItems: 'center' },
  footerText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textLight },
});
