import type {
  FocusSessionRecord,
  SubjectRecord,
  TaskRecord,
} from '../db/schema';
import { addDaysLocal, parseLocalDateKey, toLocalDateKey } from './time';

export type AnalyticsPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface PeriodBarPoint {
  key: string;
  label: string;
  minutes: number;
}

export interface HeatmapCell {
  dateKey: string;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
  weekIndex: number;
  dayOfWeek: number; // 0=Mon .. 6=Sun
}

export interface SubjectSlice {
  subjectId: string;
  name: string;
  colorHex: string;
  totalSeconds: number;
  totalHours: number;
  percentage: number;
}

export interface DailySessionItem {
  id: string;
  subjectName: string;
  subjectColor: string;
  taskTitle: string | null;
  startedAt: number;
  endedAt: number;
  actualSeconds: number;
  mode: 'countdown' | 'stopwatch';
}

export interface AnalyticsSnapshot {
  period: AnalyticsPeriod;
  anchorDateKey: string;
  periodLabel: string;
  totalFocusSeconds: number;
  totalFocusMinutes: number;
  currentStreakDays: number;
  tasksCompleted: number;
  dailyGoalHitRatePct: number;
  dailyGoalMin: number;
  dailyAverageMinutes: number;
  series: PeriodBarPoint[];
  dailySessions: DailySessionItem[];
  subjectBreakdown: SubjectSlice[];
  heatmapCells: HeatmapCell[];
}

