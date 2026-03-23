import { useState, useEffect, useCallback } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator, Modal, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Rect, Line, Polyline, Path, Circle } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import DraggableFlatList, { ScaleDecorator } from 'react-native-draggable-flatlist';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '@/constants/theme';
import { fetchProgress } from '@/services/api';
import type { ProgressData, ProgressMilestone, TrainingStats } from '@/services/api';
import { getProfile, getWorkoutLogs, isGuestMode, getProgressSections, saveProgressSections } from '@/services/storage';
import type { BenchmarkSection } from '@/services/storage';
import { useUnits } from '@/contexts/UnitsContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { useAuth } from '@/contexts/AuthContext';
import ProTeaser from '@/components/ProTeaser';

/* ── Default benchmark sections ── */
const DEFAULT_SECTIONS: BenchmarkSection[] = [
  { id: 'consistency',    label: 'Weekly Goal',      visible: true, order: 0 },
  { id: 'training_stats', label: 'Training Stats',   visible: true, order: 1 },
  { id: 'summary_stats',  label: 'Summary Stats',    visible: true, order: 2 },
  { id: 'training_chart', label: 'Workout Chart',    visible: true, order: 3 },
  { id: 'strength_chart', label: 'Strength Trend',   visible: true, order: 4 },
  { id: 'volume_chart',   label: 'Volume Chart',     visible: true, order: 5 },
  { id: 'heatmap',        label: 'Training Heatmap', visible: true, order: 6 },
  { id: 'jump_analysis',  label: 'Jump Analysis',    visible: true, order: 7, proOnly: true },
  { id: 'milestones',     label: 'Milestones',       visible: true, order: 8, proOnly: true },
];

/* ── Mock data for free users (blurred jump preview) ── */
const MOCK_JUMP_HISTORY = [
  { week: 1, vertical_inches: 24, form_grade: 'C+', date: '' },
  { week: 2, vertical_inches: 24.5, form_grade: 'B-', date: '' },
  { week: 3, vertical_inches: 25, form_grade: 'B', date: '' },
  { week: 4, vertical_inches: 25.5, form_grade: 'B', date: '' },
  { week: 5, vertical_inches: 26.5, form_grade: 'B+', date: '' },
  { week: 6, vertical_inches: 27, form_grade: 'A-', date: '' },
  { week: 7, vertical_inches: 28, form_grade: 'A-', date: '' },
  { week: 8, vertical_inches: 29, form_grade: 'A', date: '' },
];

const MOCK_MILESTONES: ProgressMilestone[] = [
  { id: 'm1', user_id: '', type: 'pr', value: '29"', description: 'New Personal Record', achieved_at: '2025-03-20' },
  { id: 'm2', user_id: '', type: 'form_grade', value: 'A', description: 'Form Grade: A', achieved_at: '2025-03-15' },
  { id: 'm3', user_id: '', type: 'pr', value: '+5"', description: 'Total Gain Milestone', achieved_at: '2025-03-01' },
];

