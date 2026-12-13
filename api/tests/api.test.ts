import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/createApp.js';
import type { Database } from '../src/db/index.js';
import { buildAnalyticsSummary } from '../src/services/analyticsService.js';

function createMockDb(options?: { failHealth?: boolean }) {
  const insertedCalls: Array<{ values: unknown[] }> = [];

  const mockDb = {
    execute: vi.fn(async () => {
      if (options?.failHealth) {
        throw new Error('Neon unavailable');
      }
      return { rows: [{ '?column?': 1 }] };
    }),
    insert: vi.fn(() => ({
      values: vi.fn((values: unknown[]) => {
        insertedCalls.push({ values });
        return {
          onConflictDoUpdate: vi.fn(async () => undefined),
        };
      }),
    })),
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(async () => []),
      })),
    })),
  };

  return { mockDb: mockDb as unknown as Database, insertedCalls };
}

describe('FocusFlow API', () => {
  it('returns service status from GET /', async () => {
    const { mockDb } = createMockDb();
    const app = createApp({
      getDb: () => mockDb,
      getApiKey: () => 'test-secret',
    });

    const res = await app.request('/');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.service).toBe('FocusFlow API');
  });

  it('returns healthy status from GET /health when Neon responds', async () => {
    const { mockDb } = createMockDb();
    const app = createApp({
      getDb: () => mockDb,
      getApiKey: () => 'test-secret',
    });

    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.database).toBe('connected');
  });

  it('returns 503 from GET /health when database check fails', async () => {
    const { mockDb } = createMockDb({ failHealth: true });
    const app = createApp({
      getDb: () => mockDb,
      getApiKey: () => 'test-secret',
    });

    const res = await app.request('/health');
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.ok).toBe(false);
  });

  it('rejects /api/* requests missing or having invalid x-api-key', async () => {
    const { mockDb } = createMockDb();
    const app = createApp({
      getDb: () => mockDb,
      getApiKey: () => 'super-secret-key',
    });

    const missingRes = await app.request('/api/sync/pull');
    expect(missingRes.status).toBe(401);

    const wrongRes = await app.request('/api/sync/pull', {
      headers: { 'x-api-key': 'wrong-key' },
    });
    expect(wrongRes.status).toBe(401);
  });

  it('validates and pushes sync payload in dependency order', async () => {
    const { mockDb, insertedCalls } = createMockDb();
    const app = createApp({
      getDb: () => mockDb,
      getApiKey: () => 'super-secret-key',
    });

    const now = new Date().toISOString();
    const res = await app.request('/api/sync/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'super-secret-key',
      },
      body: JSON.stringify({
        subjects: [
          {
            id: 'subj-1',
            user_id: 'local-owner',
            name: 'Coding',
            color_hex: '#0EA5E9',
            icon: 'code',
            is_default: true,
            created_at: now,
            updated_at: now,
            deleted_at: null,
          },
        ],
        tasks: [
          {
            id: 'task-1',
            user_id: 'local-owner',
            subject_id: 'subj-1',
            title: 'Implement SQLite Schema',
            notes: null,
            priority: 'high',
            due_date: '2026-12-13',
            estimated_sessions: 2,
            completed_sessions: 1,
            is_completed: false,
            completed_at: null,
            created_at: now,
            updated_at: now,
            deleted_at: null,
          },
        ],
        focus_sessions: [
          {
            id: 'sess-1',
            user_id: 'local-owner',
            task_id: 'task-1',
            subject_id: 'subj-1',
            mode: 'countdown',
            planned_minutes: 25,
            actual_seconds: 1500,
            started_at: Date.now() - 1500_000,
            ended_at: Date.now(),
            status: 'completed',
            note: null,
            created_at: now,
            updated_at: now,
            deleted_at: null,
          },
        ],
        user_settings: [],
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.synced.subjects).toEqual(['subj-1']);
    expect(body.synced.tasks).toEqual(['task-1']);
    expect(body.synced.focus_sessions).toEqual(['sess-1']);
    expect(insertedCalls).toHaveLength(3);
  });

  it('rejects malformed push payload with 400', async () => {
    const { mockDb } = createMockDb();
    const app = createApp({
      getDb: () => mockDb,
      getApiKey: () => 'super-secret-key',
    });

    const res = await app.request('/api/sync/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'super-secret-key',
      },
      body: JSON.stringify({
        subjects: [{ id: 'bad', name: 'Bad', color_hex: 'not-a-hex' }],
      }),
    });

    expect(res.status).toBe(400);
  });

  it('computes weekly analytics summary accurately', () => {
    const mon = new Date('2026-12-07T09:00:00.000Z');
    const tue = new Date('2026-12-08T14:30:00.000Z');
    const summary = buildAnalyticsSummary({
      period: 'weekly',
      dateStr: '2026-12-09',
      dailyGoalMin: 60,
      allSubjects: [
        {
          id: 's1',
          userId: 'local-owner',
          name: 'Coding',
          colorHex: '#0EA5E9',
          icon: 'code',
          isDefault: true,
          createdAt: mon,
          updatedAt: mon,
          deletedAt: null,
        },
        {
          id: 's2',
          userId: 'local-owner',
          name: 'Reading',
          colorHex: '#10B981',
          icon: 'book',
          isDefault: true,
          createdAt: mon,
          updatedAt: mon,
          deletedAt: null,
        },
      ],
      allTasks: [
        {
          id: 't1',
          userId: 'local-owner',
          subjectId: 's1',
          title: 'Finish Sync API',
          notes: null,
          priority: 'high',
          dueDate: '2026-12-08',
          estimatedSessions: 2,
          completedSessions: 2,
          isCompleted: true,
          completedAt: tue,
          createdAt: mon,
          updatedAt: tue,
          deletedAt: null,
        },
      ],
      allSessions: [
        {
          id: 'f1',
          userId: 'local-owner',
          taskId: 't1',
          subjectId: 's1',
          mode: 'countdown',
          plannedMinutes: 60,
          actualSeconds: 3600,
          startedAt: mon,
          endedAt: new Date(mon.getTime() + 3600_000),
          status: 'completed',
          note: null,
          createdAt: mon,
          updatedAt: mon,
          deletedAt: null,
        },
        {
          id: 'f2',
          userId: 'local-owner',
          taskId: null,
          subjectId: 's2',
          mode: 'stopwatch',
          plannedMinutes: 30,
          actualSeconds: 1800,
          startedAt: tue,
          endedAt: new Date(tue.getTime() + 1800_000),
          status: 'completed',
          note: null,
          createdAt: tue,
          updatedAt: tue,
          deletedAt: null,
        },
      ],
    });

    expect(summary.kpis.totalFocusMinutes).toBe(90);
    expect(summary.kpis.tasksCompleted).toBe(1);
    expect(summary.series).toHaveLength(7);
    expect(summary.series[0]?.minutes).toBe(60);
    expect(summary.series[1]?.minutes).toBe(30);
    expect(summary.subjectBreakdown).toHaveLength(2);
    expect(summary.subjectBreakdown[0]?.percentage).toBe(67);
    expect(summary.subjectBreakdown[1]?.percentage).toBe(33);
  });
});
