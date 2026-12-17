# Changelog

## 2026-12-17 — Full QA Regression & Bugfix Verification (`qa/full-regression`)

### Added
- **QA Tenant Seed, Fixtures & Cleanup (`prisma/seed-qa.ts`, `prisma/cleanup-qa.ts`, `qa/fixtures/`)**: Idempotent synthetic QA client (`9999`), campaign (`9999-01`), meeting type (`qa-discovery-30`), and 5 role-scoped QA users (`qa-*@example.test`) plus `npm run seed:qa` and `npm run qa:cleanup` scripts.
- **Vitest & Playwright Regression Suites (`tests/`, `e2e/`)**:
  - Added Vitest suites for DST/hold/concurrency slot engine edge cases (`tests/slot-engine-edge.test.ts`), sequential code generation & slug rotation expiry (`tests/codes-and-slug-rotation.test.ts`), and all 59 non-NextAuth API routes x 5 roles (`tests/api-rbac.test.ts`).
  - Added Playwright end-to-end specs (`e2e/01`–`e2e/06`) across `chromium-desktop` (1440px), `webkit-desktop` (1440px), and `mobile-375` (375px), plus read-only hosted `@prod-smoke` (`e2e/prod-smoke.spec.ts`) and `@axe-core/playwright` WCAG AA accessibility sweeps.
- **QA Reporting & CI (`scripts/qa-report.mjs`, `qa/coverage-matrix.md`, `qa/reports/`, `.github/workflows/qa.yml`)**: Generated machine-readable (`2026-12-16-qa-run.json`, `history.csv`) and markdown (`2026-12-16-qa-run.md`) regression reports (**177 passed, 0 failed, 22 key/viewport-skipped** locally; **3/3 `@prod-smoke` passed** against `https://demandflow-connect-quality26.vercel.app`) plus PR CI workflow running `typecheck`, `lint`, Vitest, `next build`, and Playwright.

### Fixed
- **RBAC & Tenant Isolation**: Blocked `CLIENT_VIEWER` & unauthorized roles from `/api/rooms/[bookingId]/*` (`65aa71e`), scoped `CLIENT_VIEWER` booking detail access & hid internal links (`8cbbe69`), checked RBAC prior to payload validation on booking mutations (`2aa2698`), and returned explicit `403` on Google Calendar OAuth routes (`b0a4bbc`).
- **Scheduling, Codes & Rooms**: Enforced active holds & rep availability for `AGENT_PICKS` (`204ed49`), prevented sequential client code collision on `9999` (`ea1070b`), mapped missing LiveKit participant/room moderation errors to `404`/`502` (`c1c9b86`), persisted room `guestSessionId` in `sessionStorage` (`23c47c7`), added graceful WebRTC compatibility fallback (`ef1f073`), and fixed duplicate React keys when adding campaign intake fields rapidly (`310bae3`).
- **WCAG AA Accessibility**: Resolved `aria-prohibited-attr`, `label-content-name-mismatch`, `button-name`, and `color-contrast` violations across `Avatar`, `Toast`, `Topbar`, `FloatingDock`, `Badge`, `DataTable`, `MasterCalendar`, and `Combobox` (`b82769c`, `0721cf9`, `9063df0`, `85f4041`, `50c69ee`, `927dff7`).

## 2026-12-09 — Phase 6: Sales Portal, Live Analytics, Client Portal, Notifications & Production Launch

