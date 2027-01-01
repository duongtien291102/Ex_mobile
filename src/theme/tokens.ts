import { Platform, StyleSheet } from 'react-native';

/**
 * Apple Human Interface Guidelines + Negative Space (Không gian âm)
 * - Bề mặt tĩnh lặng (#F2F2F7) với khoảng thở rộng (20pt lề ngang, 24pt giữa các nhóm).
 * - Không dùng viền màu sặc sỡ hay đổ bóng nặng; chỉ dùng hairline 0.5pt và độ tương phản chữ.
 * - Chuẩn tối thiểu tap target 44pt cho thao tác một tay trên iPhone 11 (414×896 pt) & Android.
 */
export const colors = {
  // Surfaces
  canvas: '#F2F2F7', // iOS systemGroupedBackground
  surface: '#FFFFFF', // iOS secondarySystemGroupedBackground
  surfaceSubtle: '#F9F9FB',
  fillTertiary: 'rgba(118, 118, 128, 0.12)', // iOS segmented control / search pill
  separator: 'rgba(60, 60, 67, 0.12)',

  // Typography Ink
  label: '#1C1C1E',
  labelSecondary: '#636366',
  labelTertiary: '#8E8E93',

  // Accent (Apple iOS Blue - restrained, single accent color)
  accent: '#007AFF',
  accentPressed: '#0062CC',
  accentSoft: 'rgba(0, 122, 255, 0.10)',

  // Semantic Status (iOS System Colors)
  green: '#248A3D',
  greenSoft: 'rgba(52, 199, 89, 0.12)',
  amber: '#B25000',
  amberSoft: 'rgba(255, 149, 0, 0.12)',
  red: '#D70015',
  redSoft: 'rgba(255, 59, 48, 0.12)',
} as const;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20, // Chuẩn lề ngang thoáng (Negative Space) cho iPhone 11
  xl: 28,
  xxl: 40,
} as const;

export const radii = {
  sm: 10,
  md: 14, // Apple Inset Grouped Card radius
  lg: 20,
  pill: 999,
} as const;

export const typography = {
  largeTitle: {
    fontSize: 32,
    fontWeight: '700' as const,
    letterSpacing: -0.6,
    color: colors.label,
  },
  title2: {
    fontSize: 21,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
    color: colors.label,
  },
  headline: {
    fontSize: 16,
    fontWeight: '600' as const,
    letterSpacing: -0.25,
    color: colors.label,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 21,
    color: colors.label,
  },
  subhead: {
    fontSize: 13.5,
    fontWeight: '400' as const,
    lineHeight: 19,
    color: colors.labelSecondary,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500' as const,
    color: colors.labelTertiary,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '600' as const,
    letterSpacing: 0.4,
    textTransform: 'uppercase' as const,
    color: colors.labelSecondary,
  },
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
};

export const hairline = StyleSheet.hairlineWidth;
