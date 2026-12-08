# DemandFlow Connect

**One Platform. Every Meeting. Every Opportunity.**

Internal campaign booking desk and external AI-powered meeting rooms for **TaRaj Global**.

## Key Routes

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/signin` | Public | Google Workspace sign-in, Resend email magic link, and local RBAC role switcher |
| `/` | Authenticated | Home Dashboard bento grid (Today's meetings, Bookings by campaign, KPIs, MoMs, Follow-ups) |
| `/agent` | `AGENT`, `REP`, `MANAGER`, `ADMIN` | Agent Dashboard (my campaigns with booking links, today's bookings, stats, recent activity; agents scoped strictly to assigned campaigns) |
| `/sales` | `AGENT`, `REP`, `MANAGER`, `ADMIN` | Sales Portal pipeline board linked to bookings + `/sales/contacts/[id]` unified Contact/Company timeline with lead owner & next-step reminders |
| `/portal` | `CLIENT_VIEWER` (+ `ADMIN`/`MANAGER` preview) | White-label read-only Client Portal scoped strictly to assigned client's campaigns, bookings, approved MoMs only, and CSV reports |
| `/reports` | Authenticated (role-scoped) | Live Analytics dashboard (booked, held, no-show, show rate, conversion, lead time, busiest slots heatmap) + safe CSV export |
| `/calendar` | Authenticated | Master Campaign Calendar (Day/Week/Month views, campaign colours, filters, Booking Detail Side Sheet; managers scoped to managed clients) |
| `/booking/manage/[token]` | Public (signed expiring token) | Self-service booking reschedule & cancel page linked from confirmation/reminder emails |
| `/room/[bookingId]` | Host (Auth) or Guest (`?guestToken=...`) | LiveKit video meeting room with pre-join preview, waiting room/lobby, live captions, host-only Live AI Assist, persistent chat, host moderation, and Egress recording |
| `/meetings` | Authenticated | Live Meetings hub showing In Progress rooms, Scheduled rooms, and Completed recordings |
| `/follow-ups` | Authenticated | Live AI-extracted action items tracker linked directly to each booking's Notes & AI MoM sheet |
| `/settings` | `ADMIN` only (403 for other roles) | Team management, Google Calendar integrations, AI privacy/retention/PII redaction & AI cost telemetry + AuditLog |
| `/settings/meeting-types` | `REP`, `MANAGER`, `ADMIN` | Meeting Types CRUD per rep, public profile & `noindex` SEO toggle, and embeddable widget snippet generator |
| `/design-system` | Public | Complete Calm Command Centre token & component showcase (Dark/Light) |
| `/book/1010-02-x7k2p` | Authenticated | Agent Slot Picker (density strip, rep-hover slot grid, 5m ring hold, intake form) |
| `/meet/arjun-mehta` | Public | Rep public profile listing all active meeting types (supports per-rep `noindex` toggle) |
| `/meet/arjun-mehta/discovery-30` | Public | Live external booking page wired to Postgres + `computeSlots`, abuse protection, Add-to-Calendar, `?embed=true` & dynamic OG image |
| `/clients`, `/campaigns`, `/calendar`, `/meetings`, `/follow-ups`, `/reports` | Authenticated | App shell routes built on the shared design system |

---

## Local Setup (PostgreSQL + Prisma)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set `AUTH_SECRET` and `DATABASE_URL`:
   ```bash
   cp .env.example .env.local
   ```
3. Start a local PostgreSQL 16 database (or point `DATABASE_URL` at Neon / Supabase / Cloud SQL):
   ```bash
   docker compose up -d
   ```
4. Generate Prisma client, apply migrations, and seed 1 organization (`TaRaj Global`), 1 user per role (`ADMIN`, `CAMPAIGN_MANAGER`, `REP`, `AGENT`, `CLIENT_VIEWER`), 5 clients (`1010`–`1068`), and 4 live campaigns:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
5. Start the dev server:
   ```bash
   npm run dev
   ```

*(The app requires PostgreSQL via `DATABASE_URL` and fails loudly if unconfigured. Seeded-role sign-in on `/signin` is only enabled when both `NODE_ENV=development` and `DEV_LOGIN=true`.)*

---

## Known issues & Live Verification Status

- **Google Sign-In (`falaktushar8@gmail.com` as `ADMIN`)**: **Verified live** (`0` console errors, immediate redirect to `/` as `Tushar Phalak · Admin`). The prior `[auth][error] AdapterError: Unknown argument 'image'` issue is permanently resolved (`8d2043f`).
- **LiveKit Cloud Two-Participant Video Rooms**: **Verified live** (`wss://demandflow-connect-rk2gxym0.livekit.cloud`, `India South`) across 1440px Host + 375px unauthenticated Guest via signed link (lobby admit, `Excellent` telemetry, screen share, raise hand, reactions, chat, Host-only Live AI Assist, recording, and auto-disconnect on End). LiveKit Cloud Egress S3 MP4 upload activates automatically once `S3_BUCKET`, `S3_ACCESS_KEY`, and `S3_SECRET_KEY` are configured (currently saves locally under `./storage/recordings/`).
- **Gemini AI (`gemini-3.5-flash`) Live AI Assist & Structured MoM**: **Verified live** (`200 OK` against Google Generative Language API — live rolling notes, suggested questions, structured MoM with sales signals + action items, and real token/USD cost telemetry).
- **Google Calendar OAuth & Sync**: **OAuth consent & encrypted token exchange verified live** (`calendar.connected` logged for `falaktushar8@gmail.com`). The subsequent `freeBusy.query` returned `403` solely because **Google Calendar API** is not yet enabled on GCP project `797571235408` (`qtranscript`). Enable it at `https://console.cloud.google.com/apis/library/calendar-json.googleapis.com?project=797571235408`, then click **Sync now** on `/settings`.
- **Pending Live Provider Keys in `.env.local`**:
  - **Deepgram (`DEEPGRAM_API_KEY`)**: Currently returns `401 INVALID_AUTH` (replace with a standard 40-character API key generated in Deepgram Console; falls back to dev mock transcript when local recordings have no audio track).
  - **Resend (`RESEND_API_KEY`, `EMAIL_FROM`)**: Not yet saved in `.env.local` (currently uses Dev Console Mailer with full `.ics` and branded MoM preview).
  - **Cloudflare Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`)**: Not yet saved in `.env.local` (currently uses local dev bypass).

---

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Deploying to Vercel + Neon (Production)

See the complete production launch runbook in [docs/PRODUCTION_LAUNCH.md](file:///d:/DemandFlow%20Meet/docs/PRODUCTION_LAUNCH.md) covering separate Neon production PostgreSQL + PITR backups, Vercel environment variable checklist (`DEV_LOGIN=false`), production Google/LiveKit redirect URIs & webhooks, Vercel Cron (`vercel.json`), Sentry monitoring, and Security Headers / CSP.

1. Push this repository to GitHub and import the project in **Vercel**.
2. Provision a managed PostgreSQL database (e.g. **Neon** or **Supabase**) and add `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, and `DEV_LOGIN=false` in **Project Settings → Environment Variables**.
3. Set the Build Command to:
   ```bash
   npx prisma generate && npx prisma migrate deploy && npm run build
   ```
4. Configure Google OAuth Authorized Redirect URI to `https://<your-domain>/api/auth/callback/google`.

## Deploying to Google Cloud Run

1. Build and push the container using the included multi-stage `Dockerfile`:
   ```bash
   gcloud builds submit --tag gcr.io/<PROJECT_ID>/demandflow-connect
   ```
2. Run database migrations against Cloud SQL:
   ```bash
   DATABASE_URL="<cloud-sql-url>" npx prisma migrate deploy
   ```
3. Deploy to Cloud Run:
   ```bash
   gcloud run deploy demandflow-connect \
     --image gcr.io/<PROJECT_ID>/demandflow-connect \
     --platform managed \
     --region asia-south1 \
     --allow-unauthenticated \
     --set-env-vars "DEV_LOGIN=false,EMAIL_FROM=DemandFlow Connect <noreply@tarajglobal.io>" \
     --set-secrets "DATABASE_URL=DATABASE_URL:latest,AUTH_SECRET=AUTH_SECRET:latest,AUTH_GOOGLE_ID=AUTH_GOOGLE_ID:latest,AUTH_GOOGLE_SECRET=AUTH_GOOGLE_SECRET:latest,RESEND_API_KEY=RESEND_API_KEY:latest"
   ```
