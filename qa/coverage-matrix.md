# DemandFlow Connect — QA Coverage Matrix

**Cross-check basis:** `docs/PROJECT_BRIEF.md`, `docs/CHANGELOG.md`, `README.md`, `prisma/schema.prisma`, `src/app/`, `src/features/`  
**Environment audited:** Local production build (`http://localhost:3000`) & Hosted Vercel (`https://demandflow-connect-quality26.vercel.app`)  
**Status legend:** `Done` | `Partly` | `Missing` | `Needs keys`

---

## Plan vs Code Coverage Matrix

| Phase | Feature | Route or API | Status in Code | Test Coverage | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Phase 1** | Multi-tenant PostgreSQL schema (`orgId` on every table) | `prisma/schema.prisma` | **Done** | `tests/api-rbac.test.ts`, `rbac-scope.test.ts` | **Passed** (Vitest) |
| **Phase 1** | Auth.js v5 Google OAuth + Invite-only guard | `/signin`, `/api/auth/[...nextauth]` | **Done** (GCP Consent Screen in Testing mode) | `adapter.test.ts`, `prod-smoke.spec.ts` | **Passed** (Vitest + `@prod-smoke`) |
| **Phase 1** | Auth.js Email Magic Link | `/signin`, `/api/auth/[...nextauth]` | **Needs keys** (`RESEND_API_KEY`) | `01-auth-rbac-and-settings.spec.ts` (`test.skip`) | **Skipped** (needs `RESEND_API_KEY`) |
| **Phase 1** | Strict `DEV_LOGIN` off in production | `/signin`, `dev-login.ts` | **Done** | `dev-login.test.ts`, `prod-smoke.spec.ts` | **Passed** (Vitest + `@prod-smoke`) |
| **Phase 1** | Server-side RBAC on Team Management (`ADMIN` only) | `/settings`, `/api/team` | **Done** | `tests/api-rbac.test.ts`, `01-auth-rbac-and-settings.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 1** | Security & secrets hygiene (`.gitignore`, no keys in source) | `.gitignore`, repo root | **Done** | `security.test.ts` | **Passed** (Vitest) |
| **Phase 2a** | Clients CRUD, 4-digit code tx retry, Manager RBAC | `/clients`, `/clients/[id]`, `client-service.ts` | **Done** | `tx-retry.test.ts`, `tests/codes-and-slug-rotation.test.ts`, `client-service.test.ts`, `02-clients-campaigns-crud.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 2a** | Soft-archive Clients & Campaigns (never hard-delete) | `/clients/[id]`, `/campaigns/[id]` | **Done** | `02-clients-campaigns-crud.spec.ts` | **Passed** (3 E2E browsers) |
| **Phase 2a** | Campaigns CRUD, `XXXX-NN` codes, 5-tab Builder, Intake reorder | `/campaigns`, `/campaigns/[id]` | **Done** | `tests/codes-and-slug-rotation.test.ts`, `02-clients-campaigns-crud.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 2a** | Rotated/Expired slug resolution (`LinkExpiredView`) | `/book/[bookingSlug]`, `resolveBookingSlug` | **Done** | `tests/codes-and-slug-rotation.test.ts`, `02-clients-campaigns-crud.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 2b** | Pure UTC `computeSlots()` with DST, buffers, caps, blackouts | `/api/campaigns/[slug]/slots` | **Done** | `compute-slots.test.ts`, `tests/slot-engine-edge.test.ts` | **Passed** (Vitest + Postgres integration) |
| **Phase 2b** | 5-min `SlotHold` + Postgres GiST double-booking prevention | `/api/campaigns/[slug]/holds`, `/bookings` | **Done** | `tests/slot-engine-edge.test.ts`, `03-agent-and-public-booking.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 2b** | Agent Slot Picker UI (day strip, holds, intake, confirmation) | `/book/[bookingSlug]` | **Done** | `03-agent-and-public-booking.spec.ts` | **Passed** (3 E2E browsers) |
| **Phase 2b** | AES-256-GCM encrypted Google Calendar OAuth + live `freeBusy` | `/api/integrations/google/*`, `/api/webhooks/google-calendar` | **Needs keys** (live connected Google Calendar OAuth) | `token-crypto.test.ts`, `tests/api-rbac.test.ts`; live sync skipped (`01-auth-rbac-and-settings.spec.ts`) | **Passed** (crypto & RBAC) / **Skipped** live sync (`needs GOOGLE_CALENDAR_CONNECTED_TOKEN`) |
| **Phase 2c** | Agent Dashboard (campaign list, today's bookings, audit) | `/agent` | **Done** | `rbac-scope.test.ts`, `06-dock-links-and-a11y.spec.ts` | **Passed** (Vitest + Desktop E2E + Axe) |
| **Phase 2c** | Master Calendar (Day/Week/Month, campaign colours, filters) | `/calendar`, `/api/calendar/bookings` | **Done** | `03-agent-and-public-booking.spec.ts`, `06-dock-links-and-a11y.spec.ts` | **Passed** (3 E2E browsers + Axe) |
| **Phase 2c** | Booking Lifecycle (Reschedule, Cancel, Completed, No-show) | `/api/bookings/[id]/*`, `BookingDetailSheet` | **Done** | `reschedule-conflict.test.ts`, `03-agent-and-public-booking.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 2c** | Signed public manage link + `.ics` calendar invites | `/booking/manage/[token]`, `/api/public/bookings/manage/[token]/*` | **Done** | `manage-token.test.ts`, `ics.test.ts`, `03-agent-and-public-booking.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 2c** | Transactional emails (Confirm, 24h/1h Reminders, Cancel, MoM) | `/api/cron/reminders`, `mailer.ts` | **Needs keys** (`RESEND_API_KEY` unset -> paused gracefully) | `reminder-timing.test.ts`; live Resend skipped (`01-auth-rbac-and-settings.spec.ts`) | **Passed** (timing) / **Skipped** live send (`needs RESEND_API_KEY`) |
| **Phase 3** | Meeting Types CRUD + per-rep `noindex` SEO toggle | `/settings/meeting-types`, `/api/meeting-types/*` | **Done** | `tests/api-rbac.test.ts`, `06-dock-links-and-a11y.spec.ts` | **Passed** (Vitest + Axe) |
| **Phase 3** | Rep Public Profile & Public Booking + dynamic OG image | `/meet/[username]`, `/meet/[username]/[meetingType]` | **Done** | `public-slots-timezone.test.ts`, `03-agent-and-public-booking.spec.ts`, `06-dock-links-and-a11y.spec.ts` | **Passed** (Vitest + 3 E2E browsers + Axe) |
| **Phase 3** | Public abuse guard (rate limit, honeypot, disposable email) | `/api/public/meet/*` | **Done** | `rate-limit-and-abuse.test.ts` | **Passed** (Vitest) |
| **Phase 3** | Cloudflare Turnstile human check | `/meet/*`, `/api/public/meet/*` | **Needs keys** (`TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`) | `01-auth-rbac-and-settings.spec.ts` (`test.skip`) | **Skipped** (`needs TURNSTILE_SECRET_KEY`) |
| **Phase 3** | Embeddable Widget (`/embed.js`, `?embed=true`, `postMessage`) | `/public/embed.js`, `embed-snippets.ts` | **Done** | `embed-widget.test.ts`, `03-agent-and-public-booking.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 4** | LiveKit Video Room (Pre-join, lobby admit/deny, chat, moderation) | `/room/[bookingId]`, `/api/rooms/[bookingId]/*` | **Done** (`LIVEKIT_*` configured) | `room-token.test.ts`, `livekit-grants.test.ts`, `lobby-and-lifecycle.test.ts`, `04-room-two-participants.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 4** | Recording via LiveKit Egress & S3 cloud playback | `/api/rooms/[bookingId]/recording/*`, `/api/recordings/[id]/download` | **Needs keys** (`S3_BUCKET`/`S3_ACCESS_KEY`/`S3_SECRET_KEY`; dev degrades cleanly) | `degradation.test.ts`; live S3 skipped (`01-auth-rbac-and-settings.spec.ts`) | **Passed** (degradation) / **Skipped** live S3 (`needs S3_BUCKET`) |
| **Phase 5** | Deepgram Transcription + Gemini AI MoM + Campaign Templates | `/api/cron/ai-jobs`, `/api/bookings/[id]/notes/*` | **Done** (`DEEPGRAM_API_KEY`, `GEMINI_API_KEY` set; audio upload waits on S3) | `ai-job-queue.test.ts`, `mom-schema-and-pii.test.ts`, `consent-gating.test.ts`, `05-mom-followups-reports-portal.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 5** | Booking Notes Tab, Action Items, Host-only Live AI Assist, PDF/DOCX | `/api/bookings/[id]/notes/export`, `/api/rooms/[bookingId]/ai-assist` | **Done** | `05-mom-followups-reports-portal.spec.ts` | **Passed** (3 E2E browsers) |
| **Phase 5** | Privacy Retention & PII Redaction Settings | `/settings` (Privacy & Alerts), `/api/settings/privacy` | **Done** | `mom-schema-and-pii.test.ts`, `tests/api-rbac.test.ts` | **Passed** (Vitest) |
| **Phase 6** | Sales Portal Pipeline & Contact Timeline | `/sales`, `/sales/contacts/[id]`, `/api/sales/*` | **Done** | `tests/api-rbac.test.ts`, `06-dock-links-and-a11y.spec.ts` | **Passed** (Vitest + Desktop E2E + Axe) |
| **Phase 6** | Live Analytics & Formula-Safe CSV Export | `/reports`, `/api/reports/analytics`, `/api/reports/export` | **Done** | `compute-analytics.test.ts`, `05-mom-followups-reports-portal.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 6** | White-label Read-only Client Portal (`CLIENT_VIEWER` isolation) | `/portal`, `/api/portal`, `/api/clients/[id]/branding` | **Done** | `isolation.test.ts`, `05-mom-followups-reports-portal.spec.ts` | **Passed** (Vitest + 3 E2E browsers) |
| **Phase 6** | In-app Notifications, Slack & Daily Digest | `/api/notifications`, `/api/settings/notifications`, `/api/cron/digest` | **Done** (email waits on `RESEND_API_KEY`; Slack optional) | `tests/api-rbac.test.ts` | **Passed** (Vitest RBAC) |
| **Phase 6** | Sentry Error Monitoring | `src/lib/monitoring.ts`, `src/app/global-error.tsx` | **Needs keys** (`SENTRY_DSN` unset) | `01-auth-rbac-and-settings.spec.ts` (`test.skip`) | **Skipped** (`needs SENTRY_DSN`) |
| **UI v3** | Soft Neumorphism + Light Glassmorphism + Palette Picker | `src/styles/theme.css`, `/settings?tab=appearance`, `/api/settings/appearance` | **Done** | `appearance-palette.test.ts`, `tokens.test.ts`, `01-auth-rbac-and-settings.spec.ts`, `06-dock-links-and-a11y.spec.ts` | **Passed** (Vitest + 3 E2E browsers + Axe) |
| **UI v3** | macOS Floating Glass Dock, Submenus, Transitions, Mobile Bar, 404 | `floating-dock.tsx`, `route-transition.tsx`, `not-found.tsx` | **Done** | `dock-nav-config.test.ts`, `06-dock-links-and-a11y.spec.ts` | **Passed** (Vitest + Desktop/Mobile E2E + Axe) |

---

## Plan & Changelog vs Code Discrepancies Flagged

1. **`docs/PROJECT_BRIEF.md` (`FullCalendar`):** The brief specifies FullCalendar for calendar views, whereas the codebase implements a custom zero-dependency React/Tailwind Day/Week/Month grid (`MasterCalendar` in `src/features/calendar-view/components/master-calendar.tsx`).
2. **`docs/PROJECT_BRIEF.md` (`Inngest`):** The brief mentions Inngest for background jobs, whereas the codebase executes durable jobs via idempotent Prisma queues (`AiProcessingJob`, `BookingReminder`) triggered by Vercel Cron endpoints (`/api/cron/maintenance`, `/api/cron/ai-jobs`, `/api/cron/reminders`, `/api/cron/calendar-sync`, `/api/cron/digest`).
3. **`docs/CHANGELOG.md` (Phase 6 `vercel.json` cron claim):** `docs/CHANGELOG.md` states `Added vercel.json cron schedules (reminders, calendar-sync, ai-jobs, digest)`, whereas `vercel.json` actually declares **2** consolidated daily schedules (`/api/cron/maintenance` + `/api/cron/digest`) to comply with Vercel Hobby plan limits (`/api/cron/maintenance` invokes reminders, calendar sync, AI jobs, and retention cleanup together).
4. **`README.md` (`/design-system` access):** The `README.md` route table lists `/design-system` as `Public`, whereas `src/app/(app)/design-system/page.tsx` explicitly redirects unauthenticated visitors to `/signin` when `NODE_ENV === "production"`.
5. **External Service Keys Pending Setup (`Needs keys`):** `RESEND_API_KEY`, `S3_BUCKET`/`S3_ACCESS_KEY`/`S3_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY`, `SENTRY_DSN`, and `SLACK_WEBHOOK_URL` are unset; **Google Calendar API** also requires live connected-calendar authorization + GCP API enablement. All dependent paths degrade cleanly without crashing.
