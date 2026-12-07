# DemandFlow Connect

**One Platform. Every Meeting. Every Opportunity.**

Internal campaign booking desk and external AI-powered meeting rooms for **TaRaj Global**.

## Key Routes

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/signin` | Public | Google Workspace sign-in, Resend email magic link, and local RBAC role switcher |
| `/` | Authenticated | Home Dashboard bento grid (Today's meetings, Bookings by campaign, KPIs, MoMs, Follow-ups) |
| `/agent` | `AGENT`, `REP`, `MANAGER`, `ADMIN` | Agent Dashboard (my campaigns with booking links, today's bookings, stats, recent activity; agents scoped strictly to assigned campaigns) |
| `/calendar` | Authenticated | Master Campaign Calendar (Day/Week/Month views, campaign colours, filters, Booking Detail Side Sheet; managers scoped to managed clients) |
| `/booking/manage/[token]` | Public (signed expiring token) | Self-service booking reschedule & cancel page linked from confirmation/reminder emails |
| `/settings` | `ADMIN` only (403 for other roles) | Team management (invite users, assign roles, remove members) + AuditLog |
| `/design-system` | Public | Complete Calm Command Centre token & component showcase (Dark/Light) |
| `/book/1010-02-x7k2p` | Authenticated | Agent Slot Picker (density strip, rep-hover slot grid, 5m ring hold, intake form) |
| `/meet/arjun-mehta/discovery-30` | Public | External Public Booking Page (split host card, month calendar, auto-detected timezone) |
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

## Known issues

- **Google sign-in**: Google OAuth sign-in can show an Auth.js "Server configuration" error in some local setups; keep using `DEV_LOGIN=true` seeded-role sign-in for local development for now. We'll revisit and finalize Google OAuth later.
- **Live Google Calendar E2E test**: Connecting a live Google Calendar account (and running the end-to-end busy-block + invite creation test against Google) is pending Google Cloud OAuth Testing-mode test-user setup. We'll finish that verification later.

---

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Deploying to Vercel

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
