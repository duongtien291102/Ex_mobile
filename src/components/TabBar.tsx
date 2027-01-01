import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Database, FileSpreadsheet, FolderOpen, History } from 'lucide-react-native';

import { colors, hairline } from '../theme/tokens';

export type MobileTab = 'workspace' | 'catalog' | 'history' | 'files';

interface TabBarProps {
  readonly active: MobileTab;
  readonly onChange: (tab: MobileTab) => void;
  readonly isAdmin: boolean;
}

export function TabBar({ active, onChange, isAdmin }: TabBarProps) {
  const insets = useSafeAreaInsets();

  const items: ReadonlyArray<{
    id: MobileTab;
    label: string;
    Icon: typeof FileSpreadsheet;
  }> = [
    { id: 'workspace', label: 'Báo giá', Icon: FileSpreadsheet },
    { id: 'catalog', label: 'Kho giá', Icon: Database },
    { id: 'history', label: isAdmin ? 'Kiểm soát' : 'Lịch sử', Icon: History },
    { id: 'files', label: 'Kho file', Icon: FolderOpen },
  ];

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {items.map(({ id, label, Icon }) => {
        const isActive = active === id;
        const tint = isActive ? colors.accent : colors.labelTertiary;
        return (
          <Pressable
            key={id}
            style={styles.item}
            onPress={() => onChange(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <Icon size={22} color={tint} strokeWidth={isActive ? 2.2 : 1.8} />
            <Text style={[styles.label, { color: tint }, isActive && styles.labelActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderTopWidth: hairline,
    borderTopColor: colors.separator,
    paddingTop: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    gap: 3,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  labelActive: {
    fontWeight: '600',
  },
});