export function getPeriodBounds(period: AnalyticsPeriod, anchorDateKey: string) {
  const anchor = parseLocalDateKey(anchorDateKey);
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const day = anchor.getDate();

  if (period === 'daily') {
    const start = new Date(year, month, day, 0, 0, 0, 0);
    const end = new Date(year, month, day, 23, 59, 59, 999);
    return { start, end };
  }

  if (period === 'weekly') {
    const weekday = anchor.getDay(); // 0=Sun..6=Sat
    const diffToMon = weekday === 0 ? -6 : 1 - weekday;
    const start = addDaysLocal(anchor, diffToMon);
    start.setHours(0, 0, 0, 0);
    const end = addDaysLocal(start, 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  if (period === 'monthly') {
    const start = new Date(year, month, 1, 0, 0, 0, 0);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }

  const start = new Date(year, 0, 1, 0, 0, 0, 0);
  const end = new Date(year, 11, 31, 23, 59, 59, 999);
  return { start, end };
}

export function shiftAnchorDate(
  period: AnalyticsPeriod,
  anchorDateKey: string,
  direction: -1 | 1
): string {
  const d = parseLocalDateKey(anchorDateKey);
  if (period === 'daily') {
    return toLocalDateKey(addDaysLocal(d, direction));
  }
  if (period === 'weekly') {
    return toLocalDateKey(addDaysLocal(d, direction * 7));
  }
  if (period === 'monthly') {
    d.setMonth(d.getMonth() + direction);
    return toLocalDateKey(d);
  }
  d.setFullYear(d.getFullYear() + direction);
  return toLocalDateKey(d);
}

export function formatPeriodTitle(
  period: AnalyticsPeriod,
  anchorDateKey: string,
  todayDateKey: string = toLocalDateKey(new Date())
): string {
  const { start, end } = getPeriodBounds(period, anchorDateKey);

  if (period === 'daily') {
    if (anchorDateKey === todayDateKey) return 'Today';
    return start.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  if (period === 'weekly') {
    const sameMonth = start.getMonth() === end.getMonth();
    const startLabel = start.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    const endLabel = sameMonth
      ? String(end.getDate())
      : end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${startLabel} – ${endLabel}`;
  }

  if (period === 'monthly') {
    return start.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }

  return String(start.getFullYear());
}

export function computeHeatmapIntensity(
  minutes: number,
  dailyGoalMin: number
): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  const ratio = minutes / Math.max(15, dailyGoalMin);
  if (ratio < 0.35) return 1;
  if (ratio < 0.7) return 2;
  if (ratio < 1.0) return 3;
  return 4;
}

export function computeAnalyticsSnapshot(params: {
  period: AnalyticsPeriod;
  anchorDateKey: string;
  dailyGoalMin: number;
  sessions: FocusSessionRecord[];
  tasks: TaskRecord[];
  subjects: SubjectRecord[];
  nowMs?: number;
}): AnalyticsSnapshot {
  const now = new Date(params.nowMs ?? Date.now());
  const todayKey = toLocalDateKey(now);
  const { start, end } = getPeriodBounds(params.period, params.anchorDateKey);
  const startMs = start.getTime();
  const endMs = end.getTime();

  const activeSessions = params.sessions.filter((s) => !s.deletedAt);
  const activeTasks = params.tasks.filter((t) => !t.deletedAt);
  const subjectMap = new Map(params.subjects.map((s) => [s.id, s]));
  const taskMap = new Map(params.tasks.map((t) => [t.id, t]));

  const periodSessions = activeSessions.filter(
    (s) => s.startedAt >= startMs && s.startedAt <= endMs
  );

  const totalFocusSeconds = periodSessions.reduce(
    (sum, s) => sum + s.actualSeconds,
    0
  );
  const totalFocusMinutes = Math.round(totalFocusSeconds / 60);

  // Aggregate all sessions by local YYYY-MM-DD
  const secondsByDay = new Map<string, number>();
  for (const s of activeSessions) {
    const key = toLocalDateKey(s.startedAt);
    secondsByDay.set(key, (secondsByDay.get(key) ?? 0) + s.actualSeconds);
  }

  // Current streak (consecutive days with > 0 focus ending today or yesterday)
  let streakCursor = parseLocalDateKey(todayKey);
  if ((secondsByDay.get(toLocalDateKey(streakCursor)) ?? 0) === 0) {
    streakCursor = addDaysLocal(streakCursor, -1);
  }
  let currentStreakDays = 0;
  while ((secondsByDay.get(toLocalDateKey(streakCursor)) ?? 0) > 0) {
    currentStreakDays += 1;
    streakCursor = addDaysLocal(streakCursor, -1);
  }

  // Tasks completed in selected period
  const tasksCompleted = activeTasks.filter((t) => {
    if (!t.isCompleted || !t.completedAt) return false;
    const completedMs = Date.parse(t.completedAt);
    return !Number.isNaN(completedMs) && completedMs >= startMs && completedMs <= endMs;
  }).length;

  // Daily goal hit rate across days in selected period (up to today)
  const effectiveEnd = new Date(Math.min(endMs, now.getTime()));
  let daysCounted = 0;
  let goalHitDays = 0;
  let dayCursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (dayCursor <= effectiveEnd) {
    daysCounted += 1;
    const mins = (secondsByDay.get(toLocalDateKey(dayCursor)) ?? 0) / 60;
    if (mins >= params.dailyGoalMin) {
      goalHitDays += 1;
    }
    dayCursor = addDaysLocal(dayCursor, 1);
  }
  const dailyGoalHitRatePct =
    daysCounted > 0 ? Math.round((goalHitDays / daysCounted) * 100) : 0;

  const dailyAverageMinutes =
    daysCounted > 0 ? Math.round(totalFocusMinutes / daysCounted) : 0;

  // Period chart series
  let series: PeriodBarPoint[] = [];
  if (params.period === 'daily') {
    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      key: String(hour).padStart(2, '0'),
      label: hour % 4 === 0 ? `${hour}h` : '',
      minutes: 0,
    }));
    for (const s of periodSessions) {
      const hour = new Date(s.startedAt).getHours();
      const bucket = buckets[hour];
      if (bucket) {
        bucket.minutes += Math.round(s.actualSeconds / 60);
      }
    }
    series = buckets;
  } else if (params.period === 'weekly') {
    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    series = dayLabels.map((label, idx) => {
      const d = addDaysLocal(start, idx);
      const key = toLocalDateKey(d);
      return {
        key,
        label,
        minutes: Math.round((secondsByDay.get(key) ?? 0) / 60),
      };
    });
  } else if (params.period === 'monthly') {
    const totalDays = end.getDate();
    series = Array.from({ length: totalDays }, (_, idx) => {
      const d = addDaysLocal(start, idx);
      const key = toLocalDateKey(d);
      const dayNum = idx + 1;
      return {
        key,
        label: dayNum === 1 || dayNum % 5 === 0 || dayNum === totalDays ? String(dayNum) : '',
        minutes: Math.round((secondsByDay.get(key) ?? 0) / 60),
      };
    });
  } else {
    const monthLabels = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const monthSeconds = new Array<number>(12).fill(0);
    for (const s of periodSessions) {
      const m = new Date(s.startedAt).getMonth();
      monthSeconds[m] = (monthSeconds[m] ?? 0) + s.actualSeconds;
    }
    series = monthLabels.map((label, idx) => ({
      key: `${start.getFullYear()}-${String(idx + 1).padStart(2, '0')}`,
      label,
      minutes: Math.round((monthSeconds[idx] ?? 0) / 60),
    }));
  }

  // Chronological daily session list (newest first)
  const dailySessions: DailySessionItem[] = periodSessions
    .slice()
    .sort((a, b) => b.startedAt - a.startedAt)
    .map((s) => {
      const subj = subjectMap.get(s.subjectId);
      const task = s.taskId ? taskMap.get(s.taskId) : undefined;
      return {
        id: s.id,
        subjectName: subj?.name ?? 'Study',
        subjectColor: subj?.colorHex ?? '#4F46E5',
        taskTitle: task?.title ?? null,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        actualSeconds: s.actualSeconds,
        mode: s.mode,
      };
    });

  // Subject breakdown
  const subjectTotals = new Map<string, number>();
  for (const s of periodSessions) {
    subjectTotals.set(
      s.subjectId,
      (subjectTotals.get(s.subjectId) ?? 0) + s.actualSeconds
    );
  }
  const subjectBreakdown: SubjectSlice[] = Array.from(subjectTotals.entries())
    .map(([subjectId, seconds]) => {
      const subj = subjectMap.get(subjectId);
      return {
        subjectId,
        name: subj?.name ?? 'Study',
        colorHex: subj?.colorHex ?? '#64748B',
        totalSeconds: seconds,
        totalHours: Number((seconds / 3600).toFixed(1)),
        percentage:
          totalFocusSeconds > 0
            ? Math.round((seconds / totalFocusSeconds) * 100)
            : 0,
      };
    })
    .sort((a, b) => b.totalSeconds - a.totalSeconds);

  // 365-day heatmap grid ending on Dec 31 of selected year (or today if current year)
  const isCurrentYear = start.getFullYear() === now.getFullYear();
  const heatmapEnd = isCurrentYear
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
    : new Date(start.getFullYear(), 11, 31);
  const heatmapStartRaw = addDaysLocal(heatmapEnd, -364);
  const weekdayStart = heatmapStartRaw.getDay(); // 0=Sun..6=Sat
  const diffToMon = weekdayStart === 0 ? -6 : 1 - weekdayStart;
  const gridStart = addDaysLocal(heatmapStartRaw, diffToMon);

  const heatmapCells: HeatmapCell[] = [];
  let gridCursor = new Date(gridStart.getTime());
  let idx = 0;
  while (gridCursor <= heatmapEnd) {
    const key = toLocalDateKey(gridCursor);
    const minutes = Math.round((secondsByDay.get(key) ?? 0) / 60);
    const jsDay = gridCursor.getDay();
    const dayOfWeek = jsDay === 0 ? 6 : jsDay - 1;
    const weekIndex = Math.floor(idx / 7);
    heatmapCells.push({
      dateKey: key,
      minutes,
      level: computeHeatmapIntensity(minutes, params.dailyGoalMin),
      weekIndex,
      dayOfWeek,
    });
    gridCursor = addDaysLocal(gridCursor, 1);
    idx += 1;
  }

  return {
    period: params.period,
    anchorDateKey: params.anchorDateKey,
    periodLabel: formatPeriodTitle(params.period, params.anchorDateKey, todayKey),
    totalFocusSeconds,
    totalFocusMinutes,
    currentStreakDays,
    tasksCompleted,
    dailyGoalHitRatePct,
    dailyGoalMin: params.dailyGoalMin,
    dailyAverageMinutes,
    series,
    dailySessions,
    subjectBreakdown,
    heatmapCells,
  };
}