### Added
- **Database Schema & Seeding (`prisma/schema.prisma`, `20261209005000_phase6_sales_portal_client_portal_notifications`, `prisma/seed.ts`)**: Added `Deal` (`DealStage`: `LEAD | QUALIFIED | MEETING_BOOKED | PROPOSAL | CLOSED_WON | CLOSED_LOST`) and `Notification` (`NotificationType`: `NEW_BOOKING | NO_SHOW | OVERDUE_ACTION_ITEM | MOM_APPROVED | SYSTEM`); extended `Organization` (`slackWebhookUrl`, `digestEmailEnabled`), `Client` (`logoUrl`, `portalTitle`, `brandColorId`), `User` (`clientId` for strict `CLIENT_VIEWER` scoping), and `Contact` (`leadOwnerId`, `nextStepTitle`, `nextStepDueAt`).
- **Sales Portal (`/sales`, `/sales/contacts/[id]`)**: Multi-stage pipeline board linked directly to bookings (`BookingDetailSheet`), lead owner assignment, next-step reminders with overdue indicators, Deal CRUD (`/api/sales/deals`), and unified Contact/Company chronological timeline merging Bookings, MoMs, Action Items, Emails, and Deal stage changes.
- **Live Analytics & Safe CSV Export (`/reports`, `/api/reports/analytics`, `/api/reports/export`)**: Real Postgres analytics scoped by role & org across Client, Campaign, Rep, and Agent dimensions — booked, held, no-show, cancelled, show rate, conversion rate, avg & median lead time, and Mon–Sun Busiest Slots heatmap, with date/dimension filters and RFC 4180 CSV export neutralized against spreadsheet formula injection (`compute-analytics.test.ts`).
- **White-Label Read-Only Client Portal (`/portal`, `/api/portal`, `/api/clients/[id]/branding`)**: Strict `CLIENT_VIEWER` isolation enforcing assigned `clientId`, exposing ONLY approved MoMs (`approvedAt != null`) with internal sales objections stripped, read-only campaigns/bookings/reports, white-label client logo & portal title editor on `/clients/[id]`, and dedicated `CLIENT_VIEWER` sidebar navigation (`isolation.test.ts`).
- **Notifications & Daily Digest (`TopBar`, `/api/notifications`, `/api/settings/notifications`, `/api/cron/digest`)**: Live Postgres-backed Notification Bell with unread badge & mark-read actions, automatic alerts on no-shows, MoM approval, and overdue action items, plus optional Slack webhook & branded `DigestSummaryEmail` daily digest configurable in `/settings`.
- **Production Launch (Vercel + Neon) & Security Audit**: Added `vercel.json` cron schedules (`reminders`, `calendar-sync`, `ai-jobs`, `digest`), strict Security Headers & CSP in `next.config.ts` (`frame-ancestors 'none'` internally, `frame-ancestors *` only on `/meet/*` embeds), Sentry envelope error capture (`src/lib/monitoring.ts`, `src/app/global-error.tsx`), `docs/PRODUCTION_LAUNCH.md` runbook, and programmatic RBAC route audit (`src/lib/rbac-audit.test.ts` — 98/98 tests passing across 26 suites).

## 2026-12-08 — Phase 5: AI Notes, Transcription & Minutes of Meeting (MoM)

