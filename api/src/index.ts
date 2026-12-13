import { Hono } from 'hono';
import { configureApp } from './createApp.js';

const app = new Hono();
configureApp(app);

export default app;