/* ── Helper ── */
function formatDuration(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/* ── Training Components ── */

function ConsistencyRing({ current, goal, streak, totalWorkouts }: { current: number; goal: number; streak: number; totalWorkouts: number }) {
  const size = 140;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = goal > 0 ? Math.min(current / goal, 1) : 0;
  const offset = circumference - progress * circumference;
  const hasWorkouts = totalWorkouts > 0;

  return (
    <View style={styles.heroStat}>
      <Text style={styles.eyebrow}>This Week</Text>
      <View style={{ alignItems: 'center', justifyContent: 'center', width: size, height: size, marginVertical: 8 }}>
        <Svg width={size} height={size}>
          {/* Track */}
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.border}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* Progress arc */}
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={progress >= 1 ? colors.gain : colors.signal}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference}`}
            strokeDashoffset={offset}
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        </Svg>
        <View style={{ position: 'absolute', alignItems: 'center' }}>
          <Text style={[styles.heroVal, { fontSize: 40, lineHeight: 44, color: progress >= 1 ? colors.gain : colors.signal }]}>
            {current}/{goal}
          </Text>
        </View>
      </View>
      <View style={styles.heroTagRow}>
        <View style={progress >= 1 ? styles.tagGain : styles.tagSignal}>
          <Text style={progress >= 1 ? styles.tagGainText : styles.tagSignalText}>
            {progress >= 1 ? 'Goal Hit' : 'Workouts This Week'}
          </Text>
        </View>
      </View>
      {streak > 0 ? (
        <Text style={styles.heroDate}>{streak} week streak — keep it going</Text>
      ) : hasWorkouts ? (
        <Text style={styles.heroDate}>{totalWorkouts} total workouts completed</Text>
      ) : (
        <Text style={styles.heroDate}>Complete your first workout</Text>
      )}
    </View>
  );
}

function TrainingStatCards({ stats }: { stats: TrainingStats }) {
  return (
    <View style={styles.statGrid}>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Workouts</Text>
        <Text style={[styles.statCardVal, { color: colors.ink }]}>{stats.total_workouts || '—'}</Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>This Week</Text>
        <Text style={[styles.statCardVal, { color: colors.signal }]}>
          {stats.current_week_workouts}/{stats.weekly_goal}
        </Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Total Time</Text>
        <Text style={[styles.statCardVal, { color: colors.ink }]}>
          {stats.total_duration_min > 0 ? formatDuration(stats.total_duration_min) : '—'}
        </Text>
      </View>
    </View>
  );
}

function SummaryStatCards({ stats }: { stats: TrainingStats }) {
  const avgDuration = stats.total_workouts > 0
    ? Math.round(stats.total_duration_min / stats.total_workouts)
    : 0;
  const bestWeek = stats.weekly_history.length > 0
    ? Math.max(...stats.weekly_history.map(w => w.workouts))
    : 0;
  const totalSets = stats.weekly_history.reduce((s, w) => s + w.total_sets, 0);

  return (
    <View style={styles.statGrid}>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Avg Duration</Text>
        <Text style={[styles.statCardVal, { color: colors.ink }]}>
          {avgDuration > 0 ? formatDuration(avgDuration) : '—'}
        </Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Best Week</Text>
        <Text style={[styles.statCardVal, { color: colors.apex }]}>
          {bestWeek > 0 ? bestWeek : '—'}
        </Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Total Sets</Text>
        <Text style={[styles.statCardVal, { color: colors.gain }]}>
          {totalSets > 0 ? totalSets : '—'}
        </Text>
      </View>
    </View>
  );
}

function TrainingChart({ history }: { history: TrainingStats['weekly_history'] }) {
  const hasData = history.some(w => w.workouts > 0);

  if (!hasData) {
    return (
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>Workout Frequency</Text>
          <Text style={styles.chartSubtitle}>Sessions per week</Text>
        </View>
        <View style={{ paddingVertical: 30, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center' }}>
            Complete workouts to see your training chart.
          </Text>
        </View>
      </View>
    );
  }

  const chartHeight = 140;
  const barWidth = 22;
  const gap = Math.min(37, 280 / history.length);
  const startX = 10;

  const maxVal = Math.max(...history.map(w => w.workouts), 1);

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View>
          <Text style={styles.chartTitle}>Workout Frequency</Text>
          <Text style={styles.chartSubtitle}>Sessions per week</Text>
        </View>
        <View style={styles.tagNeutral}><Text style={styles.tagNeutralText}>{history.length} Weeks</Text></View>
      </View>
      <View style={styles.chartArea}>
        <View style={styles.chartYLabels}>
          {[maxVal, Math.round(maxVal / 2), 0].map((label, i) => (
            <Text key={i} style={styles.chartYLabel}>{label}</Text>
          ))}
        </View>
        <View style={styles.chartBars}>
          <Svg width={300} height={chartHeight + 20} viewBox={`0 0 300 ${chartHeight + 20}`}>
            {[0, 0.5, 1].map((pct, i) => (
              <Line key={i} x1={0} y1={chartHeight * pct} x2={300} y2={chartHeight * pct} stroke={colors.border} strokeWidth={1} />
            ))}
            {history.map((item, i) => {
              const normalized = maxVal > 0 ? item.workouts / maxVal : 0;
              const barHeight = Math.max(normalized * chartHeight * 0.85, item.workouts > 0 ? 10 : 0);
              const isLast = i === history.length - 1;
              return (
                <Rect
                  key={i}
                  x={startX + i * gap}
                  y={chartHeight - barHeight}
                  width={barWidth}
                  height={barHeight}
                  rx={4}
                  fill={isLast ? colors.signal : 'rgba(26,79,255,0.3)'}
                />
              );
            })}
          </Svg>
          <View style={styles.chartXLabels}>
            {history.map((item, i) => (
              <Text key={i} style={[styles.chartXLabel, i === history.length - 1 && { color: colors.signal }]}>{item.week_label}</Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function StrengthChart({ history }: { history: TrainingStats['weekly_history'] }) {
  const hasData = history.some(w => w.total_sets > 0);

  if (!hasData) {
    return (
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>Strength Progression</Text>
          <Text style={styles.chartSubtitle}>Total sets completed per week</Text>
        </View>
        <View style={{ paddingVertical: 30, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center' }}>
            Complete workouts to track your strength progression.
          </Text>
        </View>
      </View>
    );
  }

  const chartHeight = 140;
  const gap = Math.min(37, 280 / history.length);
  const startX = 10;
  const maxSets = Math.max(...history.map(w => w.total_sets), 1);

  // Build polyline points for the line chart
  const points = history
    .map((item, i) => {
      if (item.total_sets === 0) return null;
      const x = startX + i * gap + 11;
      const y = chartHeight - (item.total_sets / maxSets) * chartHeight * 0.85;
      return `${x},${y}`;
    })
    .filter(Boolean)
    .join(' ');

  // Calculate week-over-week change
  const weeksWithData = history.filter(w => w.total_sets > 0);
  const trend = weeksWithData.length >= 2
    ? weeksWithData[weeksWithData.length - 1].total_sets - weeksWithData[weeksWithData.length - 2].total_sets
    : 0;

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View>
          <Text style={styles.chartTitle}>Strength Progression</Text>
          <Text style={styles.chartSubtitle}>Total sets completed per week</Text>
        </View>
        {trend !== 0 && (
          <View style={[styles.trendTag, trend > 0 ? styles.trendTagUp : styles.trendTagDown]}>
            <Text style={[styles.trendTagText, { color: trend > 0 ? colors.gain : colors.apex }]}>
              {trend > 0 ? `+${trend}` : trend} sets
            </Text>
          </View>
        )}
      </View>
      <View style={styles.chartArea}>
        <View style={styles.chartYLabels}>
          {[maxSets, Math.round(maxSets / 2), 0].map((label, i) => (
            <Text key={i} style={styles.chartYLabel}>{label}{i === 0 ? ' sets' : ''}</Text>
          ))}
        </View>
        <View style={styles.chartBars}>
          <Svg width={300} height={chartHeight + 20} viewBox={`0 0 300 ${chartHeight + 20}`}>
            {[0, 0.5, 1].map((pct, i) => (
              <Line key={i} x1={0} y1={chartHeight * pct} x2={300} y2={chartHeight * pct} stroke={colors.border} strokeWidth={1} />
            ))}
            {/* Line connecting data points */}
            {points && (
              <Polyline
                points={points}
                fill="none"
                stroke={colors.gain}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {/* Data point dots */}
            {history.map((item, i) => {
              if (item.total_sets === 0) return null;
              const x = startX + i * gap + 11;
              const y = chartHeight - (item.total_sets / maxSets) * chartHeight * 0.85;
              const isLast = i === history.length - 1;
              return (
                <Rect
                  key={i}
                  x={x - 4}
                  y={y - 4}
                  width={8}
                  height={8}
                  rx={4}
                  fill={isLast ? colors.gain : 'rgba(0,168,107,0.5)'}
                />
              );
            })}
          </Svg>
          <View style={styles.chartXLabels}>
            {history.map((item, i) => (
              <Text key={i} style={[styles.chartXLabel, i === history.length - 1 && { color: colors.gain }]}>{item.week_label}</Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function VolumeChart({ history }: { history: TrainingStats['weekly_history'] }) {
  const hasData = history.some(w => w.total_duration_min > 0);

  if (!hasData) {
    return (
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>Training Volume</Text>
          <Text style={styles.chartSubtitle}>Minutes per week</Text>
        </View>
        <View style={{ paddingVertical: 30, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center' }}>
            Complete workouts to see your training volume.
          </Text>
        </View>
      </View>
    );
  }

  const chartHeight = 140;
  const barWidth = 22;
  const gap = Math.min(37, 280 / history.length);
  const startX = 10;
  const maxVal = Math.max(...history.map(w => w.total_duration_min), 1);

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View>
          <Text style={styles.chartTitle}>Training Volume</Text>
          <Text style={styles.chartSubtitle}>Minutes per week</Text>
        </View>
        <View style={styles.tagNeutral}><Text style={styles.tagNeutralText}>{history.length} Weeks</Text></View>
      </View>
      <View style={styles.chartArea}>
        <View style={styles.chartYLabels}>
          {[maxVal, Math.round(maxVal / 2), 0].map((label, i) => (
            <Text key={i} style={styles.chartYLabel}>{label}{i === 0 ? 'm' : ''}</Text>
          ))}
        </View>
        <View style={styles.chartBars}>
          <Svg width={300} height={chartHeight + 20} viewBox={`0 0 300 ${chartHeight + 20}`}>
            {[0, 0.5, 1].map((pct, i) => (
              <Line key={i} x1={0} y1={chartHeight * pct} x2={300} y2={chartHeight * pct} stroke={colors.border} strokeWidth={1} />
            ))}
            {history.map((item, i) => {
              const normalized = maxVal > 0 ? item.total_duration_min / maxVal : 0;
              const barHeight = Math.max(normalized * chartHeight * 0.85, item.total_duration_min > 0 ? 10 : 0);
              const isLast = i === history.length - 1;
              return (
                <Rect
                  key={i}
                  x={startX + i * gap}
                  y={chartHeight - barHeight}
                  width={barWidth}
                  height={barHeight}
                  rx={4}
                  fill={isLast ? colors.apex : 'rgba(255,75,0,0.3)'}
                />
              );
            })}
          </Svg>
          <View style={styles.chartXLabels}>
            {history.map((item, i) => (
              <Text key={i} style={[styles.chartXLabel, i === history.length - 1 && { color: colors.apex }]}>{item.week_label}</Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function TrainingHeatmap({ dayCounts }: { dayCounts: number[] }) {
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const maxCount = Math.max(...dayCounts, 1);

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View>
          <Text style={styles.chartTitle}>Training Days</Text>
          <Text style={styles.chartSubtitle}>Your most active days</Text>
        </View>
      </View>
      <View style={styles.heatmapRow}>
        {days.map((day, i) => {
          const intensity = dayCounts[i] / maxCount;
          const bgColor = dayCounts[i] === 0
            ? colors.surface2
            : `rgba(26,79,255,${0.15 + intensity * 0.7})`;
          return (
            <View key={i} style={styles.heatmapDayCol}>
              <View style={[styles.heatmapSquare, { backgroundColor: bgColor }]}>
                {dayCounts[i] > 0 && (
                  <Text style={[styles.heatmapCount, { color: intensity > 0.5 ? '#fff' : colors.signal }]}>
                    {dayCounts[i]}
                  </Text>
                )}
              </View>
              <Text style={styles.heatmapDayLabel}>{day}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ── Jump Components (existing) ── */

function HeroStat({ personalBest, formatInches }: { personalBest: number; formatInches: (v: number) => string }) {
  return (
    <View style={styles.heroStat}>
      <Text style={styles.eyebrow}>Vertical Jump</Text>
      <Text style={styles.heroVal}>{personalBest > 0 ? formatInches(personalBest) : '—'}</Text>
      <View style={styles.heroTagRow}>
        <View style={styles.tagGain}><Text style={styles.tagGainText}>{personalBest > 0 ? 'Personal Best' : 'No Data Yet'}</Text></View>
      </View>
      {personalBest > 0 && <Text style={styles.heroDate}>Current best measurement</Text>}
    </View>
  );
}

function StatCards({ starting, gain, goal, formatInches }: { starting: number; gain: number; goal: number; formatInches: (v: number) => string }) {
  return (
    <View style={styles.statGrid}>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Started</Text>
        <Text style={[styles.statCardVal, { color: colors.ink }]}>{starting > 0 ? formatInches(starting) : '—'}</Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Gained</Text>
        <Text style={[styles.statCardVal, { color: colors.gain }]}>{gain > 0 ? `+${formatInches(gain)}` : '—'}</Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Goal</Text>
        <Text style={[styles.statCardVal, { color: colors.apex }]}>{goal > 0 ? formatInches(goal) : '—'}</Text>
      </View>
    </View>
  );
}

function JumpChart({ history, formatInches }: { history: ProgressData['jump_history']; formatInches: (v: number) => string }) {
  if (history.length === 0) {
    return (
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>Jump History</Text>
        </View>
        <View style={{ paddingVertical: 30, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center' }}>
            Record jumps to see your progress chart.
          </Text>
        </View>
      </View>
    );
  }

  const chartHeight = 140;
  const barWidth = 22;
  const gap = Math.min(37, 280 / history.length);
  const startX = 10;

  const maxVal = Math.max(...history.map(h => h.vertical_inches), 1);
  const minVal = Math.min(...history.map(h => h.vertical_inches));

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>Jump History</Text>
        <View style={styles.tagNeutral}><Text style={styles.tagNeutralText}>{history.length} Weeks</Text></View>
      </View>
      <View style={styles.chartArea}>
        <View style={styles.chartYLabels}>
          {[maxVal, Math.round((maxVal + minVal) / 2), minVal].map((label, i) => (
            <Text key={i} style={styles.chartYLabel}>{formatInches(label)}</Text>
          ))}
        </View>
        <View style={styles.chartBars}>
          <Svg width={300} height={chartHeight + 20} viewBox={`0 0 300 ${chartHeight + 20}`}>
            {[0, 0.5, 1].map((pct, i) => (
              <Line key={i} x1={0} y1={chartHeight * pct} x2={300} y2={chartHeight * pct} stroke={colors.border} strokeWidth={1} />
            ))}
            {history.map((item, i) => {
              const normalized = maxVal > minVal
                ? (item.vertical_inches - minVal) / (maxVal - minVal)
                : 0.5;
              const barHeight = Math.max(normalized * chartHeight * 0.8 + chartHeight * 0.15, 10);
              const isLast = i === history.length - 1;
              return (
                <Rect
                  key={i}
                  x={startX + i * gap}
                  y={chartHeight - barHeight}
                  width={barWidth}
                  height={barHeight}
                  rx={4}
                  fill={isLast ? colors.apex : 'rgba(255,75,0,0.3)'}
                />
              );
            })}
          </Svg>
          <View style={styles.chartXLabels}>
            {history.map((item, i) => (
              <Text key={i} style={[styles.chartXLabel, i === history.length - 1 && { color: colors.apex }]}>W{item.week}</Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/* ── Milestones ── */

type MilestoneProps = { icon: string; iconBg: string; iconColor: string; title: string; date: string; tag?: string; tagStyle?: 'gain' | 'signal' };

function MilestoneItem({ icon, iconBg, iconColor, title, date, tag, tagStyle }: MilestoneProps) {
  return (
    <View style={styles.milestoneItem}>
      <View style={[styles.milestoneIcon, { backgroundColor: iconBg }]}>
        <Text style={[styles.milestoneIconText, { color: iconColor }]}>{icon}</Text>
      </View>
      <View style={styles.milestoneContent}>
        <Text style={styles.milestoneTitle}>{title}</Text>
        <Text style={styles.milestoneDate}>{date}</Text>
      </View>
      {tag && (
        <View style={[styles.milestoneTag, tagStyle === 'signal' ? styles.tagSignalBg : styles.tagGainBg]}>
          <Text style={[styles.milestoneTagText, tagStyle === 'signal' ? { color: colors.signal } : { color: colors.gain }]}>{tag}</Text>
        </View>
      )}
    </View>
  );
}

function milestoneIcon(type: string): { icon: string; iconBg: string; iconColor: string; tagStyle?: 'gain' | 'signal' } {
  if (type === 'pr') return { icon: '▲', iconBg: colors.gainLight, iconColor: colors.gain, tagStyle: 'gain' };
  if (type === 'form_grade') return { icon: '◆', iconBg: colors.signalLight, iconColor: colors.signal, tagStyle: 'signal' };
  return { icon: '★', iconBg: colors.apexLight, iconColor: colors.apex };
}

function renderMilestones(milestones: ProgressMilestone[]) {
  return milestones.map((m) => {
    const mi = milestoneIcon(m.type);
    const dateStr = m.achieved_at
      ? new Date(m.achieved_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : '';
    return (
      <MilestoneItem
        key={m.id}
        icon={mi.icon}
        iconBg={mi.iconBg}
        iconColor={mi.iconColor}
        title={m.description || m.value}
        date={dateStr}
        tag={m.type === 'pr' ? m.value : m.type === 'form_grade' ? 'AI Graded' : undefined}
        tagStyle={mi.tagStyle}
      />
    );
  });
}

/* ── Section icon mapping for gallery ── */
const SECTION_ICONS: Record<string, string> = {
  consistency: 'flame-outline',
  training_stats: 'stats-chart-outline',
  summary_stats: 'grid-outline',
  training_chart: 'bar-chart-outline',
  strength_chart: 'trending-up-outline',
  volume_chart: 'analytics-outline',
  heatmap: 'calendar-outline',
  jump_analysis: 'rocket-outline',
  milestones: 'trophy-outline',
};

/* ── Edit-mode widget card (shows actual widget content) ── */

function EditableWidgetCard({ section, onRemove, drag, isActive, children }: {
  section: BenchmarkSection;
  onRemove: () => void;
  drag: () => void;
  isActive: boolean;
  children: React.ReactNode;
}) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = withRepeat(
      withSequence(
        withTiming(1.5, { duration: 100 }),
        withTiming(-1.5, { duration: 100 }),
      ),
      -1,
      true,
    );
    return () => { rotation.value = 0; };
  }, []);

  const jiggleStyle = useAnimatedStyle(() => ({
    transform: [{ rotateZ: `${rotation.value}deg` }, { scale: 0.97 }],
  }));

  return (
    <ScaleDecorator>
      <Animated.View style={[editStyles.widgetCard, jiggleStyle, isActive && editStyles.widgetCardDragging]}>
        {/* Red minus badge */}
        <Pressable onPress={onRemove} style={editStyles.removeBadge} hitSlop={8}>
          <View style={editStyles.removeBadgeInner}>
            <Svg width={10} height={2} viewBox="0 0 10 2">
              <Rect x={0} y={0} width={10} height={2} rx={1} fill="#fff" />
            </Svg>
          </View>
        </Pressable>

        {/* Section label header */}
        <View style={editStyles.widgetHeader}>
          <Text style={editStyles.widgetLabel}>{section.label}</Text>
          {section.proOnly && (
            <View style={editStyles.proBadge}>
              <Text style={editStyles.proBadgeText}>PRO</Text>
            </View>
          )}
        </View>

        {/* Actual widget content — non-interactive during edit */}
        <Pressable
          onLongPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            drag();
          }}
          delayLongPress={150}
        >
          <View pointerEvents="none" style={editStyles.widgetContent}>
            {children}
          </View>
        </Pressable>

        {/* Drag handle affordance */}
        <View style={editStyles.dragAffordance}>
          <View style={editStyles.dragPill} />
        </View>
      </Animated.View>
    </ScaleDecorator>
  );
}

/* ── Main Screen ── */

export default function ProgressScreen() {
  const { formatInches } = useUnits();
  const { isPro } = useSubscription();
  const { session } = useAuth();
  const [data, setData] = useState<ProgressData | null>(null);
  const [goal, setGoal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dayCounts, setDayCounts] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [sections, setSections] = useState<BenchmarkSection[]>(DEFAULT_SECTIONS);
  const [editMode, setEditMode] = useState(false);
  const [showGallery, setShowGallery] = useState(false);

  useEffect(() => {
    loadProgress();
    loadSections();
  }, []);

  async function loadSections() {
    const saved = await getProgressSections();
    if (saved) {
      // Merge: keep saved prefs but add any new default sections that don't exist yet
      const savedIds = new Set(saved.map(s => s.id));
      const merged = [
        ...saved,
        ...DEFAULT_SECTIONS.filter(d => !savedIds.has(d.id)).map((d, i) => ({ ...d, order: saved.length + i })),
      ];
      setSections(merged.sort((a, b) => a.order - b.order));
    }
  }

  const isSectionVisible = useCallback((id: string) => {
    return sections.find(s => s.id === id)?.visible ?? true;
  }, [sections]);

  function toggleSection(id: string) {
    setSections(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, visible: !s.visible } : s);
      saveProgressSections(updated);
      return updated;
    });
  }

  function resetSections() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSections(DEFAULT_SECTIONS);
    saveProgressSections(DEFAULT_SECTIONS);
  }

  function reorderSections(reordered: BenchmarkSection[]) {
    const updated = reordered.map((s, i) => ({ ...s, order: i }));
    const hidden = sections.filter(s => !s.visible).map((s, i) => ({ ...s, order: updated.length + i }));
    const all = [...updated, ...hidden];
    setSections(all);
    saveProgressSections(all);
  }

  function handleRemoveSection(id: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    toggleSection(id);
  }

  function handleAddSection(id: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleSection(id);
  }

  async function loadProgress() {
    try {
      const [profile, guest] = await Promise.all([getProfile(), isGuestMode()]);
      if (profile?.vertical_goal_inches) setGoal(profile.vertical_goal_inches);

      // Show local data immediately so the screen isn't blank
      const { progress: localProgress, dayCounts: localDayCounts } = await buildLocalProgress(profile);
      setData(localProgress);
      setDayCounts(localDayCounts);
      setLoading(false);

      // No session → done, skip API calls
      if (!session) return;

      // Fetch fresh data from API in the background
      try {
        const progress = await fetchProgress();
        setData(progress);
      } catch {
        // API failed — local data is already showing
      }
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }

  async function buildLocalProgress(profile: any): Promise<{ progress: ProgressData; dayCounts: number[] }> {
    const logs = await getWorkoutLogs();
    const today = new Date();

    // Count workouts by day of week (0=Mon, 6=Sun)
    const dayOfWeekCounts = [0, 0, 0, 0, 0, 0, 0];
    for (const log of logs) {
      const d = new Date((log.date as string) + 'T00:00:00');
      const dow = (d.getDay() + 6) % 7; // shift so 0=Mon
      dayOfWeekCounts[dow]++;
    }

    // Helper: get ISO week key "YYYY-WW" for a date
    function isoWeekKey(d: Date): string {
      const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      tmp.setUTCDate(tmp.getUTCDate() + 4 - (tmp.getUTCDay() || 7));
      const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
      const weekNum = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
      return `${tmp.getUTCFullYear()}-${weekNum}`;
    }

    // Group logs by ISO week
    const weekMap = new Map<string, { workouts: number; total_sets: number; total_duration_min: number }>();
    for (const log of logs) {
      const logDate = new Date((log.date as string) + 'T00:00:00');
      const key = isoWeekKey(logDate);
      const entry = weekMap.get(key) || { workouts: 0, total_sets: 0, total_duration_min: 0 };
      entry.workouts++;
      entry.total_sets += ((log.exercises_completed as any[]) ?? []).reduce(
        (sum: number, e: any) => sum + (e.sets_done ?? 0), 0,
      );
      entry.total_duration_min += (log.duration_min as number) ?? 0;
      weekMap.set(key, entry);
    }

    // Build 8-week history ending at current week (W8 = current, W1 = 7 weeks ago)
    const weeklyGoal = profile?.training_days_per_week ?? 4;
    const weeklyHistory: { week_label: string; workouts: number; total_sets: number; total_duration_min: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i * 7);
      const key = isoWeekKey(d);
      const entry = weekMap.get(key) || { workouts: 0, total_sets: 0, total_duration_min: 0 };
      weeklyHistory.push({ week_label: `W${8 - i}`, ...entry });
    }

    // Compute streak from most recent week backwards
    let localStreak = 0;
    for (let i = weeklyHistory.length - 1; i >= 0; i--) {
      if (weeklyHistory[i].workouts >= weeklyGoal) {
        localStreak++;
      } else {
        break;
      }
    }

    const totalDuration = logs.reduce((sum, l) => sum + ((l.duration_min as number) ?? 0), 0);

    return {
      progress: {
        personal_best: profile?.current_vertical_inches ?? 0,
        starting_measurement: 0,
        total_gain: 0,
        jump_history: [],
        milestones: [],
        training_stats: {
          total_workouts: logs.length,
          total_duration_min: totalDuration,
          current_week_workouts: logs.filter((l) => {
            const d = new Date((l.date as string) + 'T00:00:00');
            const monday = new Date(today);
            monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
            monday.setHours(0, 0, 0, 0);
            return d >= monday;
          }).length,
          weekly_goal: weeklyGoal,
          current_streak_weeks: localStreak,
          weekly_history: weeklyHistory,
        },
      },
      dayCounts: dayOfWeekCounts,
    };
  }

  const renderEditableItem = useCallback(({ item, drag, isActive }: { item: BenchmarkSection; drag: () => void; isActive: boolean }) => (
    <EditableWidgetCard
      section={item}
      onRemove={() => handleRemoveSection(item.id)}
      drag={drag}
      isActive={isActive}
    >
      {renderSectionContent(item.id)}
    </EditableWidgetCard>
  ), [sections, data, dayCounts, goal]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={colors.apex} />
        </View>
      </SafeAreaView>
    );
  }

  const defaultTraining: TrainingStats = {
    total_workouts: 0, total_duration_min: 0,
    current_week_workouts: 0, weekly_goal: 4,
    current_streak_weeks: 0, weekly_history: [],
  };

  const progress = data ?? { personal_best: 0, starting_measurement: 0, total_gain: 0, jump_history: [], milestones: [], training_stats: defaultTraining };
  const rawTraining = progress.training_stats ?? defaultTraining;

  // Trim empty leading weeks so W1 = first week with data (min 1 week shown)
  const rawHistory = rawTraining.weekly_history;
  const firstDataIdx = rawHistory.findIndex(w => w.workouts > 0 || w.total_sets > 0);
  const trimmed = firstDataIdx >= 0 ? rawHistory.slice(firstDataIdx) : rawHistory.slice(-1);
  const relabeled = trimmed.map((w, i) => ({ ...w, week_label: `W${i + 1}` }));
  const training = { ...rawTraining, weekly_history: relabeled };

  // For free users: show mock data behind blur
  const jumpData = isPro ? progress : { personal_best: 29, starting_measurement: 24, total_gain: 5, jump_history: MOCK_JUMP_HISTORY };
  const milestoneData = isPro ? progress.milestones : MOCK_MILESTONES;

  const visibleSections = sections.filter(s => s.visible).sort((a, b) => a.order - b.order);
  const hiddenSections = sections.filter(s => !s.visible).sort((a, b) => a.order - b.order);

  function renderSectionContent(sectionId: string): React.ReactNode {
    switch (sectionId) {
      case 'consistency':
        return (
          <ConsistencyRing
            current={training.current_week_workouts}
            goal={training.weekly_goal}
            streak={training.current_streak_weeks}
            totalWorkouts={training.total_workouts}
          />
        );
      case 'training_stats':
        return <TrainingStatCards stats={training} />;
      case 'summary_stats':
        return <SummaryStatCards stats={training} />;
      case 'training_chart':
        return <TrainingChart history={training.weekly_history} />;
      case 'strength_chart':
        return <StrengthChart history={training.weekly_history} />;
      case 'volume_chart':
        return <VolumeChart history={training.weekly_history} />;
      case 'heatmap':
        return <TrainingHeatmap dayCounts={dayCounts} />;
      case 'jump_analysis':
        return (
          <>
            <Text style={[styles.sectionLabel, { marginTop: 8 }]}>Jump Analysis</Text>
            <ProTeaser title="Jump Analysis" subtitle="Track your vertical jump progress with AI-powered video analysis">
              <HeroStat personalBest={jumpData.personal_best} formatInches={formatInches} />
              <StatCards starting={jumpData.starting_measurement} gain={jumpData.total_gain} goal={goal || 30} formatInches={formatInches} />
              <JumpChart history={jumpData.jump_history} formatInches={formatInches} />
            </ProTeaser>
          </>
        );
      case 'milestones':
        return (
          <ProTeaser title="Milestones" subtitle="Unlock achievements as you train and improve your vertical">
            {isPro ? (
              <>
                <Text style={styles.sectionLabel}>Recent Milestones</Text>
                {progress.milestones.length > 0 ? (
                  renderMilestones(progress.milestones)
                ) : (
                  <View style={styles.emptyMilestones}>
                    <Text style={styles.emptyMilestonesTitle}>No milestones yet</Text>
                    <Text style={styles.emptyMilestonesText}>
                      Complete workouts and record jumps to unlock milestones like personal records and form improvements.
                    </Text>
                  </View>
                )}
              </>
            ) : (
              <View style={styles.mockMilestonesGrid}>
                <View style={styles.mockMilestoneCard}>
                  <View style={[styles.mockMilestoneIcon, { backgroundColor: colors.gainLight }]}>
                    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.gain} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <Path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                      <Path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                      <Path d="M4 22h16" />
                      <Path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20 7 22" />
                      <Path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20 17 22" />
                      <Path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                    </Svg>
                  </View>
                  <Text style={styles.mockMilestoneLabel}>Personal Record</Text>
                  <View style={styles.mockMilestoneLine} />
                </View>
                <View style={styles.mockMilestoneCard}>
                  <View style={[styles.mockMilestoneIcon, { backgroundColor: colors.signalLight }]}>
                    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.signal} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <Polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                      <Polyline points="16 7 22 7 22 13" />
                    </Svg>
                  </View>
                  <Text style={styles.mockMilestoneLabel}>10 Workouts</Text>
                  <View style={styles.mockMilestoneLine} />
                </View>
                <View style={styles.mockMilestoneCard}>
                  <View style={[styles.mockMilestoneIcon, { backgroundColor: colors.apexLight }]}>
                    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.apex} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <Circle cx={12} cy={12} r={10} />
                      <Circle cx={12} cy={12} r={6} />
                      <Circle cx={12} cy={12} r={2} />
                    </Svg>
                  </View>
                  <Text style={styles.mockMilestoneLabel}>Form Grade A</Text>
                  <View style={styles.mockMilestoneLine} />
                </View>
              </View>
            )}
          </ProTeaser>
        );
      default:
        return null;
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* ── Title Row ── */}
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>{editMode ? 'Customize' : 'Progress'}</Text>
          {editMode ? (
            <Pressable
              style={editStyles.doneBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setEditMode(false);
                setShowGallery(false);
              }}
            >
              <Text style={editStyles.doneBtnText}>Done</Text>
            </Pressable>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                style={styles.shareBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setEditMode(true);
                }}
              >
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <Path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </Svg>
                <Text style={styles.shareBtnText}>Edit</Text>
              </Pressable>
              <Pressable style={styles.shareBtn}>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <Polyline points="16 6 12 2 8 6" />
                  <Line x1={12} y1={2} x2={12} y2={15} />
                </Svg>
                <Text style={styles.shareBtnText}>Share</Text>
              </Pressable>
            </View>
          )}
        </View>

        {editMode ? (
          <>
            {/* ── Edit Mode: Draggable widget cards ── */}
            <DraggableFlatList
              data={visibleSections}
              keyExtractor={(item) => item.id}
              renderItem={renderEditableItem}
              onDragEnd={({ data }) => reorderSections(data)}
              scrollEnabled={false}
              containerStyle={{ overflow: 'visible' }}
            />

            {/* ── Add Widget button ── */}
            {hiddenSections.length > 0 && (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowGallery(true);
                }}
                style={editStyles.addWidgetBtn}
              >
                <Ionicons name="add-circle" size={20} color="#fff" />
                <Text style={editStyles.addWidgetBtnText}>Add Widget</Text>
              </Pressable>
            )}

            {/* ── Reset ── */}
            <Pressable onPress={resetSections} style={editStyles.resetBtn}>
              <Text style={editStyles.resetBtnText}>Reset to Default</Text>
            </Pressable>

            {/* ── Add Widget Gallery Modal ── */}
            <Modal visible={showGallery} animationType="slide" transparent>
              <Pressable style={editStyles.galleryBackdrop} onPress={() => setShowGallery(false)}>
                <Pressable style={editStyles.gallerySheet} onPress={(e) => e.stopPropagation()}>
                  <View style={editStyles.galleryHandle} />
                  <Text style={editStyles.galleryTitle}>Add Widgets</Text>
                  <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
                    {hiddenSections.map(s => (
                      <Pressable
                        key={s.id}
                        style={editStyles.galleryCard}
                        onPress={() => {
                          handleAddSection(s.id);
                          // Auto-close if this was the last hidden section
                          if (hiddenSections.length <= 1) setShowGallery(false);
                        }}
                      >
                        <View style={editStyles.galleryCardIcon}>
                          <Ionicons
                            name={(SECTION_ICONS[s.id] || 'apps-outline') as any}
                            size={22}
                            color={colors.ink2}
                          />
                        </View>
                        <Text style={editStyles.galleryCardLabel}>{s.label}</Text>
                        {s.proOnly && (
                          <View style={editStyles.proBadge}>
                            <Text style={editStyles.proBadgeText}>PRO</Text>
                          </View>
                        )}
                        <View style={editStyles.galleryAddBadge}>
                          <Ionicons name="add" size={18} color="#fff" />
                        </View>
                      </Pressable>
                    ))}
                  </ScrollView>
                </Pressable>
              </Pressable>
            </Modal>
          </>
        ) : (
          <>
            {/* ── Normal Mode: Render visible sections ── */}
            {visibleSections.map(s => (
              <View key={s.id}>{renderSectionContent(s.id)}</View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },

  // Title row
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  screenTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -1 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1.5, borderColor: colors.borderDark, borderRadius: 12 },
  shareBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 12, color: colors.ink },

  // Hero Stat
  heroStat: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 28, alignItems: 'center', marginBottom: 20 },
  eyebrow: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 8 },
  heroVal: { fontFamily: fonts.displayBold, fontSize: 64, color: colors.apex, lineHeight: 68 },
  heroTagRow: { marginTop: 10, marginBottom: 6 },
  tagGain: { backgroundColor: colors.gainLight, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderColor: 'rgba(0,168,107,0.2)' },
  tagGainText: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: colors.gain },
  tagSignal: { backgroundColor: colors.signalLight, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderColor: 'rgba(26,79,255,0.2)' },
  tagSignalText: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: colors.signal },
  heroDate: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },

  // Stat Grid
  statGrid: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  statCard: { flex: 1, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center' },
  statCardLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginBottom: 4 },
  statCardVal: { fontFamily: fonts.display, fontSize: 24 },

  // Chart
  chartCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 20, marginBottom: 20 },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  chartTitle: { fontFamily: fonts.display700, fontSize: 16, color: colors.ink, marginBottom: 2 },
  chartSubtitle: { fontFamily: fonts.body, fontSize: 12, color: colors.ink3 },
  trendTag: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1 },
  trendTagUp: { backgroundColor: colors.gainLight, borderColor: 'rgba(0,168,107,0.2)' },
  trendTagDown: { backgroundColor: 'rgba(255,75,0,0.08)', borderColor: 'rgba(255,75,0,0.2)' },
  trendTagText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' },
  tagNeutral: { backgroundColor: colors.surface2, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: colors.border },
  tagNeutralText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 3, textTransform: 'uppercase', color: colors.ink3 },
  chartArea: { flexDirection: 'row', height: 180 },
  chartYLabels: { width: 32, justifyContent: 'space-between', paddingBottom: 20 },
  chartYLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 1, color: colors.ink3 },
  chartBars: { flex: 1 },
  chartXLabels: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 4 },
  chartXLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 1, color: colors.ink3 },

  // Heatmap
  heatmapRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  heatmapDayCol: { flex: 1, alignItems: 'center', gap: 6 },
  heatmapSquare: { width: '100%', aspectRatio: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  heatmapCount: { fontFamily: fonts.data, fontSize: 14, letterSpacing: 1 },
  heatmapDayLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3 },

  // Section Label
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12 },

  // Milestones
  milestoneItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, marginBottom: 6 },
  milestoneIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  milestoneIconText: { fontSize: 16 },
  milestoneContent: { flex: 1 },
  milestoneTitle: { fontFamily: fonts.display700, fontSize: 14, color: colors.ink },
  milestoneDate: { fontSize: 12, color: colors.ink3, marginTop: 2 },
  milestoneTag: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  milestoneTagText: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase' },
  tagGainBg: { backgroundColor: colors.gainLight, borderWidth: 1, borderColor: 'rgba(0,168,107,0.2)' },
  tagSignalBg: { backgroundColor: colors.signalLight, borderWidth: 1, borderColor: 'rgba(26,79,255,0.2)' },

  // Empty milestones
  emptyMilestones: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 24, alignItems: 'center' },
  emptyMilestonesTitle: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink, marginBottom: 6 },
  emptyMilestonesText: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3, textAlign: 'center', lineHeight: 20 },

  // Mock milestones (locked preview)
  mockMilestonesGrid: { flexDirection: 'row', gap: 10, padding: 20 },
  mockMilestoneCard: { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingVertical: 24, paddingHorizontal: 8 },
  mockMilestoneIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  mockMilestoneLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.ink3, textAlign: 'center', marginBottom: 10 },
  mockMilestoneLine: { width: '60%', height: 6, borderRadius: 3, backgroundColor: colors.surface2 },

});

/* ── Edit-mode styles ── */
const editStyles = StyleSheet.create({
  // Done button (blue pill)
  doneBtn: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    backgroundColor: colors.signal,
    borderRadius: 20,
  },
  doneBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 14,
    color: '#fff',
    letterSpacing: 0.5,
  },

  // Widget card (shows actual widget content in edit mode)
  widgetCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    marginBottom: 12,
    marginHorizontal: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
    overflow: 'visible',
  },
  widgetCardDragging: {
    shadowOpacity: 0.15,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    borderColor: colors.apex,
    elevation: 10,
  },
  widgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
  },
  widgetLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 3,
    textTransform: 'uppercase',
    color: colors.ink3,
  },
  widgetContent: {
    overflow: 'hidden',
    borderRadius: 12,
  },
  dragAffordance: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  dragPill: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
  },

  // Remove badge (red minus, top-left)
  removeBadge: {
    position: 'absolute',
    top: -8,
    left: -8,
    zIndex: 10,
  },
  removeBadgeInner: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF3B30',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },

  // Pro badge
  proBadge: {
    backgroundColor: colors.apexLight,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  proBadgeText: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 2,
    color: colors.apex,
    textTransform: 'uppercase',
  },

  // Add Widget button
  addWidgetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.gain,
    borderRadius: 20,
    paddingVertical: 14,
    marginTop: 8,
    marginHorizontal: 4,
    shadowColor: colors.gain,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  addWidgetBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 14,
    color: '#fff',
    letterSpacing: 0.5,
  },

  // Gallery modal
  galleryBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  gallerySheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingBottom: 40,
    maxHeight: Dimensions.get('window').height * 0.6,
  },
  galleryHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  galleryTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.ink,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  galleryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  galleryCardIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  galleryCardLabel: {
    flex: 1,
    fontFamily: fonts.display700,
    fontSize: 15,
    color: colors.ink,
  },
  galleryAddBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.gain,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    shadowColor: colors.gain,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },

  // Reset
  resetBtn: {
    alignItems: 'center',
    marginTop: 24,
    paddingVertical: 12,
  },
  resetBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 14,
    color: colors.ink3,
  },
});
