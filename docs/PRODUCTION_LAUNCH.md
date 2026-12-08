# Production Launch Runbook — Vercel + Neon (DemandFlow Connect)

> **Workspace**: TaRaj Global · **Product**: DemandFlow Connect  
> **Rule**: Production MUST use a **separate Neon PostgreSQL database** (never share local dev `demandflow_dev`).

---

## 1. Neon Separate Production Database & Automated Backups

1. Create a dedicated Neon project (`demandflow-connect-prod`) in the region closest to users (e.g. `ap-south-1` Mumbai or `us-east-1`).
2. Copy the **Pooled** connection string for runtime (`DATABASE_URL`) and the **Direct** connection string for Prisma migrations (`DIRECT_URL` or pass at migration time).
3. Enable **Point-in-Time Recovery (PITR) / Restore Window** (at least **7 days** on Neon Launch/Scale) and verify automated nightly snapshots (`pg_dump` to encrypted S3 bucket optional for 30-day cold archive).
4. Apply all Prisma migrations to the production Neon DB before promoting traffic:
   ```bash
   DATABASE_URL="<NEON_DIRECT_URL>" npx prisma migrate deploy
   ```

---

## 2. Vercel Environment Variable Checklist (Production Scope)

Set the following in **Vercel → Project Settings → Environment Variables** (`Production`):

| Variable | Required | Production Value / Guidance |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | Yes | `https://connect.tarajglobal.io` (exact prod domain, no trailing slash) |
| `DATABASE_URL` | Yes | Neon **Production** PostgreSQL URL (`?sslmode=require`) |
| `AUTH_SECRET` | Yes | Fresh 32-byte random secret (`npx auth secret`), unique to prod |
| `AUTH_URL` | Yes | `https://connect.tarajglobal.io` |
| `AUTH_TRUST_HOST` | Yes | `true` |
| `DEV_LOGIN` | Yes | **`false`** (code also hard-blocks `DEV_LOGIN` whenever `NODE_ENV=production`) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Yes | Production Google OAuth Client ID & Secret |
| `GOOGLE_CALENDAR_CLIENT_ID` / `GOOGLE_CALENDAR_CLIENT_SECRET` | Yes | Google Calendar OAuth credentials (`calendar.freebusy` + `calendar.events`) |
| `CALENDAR_TOKEN_ENCRYPTION_KEY` | Yes | Fresh 32-byte hex key (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `GOOGLE_WEBHOOK_SECRET` | Yes | Strong random token for `/api/webhooks/google-calendar` |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | Yes | LiveKit Cloud Production project credentials |
| `S3_BUCKET` / `S3_ACCESS_KEY` / `S3_SECRET_KEY` / `S3_REGION` / `S3_ENDPOINT` | Recommended | S3 / Cloudflare R2 bucket for LiveKit Egress MP4 recordings |
| `DEEPGRAM_API_KEY` | Yes | Live Deepgram Nova-2 API key (EN + HI/Hinglish diarization) |
| `GEMINI_API_KEY` | Yes | Live Google AI Studio / Gemini API key (`AI_MOM_PROVIDER="gemini"`, `GEMINI_MODEL="gemini-2.5-flash"`) |
| `RESEND_API_KEY` | Yes | Live Resend API key with verified sending domain |
| `EMAIL_FROM` | Yes | `DemandFlow Connect <noreply@tarajglobal.io>` (domain SPF/DKIM verified in Resend) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Yes | Production Cloudflare Turnstile widget keys bound to your prod domain |
| `CRON_SECRET` | Yes | Strong random secret (Vercel automatically sends `Authorization: Bearer <CRON_SECRET>`) |
| `SLACK_WEBHOOK_URL` | Optional | Default workspace Slack incoming webhook (can also be set per-org in `/settings`) |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` | Recommended | Sentry project DSN for server & client exception monitoring |

---

## 3. Provider Redirect URIs & Webhooks

- **Google Cloud Console (OAuth Consent Screen → Publish to Production)**:
  - Auth.js Sign-In Redirect URI: `https://<your-prod-domain>/api/auth/callback/google`
  - Google Calendar Integration Redirect URI: `https://<your-prod-domain>/api/integrations/google/callback`
  - Switch OAuth Consent Screen from *Testing* to *In Production* (or *Internal* for Google Workspace).
- **LiveKit Cloud Console → Webhooks**:
  - Endpoint URL: `https://<your-prod-domain>/api/webhooks/livekit`
  - Signed with your `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET`.
- **Vercel Cron (`vercel.json`)**:
  - `*/10 * * * *` → `/api/cron/reminders` (24h & 1h booking reminders)
  - `*/15 * * * *` → `/api/cron/calendar-sync` (Google Calendar watch renewal & incremental sync)
  - `*/5 * * * *` → `/api/cron/ai-jobs` (Deepgram transcription + Gemini MoM job processor)
  - `30 8 * * *` → `/api/cron/digest` (Daily Slack & Email digest)

---

## 4. Security Headers, CSP & Verification Gate

- `next.config.ts` enforces:
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(self), microphone=(self), display-capture=(self), geolocation=()`
  - `Content-Security-Policy` with `frame-ancestors 'none'` + `X-Frame-Options: DENY` on all internal routes, and `frame-ancestors *` scoped strictly to `/meet/*` embeddable booking pages.
- Pre-launch command gate:
  ```bash
  npm run typecheck && npm run lint && npm test && npm run build
  ```

---

## 5. Dependency Security Audit Baseline (`npm audit --omit=dev`)

- Audited production dependencies via `npm audit --omit=dev --audit-level=high`:
  - Remaining advisories are tied strictly to major-version upstream upgrades (`next@16` for nested `postcss`, `prisma@7` for CLI `@prisma/config`/`deepmerge-ts`/`effect`, and `zod@4`), none of which are exposed to untrusted user CSS/schema compilation at runtime in DemandFlow Connect.
  - Schedule a dedicated major-version upgrade window (`Next 16` + `Prisma 7` + `Zod 4`) post-launch with full regression QA.