### Added
- **Database Schema (`prisma/schema.prisma`, `20261208221000_phase5_ai_notes_transcription_mom`)**: Extended `Organization` (`dataRetentionDays`, `piiRedactionEnabled`), `Campaign` (`momTemplateType`, `momTemplateConfig`), and `Booking` (`aiConsentGranted`, `aiConsentGrantedAt`, `aiConsentGrantedByUserId`); added `AiProcessingJob` (`@@unique([recordingId, jobType])`), `MeetingTranscript`, `MeetingMom`, `BookingActionItem`, and `AiUsageLog`.
- **Deepgram Diarized Transcription & Idempotent Job Queue (`src/features/ai-mom/server/`)**: Deepgram Nova-2 integration (`language=multi` for English + Hindi/Hinglish, diarized speaker mapping, optional PII redaction) with automatic deterministic dev mock when `DEEPGRAM_API_KEY` is missing; queued, idempotent, retryable exponential-backoff worker (`/api/cron/ai-jobs`) scanning consent-granted `READY_FOR_TRANSCRIPTION` recordings.
- **Swappable Gemini AI MoM Provider & Campaign Templates (`src/features/ai-mom/`)**: `AiMomProvider` interface with `GeminiMomProvider` (`gemini-2.5-flash` JSON mode validated via strict Zod `MomOutputSchema`) and `MockMomProvider` dev fallback; Campaign Builder **AI MoM** tab (`PATCH /api/campaigns/[slug]/mom-template`) allowing Admins and assigned Managers to customize presets (`DISCOVERY`, `DEMO`, `EXECUTIVE`, `CUSTOM`), focus areas, and prompt instructions.
- **Booking Detail Sheet `Notes & AI MoM` Tab & Exports**: Consent toggle, Generate/Regenerate AI Notes, recording player / timeline synced with searchable diarized transcript (clicking `MM:SS` seeks playback), editable MoM & Sales Signals (budget, timeline, decision-maker, sentiment), checkable Action Items synced to live `/follow-ups`, host-approved branded MoM email (`BookingMomEmail` via Resend / Dev Console), Copy Markdown, and downloadable PDF (`pdf-lib`) & DOCX (`docx`) exports (`/api/bookings/[id]/notes/export?format=pdf|docx`).
- **Live Captions & Host-Only Live AI Assist (`/room/[bookingId]`)**: Consent-gated live captions (`CC`) broadcast over LiveKit DataChannel plus a private **Host-only** Live AI Sales Copilot side panel (rolling notes + suggested next questions; completely hidden from Guests in UI and strictly rejected with `403` on `/api/rooms/[bookingId]/ai-assist`).
- **Privacy, Retention, PII Redaction & Usage Cost Telemetry (`/settings`)**: Hard `assertAiConsentGranted` boundary guaranteeing zero recordings/transcripts ever leave DemandFlow Connect without explicit consent; Admin controls on `/settings` for per-org retention days, deterministic PII redaction (`pii-redactor.ts`), and metered AI spend (`AiUsageLog`).
- **Automated Tests**: Added `ai-job-queue.test.ts`, `mom-schema-and-pii.test.ts`, and `consent-gating.test.ts` (89/89 tests passing across 23 suites).

## 2026-12-08 — Phase 4: Video Meeting Rooms (LiveKit)

### Added
- **Database Schema (`prisma/schema.prisma`)**: Added `BookingStatus.IN_PROGRESS`, `Booking.roomStartedAt`/`roomEndedAt`, `RoomLobbyEntry` (`WAITING | ADMITTED | DENIED | LEFT`), `RoomMessage` (persistent chat + safe file links), and `MeetingRecording` (LiveKit Egress / local dev storage + `transcriptStatus: READY_FOR_TRANSCRIPTION` hook for Phase 5 AI MoM).
- **Server-Side LiveKit Tokens & Signed Guest Links (`src/features/rooms/`)**: Short-lived (15-min TTL) LiveKit JWTs minted server-side with `roomAdmin` + `roomRecord` for Hosts and standard media/data grants for Admitted Guests only; HMAC-SHA256 signed guest join links (`/room/[bookingId]?guestToken=...`) embedded in confirmation/reminder emails with zero account required; 10-minute pre-open window with host early-open override.
- **Video Meeting Room (`/room/[bookingId]`)**:
  - **Pre-Join**: Live camera/mic preview (`playsInline` for Mobile Safari), microphone/camera/speaker device pickers, editable display name, background blur (`@livekit/track-processors` with fallback), and graceful listen-only fallback on permission denial.
  - **Waiting Room / Lobby**: Guests wait until the host clicks **Admit** / **Deny** from the cyan lobby chip or toast notification.
  - **In-Call Stage**: Grid & Speaker view toggle, Screen Share, Mic/Cam/Blur controls, Raise Hand, animated Reactions via LiveKit DataChannel, cyan Connection-Quality telemetry pill, reconnect banner, host Mute/Remove participant moderation (`RoomServiceClient`), and persistent Chat + File Links panel.
  - **Recording & Consent**: Host-only recording via LiveKit Egress (S3-compatible storage when configured; local dev artifact under `./storage/recordings/` served via authenticated `/api/recordings/[id]/download`), pulsing crimson `REC` badge, visible recording consent banner to all participants, and LiveKit webhook receiver (`/api/webhooks/livekit`).
