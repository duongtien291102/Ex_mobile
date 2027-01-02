import React, { useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, CheckCircle2, Share2 } from 'lucide-react-native';

import { formatShortDate, formatVnd, mobileApi } from '../api/client';
import { StatusPill } from '../components/StatusPill';
import { colors, hairline, radii, spacing, typography } from '../theme/tokens';
import type { QuoteDetail, QuoteListItem, ReviewStatus, UserInfo } from '../types';

interface HistoryScreenProps {
  readonly onIntake?: (q: QuoteListItem) => void;
  readonly user: UserInfo;
  readonly quotes: readonly QuoteListItem[];
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
}

function SavedDetails({ id, version }: { id: number; version: number }) {
  const [quote, setQuote] = useState<QuoteDetail>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    mobileApi
      .getQuoteDetail(id)
      .then((result) => {
        if (!active) return;
        if (result.id === id && result.version === version) setQuote(result);
        else setError('Phiên bản đã thay đổi. Hãy làm mới lịch sử.');
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Không tải được báo giá.');
      });
    return () => {
      active = false;
    };
  }, [id, version]);
  if (!quote) return <Text>{error || 'Đang tải chi tiết…'}</Text>;
  return (
    <View>
      <Text style={typography.headline}>Phiên bản {version}</Text>
      {quote.items.map((row) => (
        <Text key={row.id}>
          {row.name} · {row.quantity ?? 'Thiếu số lượng'} {row.unit} · VAT {row.vat_rate ?? quote.vat_percent}
          %
        </Text>
      ))}
      <Text>
        Chiết khấu {quote.discount_percent}% · {formatVnd(quote.summary.discount_amount)}
      </Text>
      {quote.summary.tax_groups.map((group) => (
        <Text key={group.rate}>
          VAT {group.rate}% · {formatVnd(group.amount)}
        </Text>
      ))}
      <Text>Tổng cộng · {formatVnd(quote.summary.total_amount)}</Text>
    </View>
  );
}

export function HistoryScreen({ user, quotes, refreshing, onRefresh, onIntake }: HistoryScreenProps) {
  const [openId, setOpenId] = useState<number | null>(null);
  const isAdmin = user.role === 'admin';

  const handleReview = async (
    quote: QuoteListItem,
    status: ReviewStatus,
    keepPrice = false,
  ): Promise<void> => {
    try {
      await mobileApi.reviewQuote(
        quote.id,
        status,
        status === 'approved' ? 'Admin duyệt trên Mobile' : 'Admin yêu cầu kiểm tra & sửa lại',
        quote.version,
        keepPrice,
      );
      onRefresh();
    } catch (err) {
      if (!keepPrice && err instanceof Error && err.message.startsWith('Giá thay đổi')) {
        Alert.alert('Xác nhận giá đã lưu', err.message, [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Giữ giá lưu và duyệt', onPress: () => handleReview(quote, status, true) },
        ]);
        return;
      }
      Alert.alert('Lỗi kiểm duyệt', err instanceof Error ? err.message : 'Không thể cập nhật.');
    }
  };

  const handleShare = async (quote: QuoteListItem) => {
    try {
      await mobileApi.shareSavedQuoteExcel(quote.id, quote.quote_code, quote.version);
    } catch (err) {
      Alert.alert('Lỗi xuất Excel', err instanceof Error ? err.message : 'Không thể tải file.');
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      <Text style={typography.largeTitle}>{isAdmin ? 'Kiểm soát' : 'Lịch sử'}</Text>
      <Text style={[typography.subhead, { marginTop: 4, marginBottom: spacing.lg }]}>
        {isAdmin
          ? 'Duyệt khóa sổ, yêu cầu sửa sai sót hoặc gửi nhanh file Excel.'
          : 'Các bảng báo giá đã lập và chia sẻ file Excel.'}
      </Text>

      <Text style={typography.caption}>Mở chi tiết để xem bản đã lưu hoặc bổ sung nguồn vào nháp.</Text>
      {quotes.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={typography.headline}>Chưa có báo giá nào</Text>
          <Text style={[typography.subhead, { marginTop: 6, textAlign: 'center' }]}>
            Báo giá sau khi lưu sẽ xuất hiện tại đây.
          </Text>
        </View>
      ) : (
        <View style={styles.stack}>
          {quotes.map((q) => {
            const tone =
              q.review_status === 'approved' ? 'green' : q.review_status === 'needs_fix' ? 'red' : 'neutral';
            const statusText =
              q.review_status === 'approved'
                ? 'Đã duyệt'
                : q.review_status === 'needs_fix'
                  ? 'Cần sửa'
                  : 'Chờ soát';
            return (
              <View key={q.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.caption, typography.mono]}>{q.quote_code}</Text>
                    <Text style={[typography.headline, { marginTop: 2 }]} numberOfLines={1}>
                      {q.title}
                    </Text>
                    <Text style={typography.subhead}>
                      {q.customer_name || 'Khách lẻ'} · {q.sheet_count} sheet · {q.item_count} dòng
                    </Text>
                  </View>
                  <StatusPill label={statusText} tone={tone} />
                </View>

                <View style={styles.priceRow}>
                  <Text style={typography.caption}>
                    {q.created_by_name ? `${q.created_by_name} · ` : ''}
                    {formatShortDate(q.updated_at)}
                  </Text>
                  <Text style={[styles.totalValue, typography.mono]}>{formatVnd(q.total_amount)}</Text>
                </View>

                <Pressable onPress={() => setOpenId(openId === q.id ? null : q.id)}>
                  <Text>{openId === q.id ? 'Đóng chi tiết' : 'Xem chi tiết'}</Text>
                </Pressable>
                {openId === q.id && <SavedDetails key={q.version} id={q.id} version={q.version} />}
                {onIntake && (q.review_status !== 'approved' || isAdmin) && (
                  <Pressable onPress={() => onIntake(q)}>
                    <Text>Bổ sung nguồn vào nháp</Text>
                  </Pressable>
                )}
                <View style={styles.divider} />

                <View style={styles.actionsRow}>
                  <Pressable
                    style={[styles.actionBtn, { opacity: q.review_status === 'approved' ? 1 : 0.4 }]}
                    disabled={q.review_status !== 'approved'}
                    onPress={() => handleShare(q)}
                  >
                    <Share2 size={15} color={colors.accent} />
                    <Text style={[styles.actionText, { color: colors.accent }]}>Gửi Excel</Text>
                  </Pressable>

                  {isAdmin && q.review_status === 'draft' && (
                    <Pressable style={styles.actionBtn} onPress={() => handleReview(q, 'approved')}>
                      <CheckCircle2 size={15} color={colors.green} />
                      <Text style={[styles.actionText, { color: colors.green }]}>Duyệt khóa</Text>
                    </Pressable>
                  )}

                  {isAdmin && q.review_status !== 'needs_fix' && (
                    <Pressable style={styles.actionBtn} onPress={() => handleReview(q, 'needs_fix')}>
                      <AlertCircle size={15} color={colors.red} />
                      <Text style={[styles.actionText, { color: colors.red }]}>Báo sửa</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  stack: { gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalValue: { fontSize: 16.5, fontWeight: '700', color: colors.label },
  divider: { height: hairline, backgroundColor: colors.separator },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36 },
  actionText: { fontSize: 13.5, fontWeight: '600' },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.xl,
    alignItems: 'center',
  },
});
