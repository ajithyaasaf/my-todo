export interface ActiveTimerState {
  id: string;
  mode: 'countdown' | 'stopwatch';
  subjectId: string;
  taskId: string | null;
  plannedSeconds: number;
  startedAt: number;
  targetEndTime: number | null;
  pausedAt: number | null;
  accumulatedPausedMs: number;
  notificationId: string | null;
  status: 'running' | 'paused';
}

export interface TimerSnapshot {
  displaySeconds: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  progress: number;
  isExpired: boolean;
}

export function computeTimerSnapshot(
  timer: ActiveTimerState,
  nowMs: number = Date.now()
): TimerSnapshot {
  const effectiveNow =
    timer.status === 'paused' && timer.pausedAt !== null ? timer.pausedAt : nowMs;

  if (timer.mode === 'countdown') {
    const plannedMs = Math.max(1000, timer.plannedSeconds * 1000);
    const targetEnd = timer.targetEndTime ?? timer.startedAt + plannedMs;
    const rawRemainingMs = targetEnd - effectiveNow;
    const remainingMs = Math.max(0, rawRemainingMs);
    const elapsedMs = Math.max(0, Math.min(plannedMs, plannedMs - remainingMs));
    const isExpired = timer.status === 'running' && nowMs >= targetEnd;

    return {
      displaySeconds: Math.ceil(remainingMs / 1000),
      elapsedSeconds: Math.floor(elapsedMs / 1000),
      remainingSeconds: Math.ceil(remainingMs / 1000),
      progress: Math.max(0, Math.min(1, elapsedMs / plannedMs)),
      isExpired,
    };
  }

  const elapsedMs = Math.max(
    0,
    effectiveNow - timer.startedAt - timer.accumulatedPausedMs
  );
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const ringCycleSec = Math.max(60, timer.plannedSeconds || 3600);
  const progress = Math.min(1, (elapsedSeconds % ringCycleSec) / ringCycleSec);

  return {
    displaySeconds: elapsedSeconds,
    elapsedSeconds,
    remainingSeconds: 0,
    progress,
    isExpired: false,
  };
}

export function applyPauseToTimer(
  timer: ActiveTimerState,
  nowMs: number = Date.now()
): ActiveTimerState {
  if (timer.status === 'paused') return timer;
  return {
    ...timer,
    status: 'paused',
    pausedAt: nowMs,
    notificationId: null,
  };
}

export function applyResumeToTimer(
  timer: ActiveTimerState,
  nowMs: number = Date.now()
): ActiveTimerState {
  if (timer.status === 'running') return timer;
  const pauseDurationMs =
    timer.pausedAt !== null ? Math.max(0, nowMs - timer.pausedAt) : 0;

  return {
    ...timer,
    status: 'running',
    pausedAt: null,
    accumulatedPausedMs: timer.accumulatedPausedMs + pauseDurationMs,
    targetEndTime:
      timer.mode === 'countdown' && timer.targetEndTime !== null
        ? timer.targetEndTime + pauseDurationMs
        : timer.targetEndTime,
  };
}

export function applyExtendToTimer(
  timer: ActiveTimerState,
  extraSeconds: number,
  nowMs: number = Date.now()
): ActiveTimerState {
  const extraMs = extraSeconds * 1000;
  const nextPlanned = timer.plannedSeconds + extraSeconds;

  if (timer.mode === 'stopwatch') {
    return {
      ...timer,
      plannedSeconds: nextPlanned,
    };
  }

  const baseTarget =
    timer.targetEndTime !== null
      ? Math.max(timer.status === 'paused' && timer.pausedAt ? timer.pausedAt : nowMs, timer.targetEndTime)
      : nowMs;

  return {
    ...timer,
    plannedSeconds: nextPlanned,
    targetEndTime: baseTarget + extraMs,
  };
}