- **Auto Status Lifecycle, Booking Sheet & Live `/meetings` Hub**: Host join auto-sets booking status to `IN_PROGRESS`, ending sets `COMPLETED` (all logged to `AuditLog`); Booking Detail Side Sheet displays Join Room, Copy Guest Link, linked Recordings, and Chat count; `/meetings` lists live, upcoming, and completed rooms with recordings.
- **Automated Tests**: Added `room-token.test.ts`, `livekit-grants.test.ts`, and `lobby-and-lifecycle.test.ts` (74/74 tests passing across 20 suites).

## 2026-12-08 — Phase 3: External Public Booking, Meeting Types CRUD & Embeddable Widget

### Added
- **Schema & Seeding (`prisma/schema.prisma`, `prisma/seed.ts`)**: Added `MeetingType` model (`MeetingLocationType`: `GOOGLE_MEET | PHONE | IN_PERSON`, buffers, min notice, max days ahead, daily cap, custom intake questions, active toggle), extended `User` (`username`, `publicBio`, `publicNoIndex`), and updated `SlotHold` & `Booking` with nullable `meetingTypeId` + `holdSessionId` so external bookings share the exact same double-booking unique & GiST exclusion locks.
- **Meeting Types CRUD & SEO Settings (`/settings/meeting-types`)**: Per-rep CRUD with live slug generation, custom intake question builder, active toggle, per-rep `noindex` SEO toggle, and Embed & Share snippet modal (Inline iframe, Popup button script, and `postMessage` `"booked"` listener).
- **Rep Public Profile (`/meet/[username]`) & Live Public Booking (`/meet/[username]/[meetingType]`)**: Wired directly to PostgreSQL + `computeSlots` with visitor auto-detected timezone & switcher (`12h`/`24h`), 5-minute `SlotHold` countdown, live Google `freeBusy` re-check, Phase 2c confirmation email + `.ics` + 24h/1h reminders + signed `/booking/manage/[token]` link, and branded confirmation screen with Google Calendar, Outlook, and `.ics` download buttons.
- **Abuse Protection (`src/features/public-booking/`)**: Sliding-window per-IP rate limiting (`429` + `Retry-After`), Cloudflare Turnstile verification with automatic dev bypass when keys are unset, off-screen honeypot field, and email format / disposable-domain blocklist.
- **Embeddable Widget (`public/embed.js`, `?embed=true`)**: Borderless iframe mode + zero-dependency popup modal script emitting `{ source: "demandflow-connect", type: "booked", payload }` via `window.parent.postMessage`.
- **SEO & Dynamic OG Images**: Dynamic `generateMetadata` respecting per-rep `publicNoIndex` + dynamic 1200×630 PNG OG image at `/meet/[username]/[meetingType]/opengraph-image`.
- **Automated Tests**: Added `public-slots-timezone.test.ts`, `rate-limit-and-abuse.test.ts`, and `embed-widget.test.ts` (65/65 tests passing across 17 suites).

## 2026-12-08 — Phase 2c: Agent Dashboard, Master Calendar, Booking Lifecycle & Emails

