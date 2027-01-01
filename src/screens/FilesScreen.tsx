import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { CloudUpload, FileText } from 'lucide-react-native';

import { formatShortDate, mobileApi } from '../api/client';
import { colors, hairline, radii, spacing, typography } from '../theme/tokens';
import type { AttachmentItem } from '../types';

interface FilesScreenProps {
  readonly files: readonly AttachmentItem[];
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FilesScreen({ files, refreshing, onRefresh }: FilesScreenProps) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    setUploading(true);
    try {
      await mobileApi.uploadAttachment(
        {
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType || 'application/octet-stream',
        },
        'document'
      );
      onRefresh();
    } catch (err) {
      Alert.alert('Lỗi tải lên R2', err instanceof Error ? err.message : 'Không thể lưu file.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={typography.largeTitle}>Kho file</Text>
          <Text style={[typography.subhead, { marginTop: 4 }]}>Lưu trữ Cloudflare R2 đồng bộ với Web.</Text>
        </View>
        <Pressable style={styles.uploadBtn} disabled={uploading} onPress={handleUpload}>
          {uploading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <CloudUpload size={18} color="#FFFFFF" />}
        </Pressable>
      </View>

      {files.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={typography.headline}>Kho file đang trống</Text>
          <Text style={[typography.subhead, { marginTop: 6, textAlign: 'center' }]}>
            Bấm nút tải lên góc phải để lưu sơ đồ, Excel mẫu hoặc ảnh chụp lên R2.
          </Text>
        </View>
      ) : (
        <View style={styles.groupedCard}>
          {files.map((f, idx) => (
            <React.Fragment key={f.id}>
              <View style={styles.row}>
                <View style={styles.fileIcon}>
                  <FileText size={18} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={typography.headline} numberOfLines={1}>
                    {f.filename}
                  </Text>
                  <Text style={typography.caption}>
                    {formatBytes(f.size_bytes)} · {formatShortDate(f.created_at)}
                  </Text>
                </View>
              </View>
              {idx < files.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          ))}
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
    gap: 12,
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
  divider: { height: hairline, backgroundColor: colors.separator, marginLeft: 64 },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.xl,
    alignItems: 'center',
  },
});
