import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import type { Database } from '../db/index.js';
import { pullSyncChanges, pushSyncChanges } from '../services/syncService.js';
import { syncPullQuerySchema, syncPushPayloadSchema } from '../validation/sync.js';

export function createSyncRoutes(getDbInstance: () => Database) {
  const router = new Hono();

  router.post(
    '/push',
    zValidator('json', syncPushPayloadSchema, (result, c) => {
      if (!result.success) {
        return c.json(
          { error: 'Validation failed', issues: result.error.issues },
          400
        );
      }
      return undefined;
    }),
    async (c) => {
      const payload = c.req.valid('json');
      const db = getDbInstance();
      const result = await pushSyncChanges(db, payload);
      return c.json(result, 200);
    }
  );

  router.get(
    '/pull',
    zValidator('query', syncPullQuerySchema, (result, c) => {
      if (!result.success) {
        return c.json(
          { error: 'Invalid query parameters', issues: result.error.issues },
          400
        );
      }
      return undefined;
    }),
    async (c) => {
      const query = c.req.valid('query');
      const db = getDbInstance();
      const result = await pullSyncChanges(db, {
        since: query.since,
        userId: query.user_id,
      });
      return c.json(result, 200);
    }
  );

  return router;
}