### Added
- **Schema & Idempotent Reminder Queue (`prisma/schema.prisma`)**: Extended `Booking` (`prospectTimezone`, `cancellationReason`, `cancelledAt`, `outcomeNotes`, `rescheduleCount`, `icsSequence`) and added `BookingReminder` with `@@unique([bookingId, reminderType, recipientRole, scheduledFor])` for database-enforced reminder idempotency.
- **Agent Dashboard (`/agent`)**: Role-scoped Agent Desk with My Booking Stats KPI strip, My Campaigns (with copy + direct `/book/[bookingSlug]` links), Today's & Upcoming Bookings, Recent Activity `AuditLog`, and strict RBAC so `AGENT` sees only assigned campaigns.
- **Master Campaign Calendar (`/calendar`, `/api/calendar/bookings`)**: Live Postgres-backed Day / Week / Month views with campaign palette colours (`--camp-1`..`--camp-12`), live now-line, Client / Campaign / Rep / Status filters, strict `CAMPAIGN_MANAGER` client scoping (`client.managerId === actor.id`), and slide-over **Booking Detail Side Sheet**.
- **Booking Lifecycle & Public Signed Email Links (`/booking/manage/[token]`)**: Reschedule (re-checking availability + Google free/busy + Postgres GiST lock), Cancel, Mark Completed, and Mark No-show from both the Side Sheet and HMAC-SHA256 signed expiring email links; syncs updates/deletions to Google Calendar (`PATCH`/`DELETE`) when connected and logs every action to `AuditLog`.
- **Branded Emails & Idempotent Reminder Cron (`/api/cron/reminders`)**: Resend + React Email (`@react-email/components`) confirmation, 24h & 1h reminders, reschedule, and cancel notices with RFC 5545 `.ics` attachments (`REQUEST` / `CANCEL`), dev console preview fallback when `RESEND_API_KEY` is missing, atomic `PENDING -> PROCESSING -> SENT` claim lock, and recipient-timezone formatting across DST.
- **Automated Tests**: Added `manage-token.test.ts`, `ics.test.ts`, `reminder-timing.test.ts`, and `reschedule-conflict.test.ts` (54/54 tests across 14 suites).

## 2026-12-08 — Auth.js Adapter Fix & README Known Issues

### Fixed & Documented
- **Auth.js Prisma Adapter & Uninvited User Guard (`src/features/auth/server/adapter.ts`, `src/auth.ts`, `src/auth.config.ts`)**: Wrapped `PrismaAdapter` to map Auth.js `image` ↔ Prisma `avatarUrl` (fixing `Unknown argument 'image'`) and added invite-only OAuth sign-in guard redirecting unknown emails cleanly to `/signin?error=NotInvited` with unit tests (`adapter.test.ts`).
- **Google Primary Calendar Fallback (`src/features/calendar/server/google-client.ts`)**: Added `events.list` summary fallback for resolving primary calendar email under narrow scopes.
- **Documentation (`README.md`, `.env.example`)**: Added "Known issues" section documenting pending Google OAuth / live Google Calendar E2E verification and continuing local dev with `DEV_LOGIN=true`; documented `AUTH_URL` and `AUTH_TRUST_HOST` in `.env.example`.

## 2026-12-08 — Phase 2b: Google Calendar Integration & UTC Slot Engine

### Added
- **Database Schema & Kernel-Level Double-Booking Lock**: Added `CalendarConnection`, `BusyBlock`, `SlotHold` (`@@unique([hostUserId, startAt, endAt])`), and `Booking` models with PostgreSQL `btree_gist` exclusion constraint (`booking_no_overlap_per_host`) preventing overlapping `CONFIRMED` bookings per host.
- **AES-256-GCM Refresh Token Encryption (`src/features/calendar/server/token-crypto.ts`)**: Encrypts per-rep Google OAuth refresh tokens at rest with random 12-byte IVs and auth tags (`token-crypto.test.ts`).
- **Pure UTC `computeSlots()` Engine (`src/features/scheduling/lib/compute-slots.ts`)**: Deterministic UTC availability math combining working hours, buffers, min notice, max days ahead, daily cap per rep, blackout dates, Google busy blocks, confirmed bookings, and active 5-minute holds; renders in viewer's timezone with full US (`America/New_York`), India (`Asia/Kolkata`), and UK (`Europe/London`) DST transition unit tests (`compute-slots.test.ts`).
- **Google Calendar OAuth, 10m Cache, Webhook & Polling Sync**: Narrow scopes (`calendar.freebusy` + `calendar.events`), batched `freeBusy.query` (up to 50 calendars) cached in `BusyBlock` for 10 minutes, `/api/integrations/google/connect` & `/callback`, `/api/webhooks/google-calendar`, `/api/cron/calendar-sync`, graceful revoked-token (`REVOKED`) handling, and Settings Integrations UI.
- **Live Agent Slot Picker (`/book/[bookingSlug]`)**: Wired to real computed slots, live viewer timezone selector, real 5-minute Postgres `SlotHold` countdown (`/api/campaigns/[slug]/holds`), live pre-confirm `freeBusy.query` re-check, duplicate prospect detection, atomic booking creation (`/api/campaigns/[slug]/bookings`), and Google Calendar `events.insert` with prospect invited.

