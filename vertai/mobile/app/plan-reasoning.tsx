import { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Path, Polyline, Circle, Line } from 'react-native-svg';
import { colors, fonts, spacing, radii } from '@/constants/theme';
import type { ProgramReasoning } from '@/services/api';
import { getProgramData } from '@/services/storage';

type SectionConfig = {
  key: keyof ProgramReasoning;
  label: string;
  accent: string;
  icon: React.ReactNode;
};

function TargetIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="10" />
      <Circle cx="12" cy="12" r="6" />
      <Circle cx="12" cy="12" r="2" />
    </Svg>
  );
}

function LayersIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2 2 7l10 5 10-5-10-5z" />
      <Path d="M2 17l10 5 10-5" />
      <Path d="M2 12l10 5 10-5" />
    </Svg>
  );
}

function CheckCircleIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <Polyline points="22 4 12 14.01 9 11.01" />
    </Svg>
  );
}

function TrendingUpIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <Polyline points="17 6 23 6 23 12" />
    </Svg>
  );
}

function ShieldIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </Svg>
  );
}

const SECTIONS: SectionConfig[] = [
  { key: 'overview', label: 'Your Program', accent: colors.apex, icon: <TargetIcon color={colors.apex} /> },
  { key: 'periodization', label: 'Phase Structure', accent: colors.signal, icon: <LayersIcon color={colors.signal} /> },
  { key: 'exercise_selection', label: 'Exercise Choices', accent: colors.gain, icon: <CheckCircleIcon color={colors.gain} /> },
  { key: 'progression', label: 'Progression', accent: colors.apexMid, icon: <TrendingUpIcon color={colors.apexMid} /> },
  { key: 'injury_adaptation', label: 'Injury Notes', accent: colors.ink2, icon: <ShieldIcon color={colors.ink2} /> },
];

export default function PlanReasoningScreen() {
  const router = useRouter();
  const [reasoning, setReasoning] = useState<ProgramReasoning | null>(null);

  useEffect(() => {
    getProgramData().then(program => {
      if (program?.reasoning) setReasoning(program.reasoning);
    });
  }, []);

  const sections = SECTIONS.filter(s => {
    if (!reasoning) return false;
    const val = reasoning[s.key];
    return val != null && val !== '';
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Back button */}
      <Pressable onPress={() => router.back()} style={styles.backRow}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          <Polyline points="15 18 9 12 15 6" />
        </Svg>
        <Text style={styles.backText}>Training</Text>
      </Pressable>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroIconWrap}>
            <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M12 2a7 7 0 0 1 4 12.7V17a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-2.3A7 7 0 0 1 12 2z" />
              <Path d="M9 21h6" />
              <Path d="M10 21v1a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-1" />
            </Svg>
          </View>
          <Text style={styles.heroTitle}>Your Plan Breakdown</Text>
          <Text style={styles.heroSubtitle}>How each part of your program targets your goals</Text>
        </View>

        {/* Section cards */}
        {reasoning && sections.map((section, i) => (
          <View key={section.key} style={[styles.sectionCard, i === sections.length - 1 && { marginBottom: 0 }]}>
            <View style={[styles.accentBar, { backgroundColor: section.accent }]} />
            <View style={styles.sectionContent}>
              <View style={styles.sectionHeader}>
                {section.icon}
                <Text style={[styles.sectionLabel, { color: section.accent }]}>{section.label}</Text>
              </View>
              <Text style={styles.sectionBody}>{reasoning[section.key]}</Text>
            </View>
          </View>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: { padding: spacing.lg },

  // Back
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backText: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.ink },

  // Hero
  hero: {
    backgroundColor: colors.apexLight,
    borderRadius: radii.xl,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg + 4,
    borderWidth: 1,
    borderColor: 'rgba(255,75,0,0.1)',
  },
  heroIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.apex,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    shadowColor: colors.apex,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  heroTitle: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.ink,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink2,
    textAlign: 'center',
    lineHeight: 22,
  },

  // Section cards
  sectionCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.lg,
    overflow: 'hidden',
    flexDirection: 'row',
    marginBottom: 12,
  },
  accentBar: {
    width: 4,
  },
  sectionContent: {
    flex: 1,
    padding: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  sectionLabel: {
    fontFamily: fonts.data,
    fontSize: 11,
    letterSpacing: 3,
    textTransform: 'uppercase',
  },
  sectionBody: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
    lineHeight: 24,
  },
});
