import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff, Zap } from 'lucide-react-native';

import { mobileApi, saveToken } from '../api/client';
import { colors, hairline, radii, spacing, typography } from '../theme/tokens';
import type { UserInfo } from '../types';

interface LoginScreenProps {
  readonly onAuthenticated: (user: UserInfo) => void;
}

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!username.trim() || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await mobileApi.login(username.trim(), password);
      await saveToken(res.access_token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập không thành công.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.hero}>
          <View style={styles.appIcon}>
            <Zap size={26} color="#FFFFFF" strokeWidth={2.2} />
          </View>
          <Text style={typography.largeTitle}>BáoGiá AI</Text>
          <Text style={styles.subtitle}>
            Chụp giấy tờ, đọc sơ đồ nguyên lý và xuất báo giá Excel ngay trên điện thoại.
          </Text>
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Apple Inset Grouped Form */}
        <View style={styles.groupedCard}>
          <View style={styles.inputRow}>
            <Text style={styles.fieldLabel}>Tài khoản</Text>
            <TextInput
              style={styles.input}
              placeholder="Tên đăng nhập"
              placeholderTextColor={colors.labelTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              value={username}
              onChangeText={setUsername}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.inputRow}>
            <Text style={styles.fieldLabel}>Mật khẩu</Text>
            <TextInput
              style={styles.input}
              placeholder="Nhập mật khẩu"
              placeholderTextColor={colors.labelTertiary}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              value={password}
              onChangeText={setPassword}
            />
            <Pressable
              style={styles.eyeBtn}
              onPress={() => setShowPassword((v) => !v)}
              hitSlop={10}
              accessibilityLabel="Hiện hoặc ẩn mật khẩu"
            >
              {showPassword ? (
                <EyeOff size={18} color={colors.labelTertiary} />
              ) : (
                <Eye size={18} color={colors.labelTertiary} />
              )}
            </Pressable>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.primaryBtn,
            pressed && styles.primaryBtnPressed,
            submitting && styles.primaryBtnDisabled,
          ]}
          disabled={submitting}
          onPress={handleSubmit}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Đăng nhập</Text>
          )}
        </Pressable>

        <Text style={styles.footerHint}>
          Kết nối bảo mật tới máy chủ nội bộ · iOS Keychain &amp; Android Keystore
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  hero: {
    alignItems: 'flex-start',
    marginBottom: spacing.xl,
    gap: 10,
  },
  appIcon: {
    width: 56,
    height: 56,
    borderRadius: 15,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  subtitle: {
    ...typography.body,
    color: colors.labelSecondary,
    maxWidth: 310,
  },
  errorBox: {
    backgroundColor: colors.redSoft,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: spacing.md,
  },
  errorText: {
    fontSize: 13.5,
    color: colors.red,
    fontWeight: '500',
  },
  groupedCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  fieldLabel: {
    width: 84,
    fontSize: 15,
    fontWeight: '500',
    color: colors.label,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.label,
    paddingVertical: 12,
  },
  eyeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: hairline,
    backgroundColor: colors.separator,
    marginLeft: spacing.md,
  },
  primaryBtn: {
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnPressed: {
    backgroundColor: colors.accentPressed,
  },
  primaryBtnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  footerHint: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
});