## 2026-12-08 — Brand Identity: DemandFlow Connect

### Changed
- Rebranded product everywhere from **DemandFlow Meet** to **DemandFlow Connect** (keeping workspace name **TaRaj Global**): `package.json`, `README.md`, `Dockerfile`, `docker-compose.yml`, `.env.example`, `prisma/schema.prisma`, `prisma/seed.ts`, `src/app/layout.tsx`, sidebar, command palette, sign-in page, public booking page, expired link screen, email sender defaults, and `/design-system`.
- Added product tagline **"One Platform. Every Meeting. Every Opportunity."** using design system tokens across `/signin`, the public booking page footer, `README.md`, and site metadata description.
- Updated [icon.svg](file:///d:/DemandFlow%20Meet/src/app/icon.svg) and [brand-mark.tsx](file:///d:/DemandFlow%20Meet/src/components/shell/brand-mark.tsx) with a new `BrandWordmark` reading **DemandFlow Connect**.

## 2026-12-07 — Phase 2a: Clients & Campaigns Management + Tabbed Campaign Builder

### Added
- **Schema Refinements (`prisma/schema.prisma`)**: Added explicit `Client.managerId` (`ClientManager` relation, separate from `leadOwnerId`), `Client.archivedAt` & `Campaign.archivedAt` for soft-archiving (never hard deleting), and `CampaignSlugHistory` for rotated booking URLs.
- **Transactional Code Generation (`src/features/clients/server/tx-retry.ts`)**: Client 4-digit codes, sequential `XXXX-NN` campaign codes, and random booking slugs generate inside Prisma `$transaction` with automatic retry on `P2002` unique constraint conflicts (`withUniqueRetry`).
- **Clients & Contacts CRUD (`/clients`, `/clients/[id]`)**: Live Prisma table with 4-digit code search, status & archived filters, explicit Campaign Manager RBAC (`assertCanEditClient` checks `client.managerId === actor.id` for `CAMPAIGN_MANAGER`), Client Detail page with Campaigns/Contacts/Notes tabs, Contacts CRUD, and soft-archive/restore.
- **Campaigns Directory & 5-Tab Campaign Builder (`/campaigns`, `/campaigns/[id]`)**: Basics (with 12-colour palette selector), Team (assigned Reps with round-robin weights + Agents), Rules (duration, buffers, caps, timezone, weekday working hours, blackout dates), drag-to-reorder Intake Form Builder (`Framer Motion Reorder` + accessible Up/Down controls), and Booking Link manager (copy, rotate slug into `CampaignSlugHistory`, set/clear expiry).
- **Expired Link Experience (`/book/[bookingSlug]`)**: Rotated, date-expired, and archived campaign links resolve cleanly via `resolveBookingSlug()` to a dedicated Calm Command Centre "Booking link expired" page (`LinkExpiredView`) rather than a 404.
- **Unit Tests**: Added `tx-retry.test.ts` (P2002 concurrent conflict retries) and `client-service.test.ts` (explicit `managerId` RBAC enforcement).

## 2026-12-07 — Phase 1 Hardening (Fail-Loud Postgres & Production DEV_LOGIN Guard)

### Hardened
- **Removed in-memory `dev-store` fallback**: Deleted `src/features/team/server/dev-store.ts`; `getPrisma()` and `assertDatabaseConfigured()` in `src/lib/db.ts` now fail loudly if `DATABASE_URL` is missing, and all Auth.js + Team + AuditLog flows query PostgreSQL exclusively via Prisma.
- **Strict `DEV_LOGIN` production guard**: Seeded-role sign-in (`dev-role` provider) is now strictly gated on `NODE_ENV === "development" && DEV_LOGIN === "true"` (`src/features/auth/lib/dev-login.ts`), always disabled in production builds regardless of env flags; `AUTH_SECRET` also no longer falls back to a default in production.
- **Security & hygiene tests**: Added `src/features/auth/lib/dev-login.test.ts` (verifying `DEV_LOGIN` is off in production and missing `DATABASE_URL` throws loudly) and `src/lib/security.test.ts` (verifying `.gitignore` ignores `.env` / `.env.local` / `.env.*.local`, `dev-store.ts` is absent, and zero live credentials exist in source files).

## 2026-12-07 — Phase 1: Foundations (Prisma, Auth.js v5, RBAC, Team Management)

### Added
- **Multi-tenant Prisma PostgreSQL Schema (`prisma/schema.prisma`)**: Added `Organization`, `User` (`Role`: `ADMIN | CAMPAIGN_MANAGER | REP | AGENT | CLIENT_VIEWER`), Auth.js tables (`Account`, `Session`, `VerificationToken`), `AuditLog`, `Client` (unique 4-digit code per org), `Contact`, `Campaign` (unique `XXXX-NN` code per org + random `bookingSlug`), `CampaignRules`, `CampaignMember`, and `IntakeField` — every domain table carrying UUID `id`, `orgId`, `createdAt`, `updatedAt`, and `@@index([orgId])`.
- **Idempotent Seed Script (`prisma/seed.ts`)**: Seeds `TaRaj Global`, users across all 5 RBAC roles, clients `1010`–`1068`, and 4 live campaigns with rules, rep/agent memberships, and intake fields.
- **Auth.js v5 (`src/auth.ts`, `src/auth.config.ts`, `src/middleware.ts`)**: Configured Google Workspace OAuth, Resend email magic links, first-sign-in automatic Organization + `ADMIN` bootstrap, Edge-safe route middleware, and a Calm Command Centre `/signin` page.
- **Server-Side RBAC (`src/features/auth/server/permissions.ts`)**: Built `requireRole(session, allowedRoles[])` and `assertOrgScope()` enforced across Server Components, Server Actions, and `/api/team` Route Handlers, with comprehensive Vitest unit tests (`permissions.test.ts`, `codes.test.ts`).
- **Settings > Team Console (`/settings`)**: Server-guarded `ADMIN`-only team management using our design system `DataTable`, invite `Dialog`, inline role `Select`, remove action, and live `AuditLog` feed; non-Admin roles (including `AGENT`) receive a styled `403 Access Denied` response.
- **Deployment Packaging**: Added multi-stage `Dockerfile`, `.dockerignore`, `docker-compose.yml` (local Postgres 16), updated `.env.example`, and Vercel / Google Cloud Run deployment guides in `README.md`.

## 2026-12-07 — Visual Craft Refinements (Pass 2)

### Refined
- **Dashboard Hero & Dev QA Drawer**: Removed the `Live / Loading / Empty / Error` state switcher from the production Dashboard hero and moved it into a dev-only floating drawer (`NODE_ENV !== "production"`) while adding a permanent interactive Page State Patterns switcher on `/design-system`.
- **Today's Meetings Timeline**: Merged `Live` and `REC` into a single compact telemetry capsule and moved the `1 in lobby` chip onto the host row so meeting titles display cleanly without truncating at `1440px`.
- **Bookings by Campaign Chart**: Added subtle monospace Y-axis scale ticks (`0`, `5`, `10`, `15`), a floating glass hover breakdown card tracking the hovered/active day, and crisp top-edge luminance highlights on stacked segments.
- **Agent Slot Picker Mobile UX**: Replaced the wrapped 3-column mobile day grid with a horizontal snap-scroll day strip and compact mobile rep filters so today stays in view and open slots appear immediately above the fold at `375px`.
- **Public Booking Page**: Replaced the developer-facing slug badge with a cleaner `Discovery · 30m` pill and added a bottom fade mask with a hidden scrollbar on the scrollable time-slot column.
- **Avatars**: Upgraded initials-only avatars to rich multi-stop tonal radial gradients and luminous tonal inner rings driven strictly by CSS variables (no stock photos, zero hardcoded hex).
- **`/design-system` Mobile Swatches**: Stacked token usage notes underneath token names below `sm` and enforced `whitespace-nowrap` on CSS custom property identifiers so token names never break mid-word.

## 2026-12-07 — Design System, App Shell & Signature Booking Prototypes

### Added
- Saved `docs/PROJECT_BRIEF.md` from the development plan and bootstrapped Next.js 15 (App Router, TypeScript strict, Tailwind CSS v4, shadcn/ui primitives, Framer Motion, cmdk, Lucide, Vitest).
- Created the **Calm Command Centre** design token system in `src/app/globals.css` and `src/lib/tokens.ts` with dark-first deep ink surfaces (`#0B0D12`), equally polished light mode (`#F6F7F9`), electric indigo-violet primary accent (`#6D5EF6`), live-only cyan telemetry (`#22D3EE`), semantic tokens, 12-colour campaign palette, hairline borders, subtle noise texture, radial hero glows, and floating glass rules.
- Built 17+ accessible UI components (`Button`, `Input`, `Select`, `Combobox`, `DatePicker`, `Badge`/`StatusPill`/`CampaignBadge`, `Avatar`/`AvatarStack`, `Card`, `KpiCard` with sparkline, `DataTable` with sticky header & filters, `AnimatedTabs`, spring `Sheet`, glass `Dialog`, `Toast` with Lobby Admit/Deny actions, `Tooltip` with `<kbd>` shortcuts, content-shaped `Skeleton`, `EmptyState`) and Framer Motion primitives (`PageTransition`, `StaggerList`, `LivePulseDot`, `StreamingText`, `CheckmarkDraw`) respecting `prefers-reduced-motion`.
- Built `/design-system` interactive token & component showroom with instant Dark/Light toggle.
- Built the App Shell (collapsible sidebar with workspace switcher & active-item glow, top bar with global search, live status pill, Start Meeting button, notifications, theme toggle) and `Ctrl/Cmd+K` glass Command Palette (`cmdk`).
- Built the Home Dashboard (`/`) bento grid with Today's Meetings timeline (live ticking countdowns), Bookings by Campaign stacked bar, Show-Rate KPI & sparklines, MoMs Awaiting Approval, Overdue Follow-ups, and Live/Loading/Empty/Error state previewer.
- Built the Agent Slot Picker (`/book/1010-02-x7k2p`) with horizontal day strip & density bars, rep-avatar slot grid with cross-slot rep hover highlighting, 5-minute circular ring countdown hold, intake form with duplicate warning, and animated checkmark-draw confirmation.
- Built the Public Booking Page (`/meet/arjun-mehta/discovery-30`) with mobile-first split layout, host card, month calendar, auto-detected guest timezone combobox, and animated confirmation flow.
- Added Vitest suite (`src/lib/tokens.test.ts`) verifying 12-colour campaign palette and enforcing zero hard-coded hex values in TSX components/pages.
- Added bespoke SVG app icon (`src/app/icon.svg`) and applied visual QA polish fixes from browser screenshot audit: eliminated mobile topbar search/theme-toggle overlap at `375px`, prevented KPI delta text wrapping at `1440px`, aligned dashboard hero action bar, removed trailing middot in live meeting metadata, rendered `.ics` as clean monospace `<code>`, made Design System surface description theme-aware, and hid native mobile tab scrollbar chrome.
