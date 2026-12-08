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

- **Google sign-in ("Server configuration" error)**: **Resolved & verified** (`8d2043f`). Root cause was `[auth][error] AdapterError: Unknown argument 'image'` from `@auth/prisma-adapter` against `User.avatarUrl`. Fixed via `createDemandFlowAdapter` (`src/features/auth/server/adapter.ts`), added an invite-only `/signin?error=NotInvited` banner for unknown accounts, seeded `falaktushar8@gmail.com` as `ADMIN` in TaRaj Global (and `REP` on campaign `1010-02`), and verified Google Sign-In live in Chrome.
- **LiveKit Cloud two-participant video rooms**: **Verified live** (`wss://demandflow-connect-rk2gxym0.livekit.cloud`, `India South`, ~205ms connect) across 1440px Host + 375px unauthenticated Guest via signed link (lobby admit, `Excellent` telemetry, raise hand, reactions, chat, screen-share trigger, `REC` + consent banner, and auto-disconnect on End). LiveKit Cloud Egress S3 upload activates automatically once `S3_BUCKET`, `S3_ACCESS_KEY`, and `S3_SECRET_KEY` are set in `.env.local` (currently uses local dev storage under `./storage/recordings/`).
- **Phase 5 AI Transcription & MoM**: Runs live with `DEEPGRAM_API_KEY` + `GEMINI_API_KEY` in `.env.local`, and automatically falls back to deterministic Dev Mock mode (diarized English + Hinglish transcript, structured MoM, Live AI Assist, PDF/DOCX export) when keys are unset. Zero audio/transcript data is ever sent to AI without explicit per-booking consent.
- **Live Google Calendar E2E test**: Ready to run once `falaktushar8@gmail.com` is saved under **Google Auth Platform → Audience → Test users** on Google Cloud project `qtranscript` (while the OAuth consent screen is in Testing mode; currently Google returns `403 access_denied` until saved):
  1. Sign in via Google on `/signin` as `falaktushar8@gmail.com` (or use `DEV_LOGIN` for local dev).
  2. Open `/settings` and click **Connect Google Calendar**, approving the narrow `calendar.freebusy` + `calendar.events` scopes.
  3. Open `/book/1010-02-x7k2p`, filter to **Tushar Phalak**, and note two open slots on tomorrow's date.
  4. In Google Calendar, add a 30-min Busy event on the first slot, click **Sync now** on `/settings`, and reload `/book/1010-02-x7k2p` to verify that slot disappears.
  5. Book the second slot on `/book/1010-02-x7k2p` and verify the new event + prospect invite appear in Google Calendar.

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
