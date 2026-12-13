# FocusFlow — Personal Study Timer, To-Do & Analytics App

Production-ready cross-platform mobile application (Android & iOS) paired with a lightweight Hono + Neon PostgreSQL sync API.

## Project Structure

- `/mobile` — Expo SDK 58 + React Native + TypeScript (strict) + Expo Router + `expo-sqlite` + Drizzle ORM + NativeWind + `expo-notifications` + `expo-audio` + `expo-updates`
- `/api` — Hono v5 + TypeScript + `@neondatabase/serverless` + Drizzle ORM + Zod + `x-api-key` auth middleware (Node / Vercel / Render ready)

## 1. Backend Setup (`/api`)

1. Copy `.env.example` to `.env` and fill in your Neon `DATABASE_URL` and a strong `SYNC_API_KEY`:
   ```bash
   cd api
   cp .env.example .env
   ```
2. Push or migrate schema to Neon PostgreSQL:
   ```bash
   npm run db:push
   ```
3. Run locally:
   ```bash
   npm run dev
   ```
   Or deploy directly to **Vercel** (`api/vercel.json` + `api/api/index.ts`) or **Render** (`npm run build && npm run start`).

## 2. Mobile App Setup (`/mobile`)

1. Copy `.env.example` to `.env`:
   ```bash
   cd mobile
   cp .env.example .env
   ```
   Set `EXPO_PUBLIC_API_URL` (e.g., your deployed API URL or local LAN IP) and `EXPO_PUBLIC_SYNC_API_KEY` (matching `SYNC_API_KEY`).
2. Start local dev server:
   ```bash
   npx expo start -c
   ```
3. Regenerate the 5 custom `.wav` notification sounds if needed:
   ```bash
   npm run generate-sounds
   ```

## 3. Installable APK & OTA Updates (EAS)

1. Link your Expo project (`npx eas-cli@latest init` & `npx eas-cli@latest update:configure`).
2. Build an installable Android APK on the `preview` channel (bundles all 5 `.wav` sounds & Android notification channels):
   ```bash
   cd mobile
   npx eas-cli@latest build --platform android --profile preview
   ```
3. Ship future JS/UI/chart/logic updates Over-The-Air:
   ```bash
   npx eas-cli@latest update --branch preview --message "Update message"
   ```
