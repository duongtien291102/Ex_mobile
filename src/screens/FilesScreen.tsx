import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { CloudUpload, ExternalLink, FileSpreadsheet, FileText, Trash2 } from 'lucide-react-native';

import { formatShortDate, mobileApi } from '../api/client';
import { colors, hairline, radii, spacing, typography } from '../theme/tokens';
import type { AttachmentItem } from '../types';

interface FilesScreenProps {
  readonly files: readonly AttachmentItem[];
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
}

const ALLOWED_PICKER_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'application/pdf',
  'image/*',
];

const SOURCE_LABELS: Record<string, string> = {
  excel_template: 'Excel mẫu',
  catalog_excel: 'Bảng kê giá',
  schematic: 'Sơ đồ',
  document: 'Giấy tờ',
  other: 'Khác',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isExcelFile(name: string, contentType: string): boolean {
  const lower = (name || '').toLowerCase();
  return (
    lower.endsWith('.xlsx') ||
    lower.endsWith('.xls') ||
    lower.endsWith('.csv') ||
    contentType.includes('spreadsheet') ||
    contentType.includes('excel')
  );
}

function detectSourceType(name: string): string {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    return 'excel_template';
  }
  if (lower.endsWith('.pdf')) {
    return 'schematic';
  }
  return 'document';
}

export function FilesScreen({ files, refreshing, onRefresh }: FilesScreenProps) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ALLOWED_PICKER_TYPES,
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    setUploading(true);
    try {
      const sourceType = detectSourceType(asset.name);
      await mobileApi.uploadAttachment(
        {
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType || 'application/octet-stream',
        },
        sourceType
      );
      Alert.alert('Đã lưu lên R2', `Đã tải "${asset.name}" thành công.`);
      onRefresh();
    } catch (err) {
      Alert.alert('Lỗi tải lên R2', err instanceof Error ? err.message : 'Không thể lưu file.');
    } finally {
      setUploading(false);
    }
  };

  const handleOpen = async (file: AttachmentItem) => {
    try {
      const res = await mobileApi.getAttachmentDownloadUrl(file.id);
      await Linking.openURL(res.download_url);
    } catch (err) {
      Alert.alert('Không mở được file', err instanceof Error ? err.message : 'Vui lòng thử lại.');
    }
  };

  const handleDelete = (file: AttachmentItem) => {
    Alert.alert('Xóa file?', `Xóa "${file.original_filename}" khỏi Cloudflare R2?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteAttachment(file.id);
            onRefresh();
          } catch (err) {
            Alert.alert('Lỗi xóa file', err instanceof Error ? err.message : 'Không thể xóa file.');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={typography.largeTitle}>Kho file</Text>
          <Text style={[typography.subhead, { marginTop: 4 }]}>
            Lưu Excel (.xlsx, .xls, .csv), PDF và ảnh trên Cloudflare R2.
          </Text>
        </View>
        <Pressable
          style={styles.uploadBtn}
          disabled={uploading}
          onPress={handleUpload}
          accessibilityLabel="Tải file Excel, PDF hoặc ảnh lên R2"
        >
          {uploading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <CloudUpload size={18} color="#FFFFFF" />}
        </Pressable>
      </View>

      {files.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={typography.headline}>Kho file đang trống</Text>
          <Text style={[typography.subhead, { marginTop: 6, textAlign: 'center' }]}>
            Bấm nút tải lên góc phải để chọn file Excel, PDF sơ đồ hoặc ảnh chụp lưu lên R2.
          </Text>
        </View>
      ) : (
        <View style={styles.groupedCard}>
          {files.map((f, idx) => {
            const excel = isExcelFile(f.original_filename, f.content_type);
            return (
              <React.Fragment key={f.id}>
                <View style={styles.row}>
                  <View style={[styles.fileIcon, excel && styles.excelIcon]}>
                    {excel ? (
                      <FileSpreadsheet size={18} color="#047857" />
                    ) : (
                      <FileText size={18} color={colors.accent} />
                    )}
                  </View>
                  <Pressable style={{ flex: 1 }} onPress={() => handleOpen(f)}>
                    <Text style={typography.headline} numberOfLines={1}>
                      {f.original_filename}
                    </Text>
                    <Text style={typography.caption}>
                      {SOURCE_LABELS[f.source_type] || f.source_type} · {formatBytes(f.size_bytes)} ·{' '}
                      {formatShortDate(f.created_at)}
                    </Text>
                  </Pressable>
                  <Pressable style={styles.actionBtn} onPress={() => handleOpen(f)} hitSlop={8} accessibilityLabel="Mở file">
                    <ExternalLink size={16} color={colors.accent} />
                  </Pressable>
                  <Pressable
                    style={styles.actionBtn}
                    onPress={() => handleDelete(f)}
                    hitSlop={8}
                    accessibilityLabel="Xóa file"
                  >
                    <Trash2 size={16} color={colors.red} />
                  </Pressable>
                </View>
                {idx < files.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  uploadBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupedCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
  fileIcon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  excelIcon: {
    backgroundColor: '#ECFDF5',
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: hairline, backgroundColor: colors.separator, marginLeft: 62 },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.xl,
    alignItems: 'center',
  },
});
