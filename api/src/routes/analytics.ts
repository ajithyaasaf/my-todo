import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import type { Database } from '../db/index.js';
import { getAnalyticsSummary } from '../services/analyticsService.js';
import { analyticsSummaryQuerySchema } from '../validation/sync.js';

export function createAnalyticsRoutes(getDbInstance: () => Database) {
  const router = new Hono();

  router.get(
    '/summary',
    zValidator('query', analyticsSummaryQuerySchema, (result, c) => {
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
      const summary = await getAnalyticsSummary(db, {
        period: query.period,
        date: query.date,
        userId: query.user_id,
      });
      return c.json(summary, 200);
    }
  );

  return router;
}
