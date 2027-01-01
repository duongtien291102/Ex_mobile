import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii } from '../theme/tokens';

type Tone = 'green' | 'amber' | 'red' | 'neutral';

interface StatusPillProps {
  readonly label: string;
  readonly tone: Tone;
}

const TONE_MAP: Record<Tone, { bg: string; fg: string }> = {
  green: { bg: colors.greenSoft, fg: colors.green },
  amber: { bg: colors.amberSoft, fg: colors.amber },
  red: { bg: colors.redSoft, fg: colors.red },
  neutral: { bg: colors.fillTertiary, fg: colors.labelSecondary },
};

export function StatusPill({ label, tone }: StatusPillProps) {
  const palette = TONE_MAP[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <View style={[styles.dot, { backgroundColor: palette.fg }]} />
      <Text style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
