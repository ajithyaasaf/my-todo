import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { BarChart, LineChart, PieChart } from 'react-native-gifted-charts';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Target,
} from 'lucide-react-native';
import { HeatmapGrid } from '../../components/analytics/HeatmapGrid';
import { useThemePalette } from '../../hooks/useThemePalette';
import { useAppStore } from '../../store/useAppStore';
import {
  computeAnalyticsSnapshot,
  shiftAnchorDate,
  type AnalyticsPeriod,
} from '../../utils/analytics';
import {
  formatMinutesLabel,
  formatSecondsShort,
  formatTimeOfDay,
  parseLocalDateKey,
  toLocalDateKey,
} from '../../utils/time';

const PERIODS: Array<{ key: AnalyticsPeriod; label: string }> = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

function formatChartPointTitle(period: AnalyticsPeriod, key: string): string {
  if (period === 'daily') {
    const hour = Number(key);
    const start = new Date(2026, 0, 1, hour, 0, 0);
    const end = new Date(2026, 0, 1, hour + 1, 0, 0);
    const fmt = (d: Date) =>
      d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return `${fmt(start)} – ${fmt(end)}`;
  }

  if (period === 'yearly') {
    const [yearStr, monthStr] = key.split('-');
    const d = new Date(Number(yearStr), Number(monthStr) - 1, 1);
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  const d = parseLocalDateKey(key);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export default function AnalyticsScreen() {
  const palette = useThemePalette();
  const [period, setPeriod] = useState<AnalyticsPeriod>('weekly');
  const lastTodayKeyRef = useRef(toLocalDateKey(Date.now()));
  const [anchorDateKey, setAnchorDateKey] = useState(() => lastTodayKeyRef.current);
  const [selectedSubjectIdx, setSelectedSubjectIdx] = useState<number | null>(null);
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);

  const focusSessions = useAppStore((s) => s.focusSessions);
  const tasks = useAppStore((s) => s.tasks);
  const subjects = useAppStore((s) => s.subjects);
  const settings = useAppStore((s) => s.settings);
  const reconcileOnForeground = useAppStore((s) => s.reconcileOnForeground);

  useFocusEffect(
    useCallback(() => {
      void reconcileOnForeground();
      const currentTodayKey = toLocalDateKey(Date.now());
      if (currentTodayKey !== lastTodayKeyRef.current) {
        const previousTodayKey = lastTodayKeyRef.current;
        lastTodayKeyRef.current = currentTodayKey;
        setAnchorDateKey((cur) => (cur === previousTodayKey ? currentTodayKey : cur));
      }
    }, [reconcileOnForeground])
  );

  const snapshot = useMemo(
    () =>
      computeAnalyticsSnapshot({
        period,
        anchorDateKey,
        dailyGoalMin: settings.dailyGoalMin,
        sessions: focusSessions,
        tasks,
        subjects,
      }),
    [period, anchorDateKey, settings.dailyGoalMin, focusSessions, tasks, subjects]
  );

  const chartWidth = Math.max(240, Dimensions.get('window').width - 96);

  const maxSeriesMinutes = useMemo(() => {
    const dataMax = snapshot.series.reduce(
      (max, p) => Math.max(max, p.minutes),
      0
    );
    const goalFloor = period === 'weekly' ? snapshot.dailyGoalMin : 0;
    const rawMax = Math.max(30, dataMax, goalFloor);
    return Math.ceil(rawMax / 30) * 30;
  }, [snapshot.series, snapshot.dailyGoalMin, period]);

  const barData = useMemo(
    () =>
      snapshot.series.map((p, idx) => {
        const isSelected = selectedPointIdx === idx;
        const meetsGoal = p.minutes >= snapshot.dailyGoalMin && period === 'weekly';
        return {
          value: p.minutes,
          label: p.label,
          frontColor: isSelected
            ? palette.warning
            : meetsGoal
            ? palette.accent
            : '#6366F1',
          gradientColor: isSelected ? '#FBBF24' : '#38BDF8',
          showGradient: p.minutes > 0,
          onPress: () =>
            setSelectedPointIdx((prev) => (prev === idx ? null : idx)),
        };
      }),
    [snapshot.series, snapshot.dailyGoalMin, period, palette.accent, palette.warning, selectedPointIdx]
  );

  const selectedPoint =
    selectedPointIdx !== null ? snapshot.series[selectedPointIdx] ?? null : null;

  const lineData = useMemo(
    () =>
      snapshot.series.map((p) => ({
        value: p.minutes,
        label: p.label,
      })),
    [snapshot.series]
  );

  const pieData = useMemo(
    () =>
      snapshot.subjectBreakdown.map((slice, idx) => ({
        value: Math.max(1, slice.totalSeconds),
        color: slice.colorHex,
        focused: selectedSubjectIdx === idx,
        text: `${slice.percentage}%`,
        onPress: () =>
          setSelectedSubjectIdx((prev) => (prev === idx ? null : idx)),
      })),
    [snapshot.subjectBreakdown, selectedSubjectIdx]
  );

  const focusedSlice =
    selectedSubjectIdx !== null
      ? snapshot.subjectBreakdown[selectedSubjectIdx] ?? null
      : null;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: palette.canvas }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.pageTitle, { color: palette.textPrimary }]}>
          Study Analytics
        </Text>

        {/* Segmented Period Switcher */}
        <View
          style={[
            styles.segmentRow,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          {PERIODS.map((item) => {
            const active = period === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  setPeriod(item.key);
                  setSelectedSubjectIdx(null);
                  setSelectedPointIdx(null);
                }}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: palette.accent },
                ]}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: active ? '#FFFFFF' : palette.textSecondary,
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Date Navigator */}
        <View style={styles.dateNavRow}>
          <Pressable
            onPress={() => {
              setSelectedPointIdx(null);
              setAnchorDateKey((cur) => shiftAnchorDate(period, cur, -1));
            }}
            style={[
              styles.navArrow,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <ChevronLeft size={18} color={palette.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => {
              setSelectedPointIdx(null);
              setAnchorDateKey(toLocalDateKey(Date.now()));
            }}
            style={styles.dateTitleWrap}
          >
            <Text style={[styles.dateTitle, { color: palette.textPrimary }]}>
              {snapshot.periodLabel}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setSelectedPointIdx(null);
              setAnchorDateKey((cur) => shiftAnchorDate(period, cur, 1));
            }}
            style={[
              styles.navArrow,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <ChevronRight size={18} color={palette.textPrimary} />
          </Pressable>
        </View>

        {/* Top 4 KPI Summary Cards */}
        <View style={styles.kpiGrid}>
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.kpiTop}>
              <Clock size={15} color={palette.accent} />
              <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>
                Focus Time
              </Text>
            </View>
            <Text style={[styles.kpiValue, { color: palette.textPrimary }]}>
              {formatMinutesLabel(snapshot.totalFocusMinutes)}
            </Text>
          </View>

          <View
            style={[
              styles.kpiCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.kpiTop}>
              <Flame size={15} color={palette.warning} />
              <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>
                Streak
              </Text>
            </View>
            <Text style={[styles.kpiValue, { color: palette.textPrimary }]}>
              {snapshot.currentStreakDays}{' '}
              {snapshot.currentStreakDays === 1 ? 'Day' : 'Days'}
            </Text>
          </View>

          <View
            style={[
              styles.kpiCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.kpiTop}>
              <CheckCircle2 size={15} color={palette.success} />
              <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>
                Tasks Done
              </Text>
            </View>
            <Text style={[styles.kpiValue, { color: palette.textPrimary }]}>
              {snapshot.tasksCompleted}
            </Text>
          </View>

          <View
            style={[
              styles.kpiCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.kpiTop}>
              <Target size={15} color="#0EA5E9" />
              <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>
                Goal Hit
              </Text>
            </View>
            <Text style={[styles.kpiValue, { color: palette.textPrimary }]}>
              {snapshot.dailyGoalHitRatePct}%
            </Text>
          </View>
        </View>

        {/* Period-Specific Main Chart */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
              {period === 'daily'
                ? 'Hourly Study Breakdown (min)'
                : period === 'weekly'
                ? 'Weekly Focus Minutes'
                : period === 'monthly'
                ? 'Monthly Daily Trend'
                : 'Yearly Monthly Totals (min)'}
            </Text>
            {period === 'monthly' && (
              <View
                style={[
                  styles.calloutPill,
                  { backgroundColor: palette.accentSoft },
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: palette.accentText,
                  }}
                >
                  Avg {formatMinutesLabel(snapshot.dailyAverageMinutes)}/day
                </Text>
              </View>
            )}
            {period === 'weekly' && (
              <Text style={{ fontSize: 11, fontWeight: '600', color: palette.textMuted }}>
                Goal: {formatMinutesLabel(snapshot.dailyGoalMin)}
              </Text>
            )}
          </View>

          {period === 'monthly' ? (
            <LineChart
              key={`line-${period}-${anchorDateKey}-${snapshot.totalFocusSeconds}`}
              data={lineData}
              width={chartWidth}
              height={175}
              maxValue={maxSeriesMinutes}
              noOfSections={3}
              spacing={Math.max(10, Math.floor(chartWidth / Math.max(12, lineData.length)))}
              initialSpacing={8}
              color={palette.accent}
              thickness={2.5}
              areaChart
              startFillColor={`${palette.accent}55`}
              endFillColor={`${palette.accent}05`}
              hideDataPoints={lineData.length > 16}
              dataPointsColor={palette.accent}
              yAxisTextStyle={{ color: palette.textMuted, fontSize: 10 }}
              xAxisLabelTextStyle={{ color: palette.textMuted, fontSize: 10 }}
              yAxisThickness={0}
              xAxisColor={palette.border}
              rulesColor={palette.borderSubtle}
              pointerConfig={{
                pointerStripHeight: 160,
                pointerStripColor: palette.border,
                pointerStripWidth: 1.5,
                pointerColor: palette.accent,
                radius: 5,
                pointerLabelWidth: 135,
                pointerLabelHeight: 46,
                activatePointersOnLongPress: false,
                autoAdjustPointerLabelPosition: true,
                pointerLabelComponent: (items: Array<{ value?: number; label?: string }>, _sec: unknown, pointerIndex: number) => {
                  const pt = snapshot.series[pointerIndex];
                  const mins = items[0]?.value ?? pt?.minutes ?? 0;
                  const title = pt ? formatChartPointTitle('monthly', pt.key) : '';
                  return (
                    <View
                      style={{
                        backgroundColor: palette.cardElevated,
                        borderColor: palette.border,
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: palette.textPrimary }}>
                        {title}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: palette.accentText }}>
                        {formatMinutesLabel(mins)}
                      </Text>
                    </View>
                  );
                },
              }}
              isAnimated
            />
          ) : (
            <>
              <BarChart
                key={`bar-${period}-${anchorDateKey}-${snapshot.totalFocusSeconds}`}
                data={barData}
                width={chartWidth}
                height={175}
                maxValue={maxSeriesMinutes}
                noOfSections={3}
                barWidth={
                  period === 'weekly' ? 24 : period === 'yearly' ? 16 : 8
                }
                spacing={
                  period === 'weekly' ? 18 : period === 'yearly' ? 10 : 5
                }
                initialSpacing={period === 'weekly' ? 12 : 6}
                barBorderRadius={5}
                frontColor={palette.accent}
                yAxisTextStyle={{ color: palette.textMuted, fontSize: 10 }}
                xAxisLabelTextStyle={{
                  color: palette.textMuted,
                  fontSize: 10,
                  width: period === 'daily' ? 24 : 30,
                }}
                yAxisThickness={0}
                xAxisColor={palette.border}
                rulesColor={palette.borderSubtle}
                showReferenceLine1={period === 'weekly'}
                referenceLine1Position={snapshot.dailyGoalMin}
                referenceLine1Config={{
                  color: palette.warning,
                  thickness: 1.5,
                  dashWidth: 5,
                  dashGap: 4,
                }}
                isAnimated
              />

              <View
                style={[
                  styles.calloutPill,
                  {
                    marginTop: 10,
                    alignSelf: 'flex-start',
                    backgroundColor: selectedPoint
                      ? palette.accentSoft
                      : palette.cardElevated,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: selectedPoint
                      ? palette.accentText
                      : palette.textMuted,
                  }}
                >
                  {selectedPoint
                    ? `${formatChartPointTitle(period, selectedPoint.key)} • ${formatMinutesLabel(selectedPoint.minutes)} (${selectedPoint.minutes} min)`
                    : 'Tap any bar to see exact focus time'}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Daily Chronological Sessions List */}
        {period === 'daily' && (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text
              style={[
                styles.cardTitle,
                { color: palette.textPrimary, marginBottom: 10 },
              ]}
            >
              Completed Sessions ({snapshot.dailySessions.length})
            </Text>
            {snapshot.dailySessions.length === 0 ? (
              <Text style={{ fontSize: 13, color: palette.textMuted }}>
                No focus sessions logged on this day.
              </Text>
            ) : (
              snapshot.dailySessions.map((sess) => (
                <View
                  key={sess.id}
                  style={[
                    styles.sessionRow,
                    { borderColor: palette.borderSubtle },
                  ]}
                >
                  <View
                    style={[
                      styles.sessionDot,
                      { backgroundColor: sess.subjectColor },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: '600',
                        color: palette.textPrimary,
                      }}
                    >
                      {sess.taskTitle ?? sess.subjectName}
                    </Text>
                    <Text style={{ fontSize: 12, color: palette.textMuted }}>
                      {sess.subjectName} • {formatTimeOfDay(sess.startedAt)} –{' '}
                      {formatTimeOfDay(sess.endedAt)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: palette.accent,
                    }}
                  >
                    {formatSecondsShort(sess.actualSeconds)}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}

        {/* Yearly 365-Day Contribution Heatmap */}
        {period === 'yearly' && (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text
              style={[
                styles.cardTitle,
                { color: palette.textPrimary, marginBottom: 12 },
              ]}
            >
              365-Day Study Heatmap
            </Text>
            <HeatmapGrid cells={snapshot.heatmapCells} palette={palette} />
          </View>
        )}

        {/* Subject Breakdown Donut + Legend */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Text
            style={[
              styles.cardTitle,
              { color: palette.textPrimary, marginBottom: 14 },
            ]}
          >
            Subject Breakdown
          </Text>

          {snapshot.subjectBreakdown.length === 0 ? (
            <Text style={{ fontSize: 13, color: palette.textMuted }}>
              Complete a focus session or seed sample data in Settings to view
              subject distribution.
            </Text>
          ) : (
            <View style={styles.donutContainer}>
              <PieChart
                data={pieData}
                donut
                radius={72}
                innerRadius={44}
                innerCircleColor={palette.card}
                sectionAutoFocus
                centerLabelComponent={() => (
                  <View style={{ alignItems: 'center' }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: '800',
                        color: palette.textPrimary,
                      }}
                    >
                      {focusedSlice
                        ? `${focusedSlice.percentage}%`
                        : formatMinutesLabel(snapshot.totalFocusMinutes)}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 10,
                        color: palette.textMuted,
                        maxWidth: 74,
                      }}
                    >
                      {focusedSlice ? focusedSlice.name : 'Total'}
                    </Text>
                  </View>
                )}
              />

              <View style={styles.legendList}>
                {snapshot.subjectBreakdown.map((slice, idx) => {
                  const isFocused = selectedSubjectIdx === idx;
                  return (
                    <Pressable
                      key={slice.subjectId}
                      onPress={() =>
                        setSelectedSubjectIdx((prev) =>
                          prev === idx ? null : idx
                        )
                      }
                      style={[
                        styles.legendItem,
                        isFocused && { backgroundColor: palette.cardElevated },
                      ]}
                    >
                      <View style={styles.legendLeft}>
                        <View
                          style={[
                            styles.legendDot,
                            { backgroundColor: slice.colorHex },
                          ]}
                        />
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 13,
                            fontWeight: '600',
                            color: palette.textPrimary,
                            flexShrink: 1,
                          }}
                        >
                          {slice.name}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: palette.textSecondary,
                        }}
                      >
                        {slice.totalHours}h ({slice.percentage}%)
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 14,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  segmentRow: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  dateNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navArrow: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTitleWrap: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  dateTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.5%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  calloutPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  sessionDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  donutContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  legendList: {
    flex: 1,
    gap: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 6,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 999,
  },
});
