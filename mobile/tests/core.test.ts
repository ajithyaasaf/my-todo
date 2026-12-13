import { describe, expect, it } from 'vitest';
import { formatNotificationText, getSoundOption, SOUND_OPTIONS } from '../src/constants/soundCatalog';
import { computeAnalyticsSnapshot } from '../src/utils/analytics';
import {
  applyExtendToTimer,
  applyPauseToTimer,
  applyResumeToTimer,
  computeTimerSnapshot,
  type ActiveTimerState,
} from '../src/utils/timerMath';
import { formatClock, formatMinutesLabel } from '../src/utils/time';

describe('FocusFlow timer math', () => {
  it('computes drift-free countdown across pause, resume, extend, and expiry', () => {
    const start = 1_700_000_000_000;
    let timer: ActiveTimerState = {
      id: 'current',
      mode: 'countdown',
      subjectId: 's1',
      taskId: 't1',
      plannedSeconds: 25 * 60,
      startedAt: start,
      targetEndTime: start + 25 * 60 * 1000,
      pausedAt: null,
      accumulatedPausedMs: 0,
      notificationId: 'notif-1',
      status: 'running',
    };

    // After 5 minutes
    const snap1 = computeTimerSnapshot(timer, start + 5 * 60 * 1000);
    expect(snap1.remainingSeconds).toBe(20 * 60);
    expect(snap1.elapsedSeconds).toBe(5 * 60);
    expect(snap1.isExpired).toBe(false);

    // Pause at +5m, wait 10 minutes
    timer = applyPauseToTimer(timer, start + 5 * 60 * 1000);
    const snapWhilePaused = computeTimerSnapshot(timer, start + 15 * 60 * 1000);
    expect(snapWhilePaused.remainingSeconds).toBe(20 * 60);
    expect(snapWhilePaused.isExpired).toBe(false);

    // Resume at +15m, check at +16m (should have 19m remaining)
    timer = applyResumeToTimer(timer, start + 15 * 60 * 1000);
    const snapAfterResume = computeTimerSnapshot(timer, start + 16 * 60 * 1000);
    expect(snapAfterResume.remainingSeconds).toBe(19 * 60);

    // Extend +5m at +16m (remaining becomes 24m)
    timer = applyExtendToTimer(timer, 5 * 60, start + 16 * 60 * 1000);
    const snapAfterExtend = computeTimerSnapshot(timer, start + 16 * 60 * 1000);
    expect(snapAfterExtend.remainingSeconds).toBe(24 * 60);

    // Backgrounded past targetEndTime -> expired
    const snapExpired = computeTimerSnapshot(timer, start + 60 * 60 * 1000);
    expect(snapExpired.isExpired).toBe(true);
    expect(snapExpired.remainingSeconds).toBe(0);
    expect(snapExpired.elapsedSeconds).toBe(30 * 60);
  });

  it('tracks stopwatch count-up excluding paused durations', () => {
    const start = 1_700_000_000_000;
    let timer: ActiveTimerState = {
      id: 'current',
      mode: 'stopwatch',
      subjectId: 's1',
      taskId: null,
      plannedSeconds: 60 * 60,
      startedAt: start,
      targetEndTime: null,
      pausedAt: null,
      accumulatedPausedMs: 0,
      notificationId: null,
      status: 'running',
    };

    timer = applyPauseToTimer(timer, start + 120_000);
    timer = applyResumeToTimer(timer, start + 300_000);
    const snap = computeTimerSnapshot(timer, start + 360_000);
    expect(snap.elapsedSeconds).toBe(180);
    expect(snap.isExpired).toBe(false);
  });
});

describe('Sound catalog & notification formatting', () => {
  it('contains all 5 required bundled sounds and channels', () => {
    expect(SOUND_OPTIONS.map((s) => s.fileName)).toEqual([
      'bell.wav',
      'chime.wav',
      'soft_ding.wav',
      'zen_gong.wav',
      'classic_alarm.wav',
    ]);
    expect(getSoundOption('zen_gong').channelId).toBe('focus-zen-gong');
    expect(getSoundOption('unknown').key).toBe('bell');
  });

  it('substitutes {duration} and {subject} template variables', () => {
    const text = formatNotificationText(
      'Finished {duration} on {subject}!',
      { durationMinutes: 45, subjectName: 'Coding' }
    );
    expect(text).toBe('Finished 45m on Coding!');
  });
});

describe('Local analytics & formatting', () => {
  it('computes daily, weekly, yearly analytics, streak, and heatmap', () => {
    const now = new Date(2026, 11, 13, 18, 0, 0).getTime();
    const day1 = new Date(2026, 11, 12, 10, 0, 0).getTime();
    const day2 = new Date(2026, 11, 13, 14, 0, 0).getTime();

    const subjects = [
      {
        id: 's1',
        userId: 'local-owner',
        name: 'Coding',
        colorHex: '#0EA5E9',
        icon: 'code',
        isDefault: true,
        createdAt: new Date(day1).toISOString(),
        updatedAt: new Date(day1).toISOString(),
        deletedAt: null,
        syncStatus: 'pending' as const,
      },
    ];

    const sessions = [
      {
        id: 'f1',
        userId: 'local-owner',
        taskId: null,
        subjectId: 's1',
        mode: 'countdown' as const,
        plannedMinutes: 60,
        actualSeconds: 3600,
        startedAt: day1,
        endedAt: day1 + 3600_000,
        status: 'completed' as const,
        note: null,
        createdAt: new Date(day1).toISOString(),
        updatedAt: new Date(day1).toISOString(),
        deletedAt: null,
        syncStatus: 'pending' as const,
      },
      {
        id: 'f2',
        userId: 'local-owner',
        taskId: null,
        subjectId: 's1',
        mode: 'countdown' as const,
        plannedMinutes: 60,
        actualSeconds: 3600,
        startedAt: day2,
        endedAt: day2 + 3600_000,
        status: 'completed' as const,
        note: null,
        createdAt: new Date(day2).toISOString(),
        updatedAt: new Date(day2).toISOString(),
        deletedAt: null,
        syncStatus: 'pending' as const,
      },
    ];

    const weekly = computeAnalyticsSnapshot({
      period: 'weekly',
      anchorDateKey: '2026-12-13',
      dailyGoalMin: 60,
      sessions,
      tasks: [],
      subjects,
      nowMs: now,
    });

    expect(weekly.totalFocusMinutes).toBe(120);
    expect(weekly.currentStreakDays).toBe(2);
    expect(weekly.series).toHaveLength(7);
    expect(weekly.subjectBreakdown[0]?.percentage).toBe(100);
    expect(weekly.heatmapCells.length).toBeGreaterThanOrEqual(365);

    expect(formatClock(1505)).toBe('25:05');
    expect(formatClock(3661)).toBe('1:01:01');
    expect(formatMinutesLabel(80)).toBe('1h 20m');
  });
});
