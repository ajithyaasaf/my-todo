import 'dotenv/config';
import { serve } from '@hono/node-server';
import { createApp } from './createApp.js';

const app = createApp();
const port = Number(process.env.PORT ?? 3001);

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`FocusFlow API listening on http://localhost:${info.port}`);
  }
);
