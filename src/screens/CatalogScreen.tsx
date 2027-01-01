import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Search } from 'lucide-react-native';

import { formatVnd, mobileApi } from '../api/client';
import { colors, hairline, radii, spacing, typography } from '../theme/tokens';
import type { PriceItem } from '../types';

interface CatalogScreenProps {
  readonly items: readonly PriceItem[];
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
}

export function CatalogScreen({ items, refreshing, onRefresh }: CatalogScreenProps) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<PriceItem | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.code.toLowerCase().includes(q) ||
        it.name.toLowerCase().includes(q) ||
        it.spec.toLowerCase().includes(q) ||
        it.brand.toLowerCase().includes(q)
    );
  }, [items, query]);

  const handleSavePrice = async () => {
    if (!editing) return;
    const nextPrice = Number(priceInput.replace(/[^0-9]/g, ''));
    if (!Number.isFinite(nextPrice) || nextPrice < 0) {
      Alert.alert('Giá không hợp lệ', 'Vui lòng nhập số tiền hợp lệ.');
      return;
    }
    setSaving(true);
    try {
      await mobileApi.updateCatalogPrice(editing.id, nextPrice);
      setEditing(null);
      onRefresh();
    } catch (err) {
      Alert.alert('Lỗi cập nhật', err instanceof Error ? err.message : 'Không thể lưu đơn giá.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        <Text style={typography.largeTitle}>Kho giá</Text>
        <Text style={[typography.subhead, { marginTop: 4, marginBottom: spacing.md }]}>
          Chạm vào từng vật tư để cập nhật đơn giá nhanh.
        </Text>

        {/* iOS Search Pill */}
        <View style={styles.searchPill}>
          <Search size={16} color={colors.labelTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm mã, tên thiết bị, thông số..."
            placeholderTextColor={colors.labelTertiary}
            value={query}
            onChangeText={setQuery}
          />
        </View>

        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={typography.headline}>Chưa có vật tư phù hợp</Text>
            <Text style={[typography.subhead, { textAlign: 'center', marginTop: 6 }]}>
              Import file Excel bảng kê giá trên Web hoặc kéo xuống để đồng bộ lại.
            </Text>
          </View>
        ) : (
          <View style={styles.groupedCard}>
            {filtered.map((item, idx) => (
              <React.Fragment key={item.id}>
                <Pressable
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                  onPress={() => {
                    setEditing(item);
                    setPriceInput(String(Math.round(item.unit_price)));
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={typography.headline} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={typography.caption} numberOfLines={1}>
                      {item.code}
                      {item.spec ? ` · ${item.spec}` : ''}
                      {item.brand ? ` · ${item.brand}` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.priceText, typography.mono]}>{formatVnd(item.unit_price)}</Text>
                    <Text style={typography.caption}>/{item.unit}</Text>
                  </View>
                </Pressable>
                {idx < filtered.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Apple Sheet Modal sửa giá nhanh */}
      <Modal visible={editing !== null} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <Pressable style={styles.backdrop} onPress={() => setEditing(null)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={typography.title2}>Cập nhật đơn giá</Text>
            <Text style={[typography.subhead, { marginTop: 4, marginBottom: spacing.md }]}>
              {editing?.name} ({editing?.code})
            </Text>
            <TextInput
              style={[styles.modalInput, typography.mono]}
              keyboardType="numeric"
              autoFocus
              value={priceInput}
              onChangeText={setPriceInput}
              placeholder="Nhập đơn giá (VNĐ)"
            />
            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancel} onPress={() => setEditing(null)}>
                <Text style={styles.modalCancelText}>Hủy</Text>
              </Pressable>
              <Pressable style={styles.modalSave} disabled={saving} onPress={handleSavePrice}>
                <Text style={styles.modalSaveText}>{saving ? 'Đang lưu...' : 'Lưu giá'}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.fillTertiary,
    paddingHorizontal: 12,
    marginBottom: spacing.lg,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.label },
  groupedCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    minHeight: 62,
  },
  rowPressed: { backgroundColor: colors.surfaceSubtle },
  divider: { height: hairline, backgroundColor: colors.separator, marginLeft: spacing.md },
  priceText: { fontSize: 15, fontWeight: '600', color: colors.accent },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.xl,
    alignItems: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  modalInput: {
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.canvas,
    paddingHorizontal: 14,
    fontSize: 18,
    fontWeight: '600',
    color: colors.label,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  modalActions: { flexDirection: 'row', gap: spacing.sm },
  modalCancel: {
    flex: 1,
    height: 46,
    borderRadius: radii.sm,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontSize: 15, fontWeight: '600', color: colors.label },
  modalSave: {
    flex: 1,
    height: 46,
    borderRadius: radii.sm,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
});
