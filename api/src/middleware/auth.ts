import { timingSafeEqual } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';

function safeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function createApiKeyAuth(expectedKeyProvider = () => process.env.SYNC_API_KEY): MiddlewareHandler {
  return async (c, next) => {
    const expectedKey = expectedKeyProvider();
    if (!expectedKey) {
      return c.json(
        { error: 'Server misconfigured: SYNC_API_KEY is missing' },
        500
      );
    }

    const providedKey = c.req.header('x-api-key');
    if (!providedKey || !safeEquals(providedKey, expectedKey)) {
      return c.json({ error: 'Unauthorized: invalid or missing x-api-key' }, 401);
    }

    await next();
  };
}
