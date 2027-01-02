import { useCreateOperation, useQuoteTotals } from '../useQuoteTotals';
import React, { useRef, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Camera, FileSpreadsheet, FileUp, LogOut, Plus, Save, Sparkles, Trash2 } from 'lucide-react-native';

import { formatVnd, mobileApi } from '../api/client';
import { SegmentedControl } from '../components/SegmentedControl';
import { StatusPill } from '../components/StatusPill';
import { colors, hairline, radii, spacing, typography } from '../theme/tokens';
import type { DraftQuoteItem, MobileFileAsset, SourceType, UserInfo } from '../types';

interface WorkspaceScreenProps {
  readonly user: UserInfo;
  readonly onLogout: () => void;
  readonly onQuoteSaved: () => void;
}

const MODE_OPTIONS = [
  { value: 'document' as const, label: 'Chụp giấy tờ' },
  { value: 'message' as const, label: 'Tin nhắn' },
  { value: 'schematic' as const, label: 'Sơ đồ' },
];

export function WorkspaceScreen({ user, onLogout, onQuoteSaved }: WorkspaceScreenProps) {
  const [mode, setMode] = useState<SourceType>('document');
  const [messageText, setMessageText] = useState('');
  const [extraHint, setExtraHint] = useState('');
  const [assets, setAssets] = useState<MobileFileAsset[]>([]);

  const [customerName, setCustomerName] = useState('');
  const [title, setTitle] = useState('Báo giá sản phẩm');
  const [vatPercent, setVatPercent] = useState('10');

  const [sheets, setSheets] = useState<string[]>(['Báo giá chính']);
  const [activeSheet, setActiveSheet] = useState('Báo giá chính');
  const [items, setItems] = useState<DraftQuoteItem[]>([]);

  const [busyExtract, setBusyExtract] = useState(false);
  const operation = useCreateOperation();
  const saving = useRef(false);
  const [busySave, setBusySave] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [expandedItemIdx, setExpandedItemIdx] = useState<number | null>(null);

  const activeItems = useMemo(
    () =>
      items
        .map((item, globalIndex) => ({ item, globalIndex }))
        .filter((entry) => (entry.item.sheet_name || 'Báo giá chính') === activeSheet),
    [items, activeSheet]
  );

  const [discount, setDiscount] = useState('0');
  const discountValue = Number(discount.replace(',', '.'));
  const vatValue = Number(vatPercent.replace(',', '.'));
  const { result, error: priceError, retry } = useQuoteTotals(items, discountValue, vatValue);
  const totals = result?.summary;


  const handleCaptureCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Cần quyền Camera', 'Vui lòng cấp quyền Camera trong Cài đặt để chụp giấy tờ.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      const picked = result.assets[0];
      const next: MobileFileAsset = {
        uri: picked.uri,
        name: picked.fileName || `giay-to-${Date.now()}.jpg`,
        mimeType: picked.mimeType || 'image/jpeg',
      };
      setAssets((prev) => (mode === 'document' ? [...prev, next] : [next]));
    }
  };

  const handlePickLibraryOrFile = async () => {
    if (mode === 'schematic') {
      const doc = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (!doc.canceled && doc.assets[0]) {
        const a = doc.assets[0];
        setAssets([{ uri: a.uri, name: a.name, mimeType: a.mimeType || 'application/octet-stream' }]);
      }
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Cần quyền Thư viện', 'Vui lòng cấp quyền Thư viện ảnh để chọn giấy tờ.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: mode === 'document',
      quality: 0.85,
    });
    if (!res.canceled && res.assets.length > 0) {
      const mapped: MobileFileAsset[] = res.assets.map((a, idx) => ({
        uri: a.uri,
        name: a.fileName || `anh-${Date.now()}-${idx + 1}.jpg`,
        mimeType: a.mimeType || 'image/jpeg',
      }));
      setAssets((prev) => (mode === 'document' ? [...prev, ...mapped] : [mapped[0]]));
    }
  };

  const handlePickExcelOrPdf = async () => {
    const doc = await DocumentPicker.getDocumentAsync({
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/csv',
        'application/pdf',
        'image/*',
      ],
      copyToCacheDirectory: true,
    });
    if (doc.canceled || !doc.assets[0]) return;
    const a = doc.assets[0];
    const lower = (a.name || '').toLowerCase();
    const isExcel = lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv');
    if (isExcel) {
      setStatusBanner(null);
      try {
        await mobileApi.uploadAttachment(
          { uri: a.uri, name: a.name, mimeType: a.mimeType || 'application/octet-stream' },
          'excel_template'
        );
        setStatusBanner(`Đã lưu file Excel "${a.name}" lên Kho file (R2) — mở được trên cả Web và iPhone.`);
        Alert.alert('Đã lưu file Excel', `"${a.name}" đã được tải lên Cloudflare R2 trong tab Kho file.`);
      } catch (err) {
        Alert.alert('Lỗi tải Excel', err instanceof Error ? err.message : 'Không thể tải file Excel.');
      }
      return;
    }
    const next: MobileFileAsset = {
      uri: a.uri,
      name: a.name,
      mimeType: a.mimeType || 'application/octet-stream',
    };
    setAssets((prev) => (mode === 'document' ? [...prev, next] : [next]));
  };

  const handleExtract = async () => {
    if (busyExtract) return;
    if (items.some(row => row.source_batch)) {
      setStatusBanner('Chưa hỗ trợ hợp nhất nhiều lô. Hãy lập báo giá mới cho lô tiếp theo.');
      return;
    }
    setBusyExtract(true);
    setStatusBanner(null);
    try {
      const vatNum = vatValue;
      let res;
      if (mode === 'message') {
        if (!messageText.trim()) {
          Alert.alert('Thiếu nội dung', 'Hãy dán tin nhắn hoặc số lượng khách gửi.');
          return;
        }
        res = await mobileApi.parseMessage(messageText, activeSheet, discountValue, vatNum);
      } else if (mode === 'schematic') {
        if (assets.length === 0) {
          Alert.alert('Chưa chọn sơ đồ', 'Hãy chọn ảnh hoặc PDF sơ đồ nguyên lý.');
          return;
        }
        res = await mobileApi.parseSchematic(assets[0], activeSheet, extraHint, discountValue, vatNum);
      } else {
        if (assets.length === 0) {
          Alert.alert('Chưa chụp giấy tờ', 'Hãy chụp ảnh hoặc chọn ảnh giấy tờ cần nhập Excel.');
          return;
        }
        res = await mobileApi.parseDocuments(assets, activeSheet, extraHint, discountValue, vatNum);
      }

      if (!res.items.length) {
        setStatusBanner(res.warning || 'Chưa đọc được vật tư.');
        return;
      }
      const detected = res.detected_sheets.length > 0 ? res.detected_sheets : [activeSheet];
      setSheets((prev) => Array.from(new Set([...prev, ...detected])));
      setActiveSheet(detected[0]);
      setItems((prev) => [...prev, ...res.items]);
      setStatusBanner(
        res.warning || `Gemini đã bóc tách ${res.items.length} hạng mục vào ${detected.join(', ')}.`
      );
    } catch (err) {
      Alert.alert('Lỗi bóc tách', err instanceof Error ? err.message : 'Không thể xử lý yêu cầu.');
    } finally {
      setBusyExtract(false);
    }
  };

  const editRow = (index: number, patch: Partial<DraftQuoteItem>) =>
    setItems(rows => rows.map((row, i) => i === index ? { ...row, confirmed: false, ...patch } : row));

  const updateItemNumber = (index: number, field: 'quantity' | 'unit_price' | 'vat_rate', raw: string) => {
    const value = Number(raw.replace(',', '.'));
    if (!Number.isFinite(value) || value < 0) return;
    if (field === 'unit_price') editRow(index, { unit_price: value, match_status: 'suggested' });
    else editRow(index, { [field]: raw.trim() ? value : null });
  };

  const removeItem = (globalIndex: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== globalIndex));
  };

  const addManualRow = () => {
    setExpandedItemIdx(items.length);
    setItems(rows => [...rows, {
      sheet_name: activeSheet, price_item_id: null, item_code: '', raw_text: '',
      name: '', spec: '', brand: '', unit: '', quantity: null, unit_price: 0,
      line_total: 0, match_status: 'unmatched', match_score: 0, note: '', suggestions: []
    }]);
  };

  const handleAddSheet = () => {
    const nextName = `Sheet ${sheets.length + 1}`;
    setSheets((prev) => [...prev, nextName]);
    setActiveSheet(nextName);
  };

  const handleSave = async () => {
    if (!totals || busyExtract || saving.current) return;
    saving.current = true;
    setBusySave(true);
    try {
      const payload = {
        title: title.trim() || 'Báo giá sản phẩm',
        customer_name: customerName.trim(),
        customer_contact: '',
        source_type: mode,
        raw_input: mode === 'message' ? messageText : assets.map((a) => a.name).join(', '),
        notes: 'Lập từ ứng dụng BáoGiá AI Mobile',
        discount_percent: discountValue,
        vat_percent: vatValue,
        items,
      };
      const created = await mobileApi.saveQuote({ ...payload, operation_id: operation.key(payload) });
      operation.clear();
      setStatusBanner(`Đã lưu báo giá ${created.quote_code}.`);
      onQuoteSaved();
    } catch (err) {
      Alert.alert('Không thể lưu', err instanceof Error ? err.message : 'Vui lòng thử lại.');
    } finally {
      saving.current = false;
      setBusySave(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Header với khoảng thở lớn */}
      <View style={styles.headerRow}>
        <View>
          <Text style={typography.caption}>
            {user.role === 'admin' ? 'ADMIN TỔNG' : 'NHÂN VIÊN'} · {user.full_name || user.username}
          </Text>
          <Text style={typography.largeTitle}>Tạo báo giá</Text>
        </View>
        <Pressable style={styles.iconPillBtn} onPress={onLogout} accessibilityLabel="Đăng xuất">
          <LogOut size={18} color={colors.labelSecondary} />
        </Pressable>
      </View>

      {/* Segmented Control chuẩn iOS */}
      <View style={styles.section}>
        <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} />
      </View>

      {/* Input Card — tối giản, một hành động chính */}
      <View style={styles.card}>
        {mode === 'message' ? (
          <TextInput
            style={styles.textArea}
            multiline
            placeholder="Dán tin nhắn Zalo hoặc danh sách số lượng khách gửi..."
            placeholderTextColor={colors.labelTertiary}
            value={messageText}
            onChangeText={setMessageText}
            textAlignVertical="top"
          />
        ) : (
          <View style={styles.captureBlock}>
            <View style={styles.captureActions}>
              <Pressable style={styles.captureBtnPrimary} onPress={handleCaptureCamera}>
                <Camera size={20} color="#FFFFFF" />
                <Text style={styles.captureBtnPrimaryText}>
                  {mode === 'document' ? 'Chụp giấy tờ' : 'Chụp sơ đồ'}
                </Text>
              </Pressable>
              <Pressable style={styles.captureBtnSecondary} onPress={handlePickLibraryOrFile}>
                <FileUp size={19} color={colors.accent} />
                <Text style={styles.captureBtnSecondaryText}>Chọn ảnh</Text>
              </Pressable>
            </View>

            <Pressable style={styles.excelPickBtn} onPress={handlePickExcelOrPdf}>
              <FileSpreadsheet size={18} color="#047857" />
              <Text style={styles.excelPickBtnText}>Chọn file Excel (.xlsx, .xls, .csv) hoặc PDF</Text>
            </Pressable>

            {assets.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbStrip}>
                {assets.map((asset, idx) => (
                  <View key={`${asset.uri}-${idx}`} style={styles.thumbWrap}>
                    {asset.mimeType.startsWith('image/') ? (
                      <Image source={{ uri: asset.uri }} style={styles.thumbImg} />
                    ) : (
                      <View style={styles.pdfThumb}>
                        <Text style={styles.pdfThumbText}>PDF</Text>
                      </View>
                    )}
                    <Pressable
                      style={styles.thumbRemove}
                      onPress={() => setAssets((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Text style={styles.thumbRemoveText}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}

            <TextInput
              style={styles.hintInput}
              placeholder="Ghi chú thêm cho Gemini (tùy chọn)..."
              placeholderTextColor={colors.labelTertiary}
              value={extraHint}
              onChangeText={setExtraHint}
            />
          </View>
        )}

        <Pressable
          style={[styles.darkAction, busyExtract && { opacity: 0.6 }]}
          disabled={busyExtract}
          onPress={handleExtract}
        >
          {busyExtract ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Sparkles size={17} color="#FFFFFF" />
              <Text style={styles.primaryActionText}>Bóc tách &amp; Tự tính giá</Text>
            </>
          )}
        </Pressable>
      </View>

      {statusBanner && (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>{statusBanner}</Text>
        </View>
      )}

      {/* Kết quả bóc tách nhiều Sheet */}
      <Pressable style={styles.secondaryBtn} onPress={addManualRow}><Text>Nhập dòng thủ công</Text></Pressable>
      {items.length > 0 && (
        <View style={styles.sectionLarge}>
          {/* Thanh chuyển Sheet */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sheetStrip}>
            {sheets.map((s) => {
              const active = s === activeSheet;
              return (
                <Pressable
                  key={s}
                  style={[styles.sheetChip, active && styles.sheetChipActive]}
                  onPress={() => setActiveSheet(s)}
                >
                  <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>{s}</Text>
                </Pressable>
              );
            })}
            <Pressable style={styles.sheetAddBtn} onPress={handleAddSheet}>
              <Plus size={14} color={colors.accent} />
              <Text style={styles.sheetAddText}>Sheet</Text>
            </Pressable>
          </ScrollView>

          <Text style={styles.sectionTitle}>VẬT TƯ ĐÃ QUÉT ({activeItems.length})</Text>

          {/* Danh sách hạng mục dạng thẻ thoáng (chạm để sửa SL / đơn giá) */}
          <View style={styles.itemsStack}>
            {activeItems.map(({ item, globalIndex }) => {
              const isEditing = expandedItemIdx === globalIndex;
              const lineTotal = result?.items[globalIndex].line_total;
              return (
                <Pressable
                  key={globalIndex}
                  style={styles.itemCard}
                  onPress={() => setExpandedItemIdx(isEditing ? null : globalIndex)}
                >
                  <View style={styles.itemTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={typography.headline}>{item.name}</Text>
                      {!!item.spec && <Text style={typography.subhead}>{item.spec}</Text>}
                    </View>
                    <Pressable onPress={() => removeItem(globalIndex)} hitSlop={10}>
                      <Trash2 size={16} color={colors.labelTertiary} />
                    </Pressable>
                  </View>

                  <StatusPill
                    label={
                      item.match_status === 'exact'
                        ? 'Khớp chuẩn'
                        : item.match_status === 'suggested'
                          ? 'Cần rà'
                          : 'Chưa có giá'
                    }
                    tone={
                      item.match_status === 'exact'
                        ? 'green'
                        : item.match_status === 'suggested'
                          ? 'amber'
                          : 'red'
                    }
                  />

                  <View style={styles.itemPriceFooter}>
                    <Text style={[styles.lineTotal, typography.mono]}>{lineTotal == null || item.quantity == null ? '—' : formatVnd(lineTotal)}</Text>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.qtyReadout, typography.mono]}>
                        {item.quantity ?? 'Thiếu SL'} {item.unit} · VAT {item.vat_rate ?? vatValue}%
                      </Text>
                      <Text style={[typography.caption, typography.mono]}>
                        {formatVnd(item.unit_price)}/{item.unit}
                      </Text>
                    </View>
                  </View>

                  {item.source_unit_price != null && <Text>Giá nguồn {formatVnd(item.source_unit_price)}</Text>}
                  {!item.confirmed && item.match_status !== 'exact' && <Text>Cần soát giá và quy cách</Text>}
                  {isEditing && <>
                    <TextInput style={styles.numInput} placeholder="Tên vật tư" value={item.name} onChangeText={name => editRow(globalIndex, { name })} />
                    <Text style={typography.caption}>VAT dòng (%) · để trống dùng mức chung</Text>
                    <TextInput style={styles.numInput} keyboardType="decimal-pad"
                      value={String(item.vat_rate ?? '')} onChangeText={v => updateItemNumber(globalIndex, 'vat_rate', v)} />
                    <Text style={typography.caption}>Đơn vị</Text>
                    <TextInput style={styles.numInput} value={item.unit} onChangeText={unit => editRow(globalIndex, { unit, match_status: 'suggested' })} />
                    <Pressable onPress={() => editRow(globalIndex, { confirmed: !item.confirmed })}>
                      <Text>{item.confirmed ? '✓ Đã soát giá và quy cách' : 'Xác nhận giá và quy cách'}</Text>
                    </Pressable>
                  </>}
                  {isEditing && (
                    <View style={styles.itemNumbersRow}>
                      <View style={styles.numField}>
                        <Text style={typography.caption}>Số lượng ({item.unit})</Text>
                        <TextInput
                          style={[styles.numInput, typography.mono]}
                          keyboardType="decimal-pad"
                          value={String(item.quantity ?? '')}
                          onChangeText={(v) => updateItemNumber(globalIndex, 'quantity', v)}
                        />
                      </View>
                      <View style={styles.numField}>
                        <Text style={typography.caption}>Đơn giá (VNĐ)</Text>
                        <TextInput
                          style={[styles.numInput, typography.mono]}
                          keyboardType="numeric"
                          value={String(item.unit_price)}
                          onChangeText={(v) => updateItemNumber(globalIndex, 'unit_price', v)}
                        />
                      </View>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionTitle}>THÔNG TIN BÁO GIÁ</Text>

          <View style={styles.groupedCard}>
            <View style={styles.formRow}>
              <Text style={styles.formLabel}>Khách hàng</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Tên công ty / khách"
                placeholderTextColor={colors.labelTertiary}
                value={customerName}
                onChangeText={setCustomerName}
              />
            </View>
            <View style={styles.divider} />
            <View style={styles.formRow}>
              <Text style={styles.formLabel}>Tiêu đề</Text>
              <TextInput style={styles.formInput} value={title} onChangeText={setTitle} />
            </View>
            <View style={styles.divider} />
            <View style={styles.formRow}>
              <Text style={styles.formLabel}>Chiết khấu (%)</Text>
              <TextInput style={styles.formInput} keyboardType="decimal-pad" value={discount} onChangeText={setDiscount} />
            </View>
            <View style={styles.formRow}>
              <Text style={styles.formLabel}>VAT mặc định (%)</Text>
              <TextInput
                style={[styles.formInput, typography.mono, { textAlign: 'right' }]}
                keyboardType="numeric"
                value={vatPercent}
                onChangeText={setVatPercent}
              />
            </View>
          </View>

          {/* Tổng cộng & Xuất Excel */}
          <View style={styles.summaryCard}>
            {!totals ? (priceError ? <Text onPress={retry}>{priceError} · Thử lại</Text> : <Text>Đang tính…</Text>) : <>
            <View style={styles.summaryLine}>
              <Text style={typography.subhead}>Tạm tính ({items.length} dòng)</Text>
              <Text style={[typography.body, typography.mono]}>{formatVnd(totals.subtotal)}</Text>
            </View>
            <View style={styles.summaryLine}>
              <Text style={typography.subhead}>Chiết khấu</Text>
              <Text style={typography.mono}>−{formatVnd(totals.discount_amount)}</Text>
            </View>
            {totals.tax_groups.map(g => (
              <View key={g.rate} style={styles.summaryLine}>
                <Text style={typography.subhead}>VAT {g.rate}%</Text>
                <Text style={typography.mono}>{formatVnd(g.amount)}</Text>
              </View>
            ))}
            <View style={styles.summaryDivider} />
            <View style={styles.summaryLine}>
              <Text style={typography.headline}>Tổng thanh toán</Text>
              <Text style={[styles.grandTotal, typography.mono]}>{formatVnd(totals.total_amount)}</Text>
            </View>

            <View style={styles.exportRow}>
              <Pressable
                style={styles.secondaryBtn}
                disabled={busySave || busyExtract}
                onPress={handleSave}
              >
                <Save size={16} color={colors.label} />
                <Text style={styles.secondaryBtnText}>Lưu</Text>
              </Pressable>
            </View>
            <Text style={typography.caption}>Chia sẻ Excel trong Lịch sử sau khi duyệt.</Text>
            </>}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  iconPillBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginBottom: spacing.md },
  sectionLarge: { marginTop: spacing.lg },
  sectionTitle: { ...typography.sectionHeader, marginBottom: spacing.sm, marginLeft: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  textArea: {
    minHeight: 112,
    fontSize: 15,
    lineHeight: 22,
    color: colors.label,
  },
  captureBlock: { gap: spacing.md },
  captureActions: { flexDirection: 'row', gap: spacing.sm },
  captureBtnPrimary: {
    flex: 1,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  captureBtnPrimaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  captureBtnSecondary: {
    flex: 1,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  captureBtnSecondaryText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
  excelPickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radii.sm,
    backgroundColor: '#ECFDF5',
    borderWidth: hairline,
    borderColor: '#A7F3D0',
  },
  excelPickBtnText: {
    color: '#047857',
    fontSize: 13.5,
    fontWeight: '600',
  },
  thumbStrip: { marginTop: 4 },
  thumbWrap: { marginRight: 10, position: 'relative' },
  thumbImg: { width: 68, height: 68, borderRadius: 10 },
  pdfThumb: {
    width: 68,
    height: 68,
    borderRadius: 10,
    backgroundColor: colors.fillTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfThumbText: { fontSize: 12, fontWeight: '700', color: colors.labelSecondary },
  thumbRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.label,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbRemoveText: { color: '#FFFFFF', fontSize: 14, lineHeight: 16, fontWeight: '700' },
  hintInput: {
    height: 42,
    borderRadius: radii.sm,
    backgroundColor: colors.canvas,
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.label,
  },
  primaryAction: {
    marginTop: spacing.md,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  darkAction: {
    marginTop: spacing.md,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.label,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '600' },
  noticeBox: {
    marginTop: spacing.md,
    backgroundColor: colors.accentSoft,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  noticeText: { fontSize: 13.5, color: colors.accent, fontWeight: '500', lineHeight: 19 },
  groupedCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  formLabel: { width: 100, fontSize: 14.5, color: colors.labelSecondary },
  formInput: { flex: 1, fontSize: 15, color: colors.label, paddingVertical: 10 },
  divider: { height: hairline, backgroundColor: colors.separator, marginLeft: spacing.md },
  sheetStrip: { marginBottom: spacing.md },
  sheetChip: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    marginRight: 8,
  },
  sheetChipActive: { backgroundColor: colors.label },
  sheetChipText: { fontSize: 13, fontWeight: '600', color: colors.labelSecondary },
  sheetChipTextActive: { color: '#FFFFFF' },
  sheetAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  sheetAddText: { fontSize: 13, fontWeight: '600', color: colors.accent },
  itemsStack: { gap: spacing.sm, marginBottom: spacing.md },
  itemCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  itemPriceFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 2 },
  lineTotal: { fontSize: 16.5, fontWeight: '700', color: colors.label },
  qtyReadout: { fontSize: 14, fontWeight: '600', color: colors.label },
  itemNumbersRow: { flexDirection: 'row', gap: spacing.sm, marginTop: 6, paddingTop: 10, borderTopWidth: hairline, borderTopColor: colors.separator },
  numField: { flex: 1, gap: 4 },
  numInput: {
    height: 40,
    borderRadius: 8,
    backgroundColor: colors.canvas,
    paddingHorizontal: 10,
    fontSize: 14.5,
    color: colors.label,
    textAlign: 'right',
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 8,
  },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryDivider: { height: hairline, backgroundColor: colors.separator, marginVertical: 4 },
  grandTotal: { fontSize: 19, fontWeight: '700', color: colors.accent },
  exportRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  secondaryBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: radii.sm,
    backgroundColor: colors.canvas,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { fontSize: 15, fontWeight: '600', color: colors.label },
});
