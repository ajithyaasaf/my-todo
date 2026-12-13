import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getDb, type Database } from './db/index.js';
import { createApiKeyAuth } from './middleware/auth.js';
import { createAnalyticsRoutes } from './routes/analytics.js';
import { createSyncRoutes } from './routes/sync.js';

export interface AppDependencies {
  getDb?: () => Database;
  getApiKey?: () => string | undefined;
}

export function configureApp(app: Hono, deps: AppDependencies = {}) {
  const getDbInstance = deps.getDb ?? (() => getDb());
  const getApiKey = deps.getApiKey ?? (() => process.env.SYNC_API_KEY);

  app.use(
    '*',
    cors({
      origin: '*',
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'x-api-key'],
    })
  );

  app.get('/', (c) =>
    c.json({
      ok: true,
      service: 'FocusFlow API',
      health: '/health',
    })
  );

  app.get('/health', async (c) => {
    try {
      const db = getDbInstance();
      await db.execute(sql`SELECT 1`);
      return c.json(
        {
          ok: true,
          status: 'healthy',
          database: 'connected',
          timestamp: new Date().toISOString(),
        },
        200
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Database connection failed';
      return c.json(
        {
          ok: false,
          status: 'unhealthy',
          database: 'disconnected',
          error: message,
          timestamp: new Date().toISOString(),
        },
        503
      );
    }
  });

  app.use('/api/*', createApiKeyAuth(getApiKey));
  app.route('/api/sync', createSyncRoutes(getDbInstance));
  app.route('/api/analytics', createAnalyticsRoutes(getDbInstance));

  app.notFound((c) => c.json({ error: 'Not found' }, 404));

  app.onError((err, c) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return c.json({ error: message }, 500);
  });

  return app;
}

export function createApp(deps: AppDependencies = {}) {
  return configureApp(new Hono(), deps);
}
