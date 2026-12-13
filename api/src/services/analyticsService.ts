import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import {
  focusSessions,
  subjects,
  tasks,
  userSettings,
  type FocusSessionRow,
  type SubjectRow,
  type TaskRow,
} from '../db/schema.js';

export type AnalyticsPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseAnchorDate(dateStr?: string): Date {
  if (!dateStr) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
}

function addUtcDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function getPeriodRange(period: AnalyticsPeriod, anchorDate: Date) {
  const year = anchorDate.getUTCFullYear();
  const month = anchorDate.getUTCMonth();
  const day = anchorDate.getUTCDate();

  if (period === 'daily') {
    const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));
    return { start, end };
  }

  if (period === 'weekly') {
    const weekday = anchorDate.getUTCDay(); // 0=Sun..6=Sat
    const diffToMon = weekday === 0 ? -6 : 1 - weekday;
    const start = addUtcDays(anchorDate, diffToMon);
    const end = new Date(addUtcDays(start, 6).getTime() + 86_399_999);
    return { start, end };
  }

  if (period === 'monthly') {
    const start = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999));
    return { start, end };
  }

  const start = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
  return { start, end };
}

export function buildAnalyticsSummary(params: {
  period: AnalyticsPeriod;
  dateStr?: string;
  dailyGoalMin: number;
  allSessions: FocusSessionRow[];
  allTasks: TaskRow[];
  allSubjects: SubjectRow[];
}) {
  const anchor = parseAnchorDate(params.dateStr);
  const { start, end } = getPeriodRange(params.period, anchor);

  const periodSessions = params.allSessions.filter(
    (s) => s.startedAt >= start && s.startedAt <= end
  );
  const totalFocusSeconds = periodSessions.reduce((acc, s) => acc + s.actualSeconds, 0);
  const totalFocusMinutes = Math.round(totalFocusSeconds / 60);

  const tasksCompleted = params.allTasks.filter(
    (t) => t.isCompleted && t.completedAt && t.completedAt >= start && t.completedAt <= end
  ).length;

  // Group all sessions by day for streak & heatmap & daily goal hit rate
  const secondsByDay = new Map<string, number>();
  for (const session of params.allSessions) {
    const key = toUtcDateKey(session.startedAt);
    secondsByDay.set(key, (secondsByDay.get(key) ?? 0) + session.actualSeconds);
  }

  // Current streak ending today or yesterday
  const todayKey = toUtcDateKey(new Date());
  let streakCursor = parseAnchorDate(todayKey);
  if ((secondsByDay.get(toUtcDateKey(streakCursor)) ?? 0) === 0) {
    streakCursor = addUtcDays(streakCursor, -1);
  }
  let currentStreakDays = 0;
  while ((secondsByDay.get(toUtcDateKey(streakCursor)) ?? 0) > 0) {
    currentStreakDays += 1;
    streakCursor = addUtcDays(streakCursor, -1);
  }

  // Daily goal hit rate across days in selected range up to today
  const effectiveEnd = end.getTime() > Date.now() ? new Date() : end;
  let totalDaysInSpan = 0;
  let goalHitDays = 0;
  let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  while (cursor <= effectiveEnd) {
    totalDaysInSpan += 1;
    const mins = (secondsByDay.get(toUtcDateKey(cursor)) ?? 0) / 60;
    if (mins >= params.dailyGoalMin) {
      goalHitDays += 1;
    }
    cursor = addUtcDays(cursor, 1);
  }
  const dailyGoalHitRatePct =
    totalDaysInSpan > 0 ? Math.round((goalHitDays / totalDaysInSpan) * 100) : 0;

  // Subject breakdown
  const subjectMap = new Map(params.allSubjects.map((s) => [s.id, s]));
  const subjectTotals = new Map<string, number>();
  for (const session of periodSessions) {
    subjectTotals.set(
      session.subjectId,
      (subjectTotals.get(session.subjectId) ?? 0) + session.actualSeconds
    );
  }
  const subjectBreakdown = Array.from(subjectTotals.entries())
    .map(([subjectId, seconds]) => {
      const subj = subjectMap.get(subjectId);
      return {
        subjectId,
        name: subj?.name ?? 'Unknown',
        colorHex: subj?.colorHex ?? '#64748B',
        totalSeconds: seconds,
        percentage:
          totalFocusSeconds > 0
            ? Math.round((seconds / totalFocusSeconds) * 100)
            : 0,
      };
    })
    .sort((a, b) => b.totalSeconds - a.totalSeconds);

  // Period series
  let series: Array<{ label: string; minutes: number; key: string }> = [];
  if (params.period === 'daily') {
    const hourly = Array.from({ length: 24 }, (_, hour) => ({
      key: String(hour).padStart(2, '0'),
      label: `${String(hour).padStart(2, '0')}:00`,
      minutes: 0,
    }));
    for (const s of periodSessions) {
      const h = s.startedAt.getUTCHours();
      const bucket = hourly[h];
      if (bucket) bucket.minutes += Math.round(s.actualSeconds / 60);
    }
    series = hourly;
  } else if (params.period === 'weekly') {
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    series = dayNames.map((label, idx) => {
      const d = addUtcDays(start, idx);
      const key = toUtcDateKey(d);
      return {
        key,
        label,
        minutes: Math.round((secondsByDay.get(key) ?? 0) / 60),
      };
    });
  } else if (params.period === 'monthly') {
    const daysInMonth = end.getUTCDate();
    series = Array.from({ length: daysInMonth }, (_, idx) => {
      const d = addUtcDays(start, idx);
      const key = toUtcDateKey(d);
      return {
        key,
        label: String(idx + 1),
        minutes: Math.round((secondsByDay.get(key) ?? 0) / 60),
      };
    });
  } else {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const totals = new Array<number>(12).fill(0);
    for (const s of periodSessions) {
      const m = s.startedAt.getUTCMonth();
      totals[m] = (totals[m] ?? 0) + s.actualSeconds;
    }
    series = months.map((label, idx) => ({
      key: `${start.getUTCFullYear()}-${String(idx + 1).padStart(2, '0')}`,
      label,
      minutes: Math.round((totals[idx] ?? 0) / 60),
    }));
  }

  return {
    period: params.period,
    date: toUtcDateKey(anchor),
    range: {
      start: start.toISOString(),
      end: end.toISOString(),
    },
    kpis: {
      totalFocusSeconds,
      totalFocusMinutes,
      sessionsCount: periodSessions.length,
      currentStreakDays,
      tasksCompleted,
      dailyGoalHitRatePct,
      dailyGoalMin: params.dailyGoalMin,
    },
    series,
    subjectBreakdown,
  };
}

export async function getAnalyticsSummary(
  db: Database,
  options: { period: AnalyticsPeriod; date?: string; userId: string }
) {
  const [allSessions, allTasks, allSubjects, settingsRows] = await Promise.all([
    db
      .select()
      .from(focusSessions)
      .where(
        and(eq(focusSessions.userId, options.userId), isNull(focusSessions.deletedAt))
      ),
    db
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, options.userId), isNull(tasks.deletedAt))),
    db
      .select()
      .from(subjects)
      .where(and(eq(subjects.userId, options.userId), isNull(subjects.deletedAt))),
    db.select().from(userSettings).where(eq(userSettings.userId, options.userId)),
  ]);

  const dailyGoalMin = settingsRows[0]?.dailyGoalMin ?? 120;

  return buildAnalyticsSummary({
    period: options.period,
    dateStr: options.date,
    dailyGoalMin,
    allSessions,
    allTasks,
    allSubjects,
  });
}
