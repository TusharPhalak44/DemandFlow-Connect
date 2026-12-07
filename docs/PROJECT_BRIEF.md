# Meeting & Booking Portal: project brief

We are building a web app with two faces:
1. Internal campaign booking: clients have unique 4-digit codes (e.g. 1010). Each client has campaigns (appointment generation, demo booking, etc.) with code like 1010-02 and a private booking URL. Agents open the URL, see open slots computed from assigned reps' Google Calendar free/busy, and book meetings with an intake form.
2. External meetings: public booking pages, a video meeting room with waiting room and host approval, recording, in-meeting chat, live transcript, AI-generated minutes of meeting (MoM), and follow-ups.

Stack (do not change without asking):
- Next.js (App Router) + TypeScript strict, Tailwind CSS, shadcn/ui, FullCalendar for calendar views
- PostgreSQL + Prisma, Auth.js (Google provider + email magic link)
- Inngest for background jobs, LiveKit Cloud for video, Deepgram for speech to text, Gemini API for AI notes (behind an `ai` service module so the provider can be swapped), Resend + React Email for email, Google Calendar API v3
- Zod for all input validation; date-fns-tz for time zones; store all times in UTC

Rules:
- Multi-tenant: every table has org_id and every query filters by it.
- Roles: admin, campaign_manager, rep, agent, client_viewer; guests have no account. Check permissions on the server in every action and route, never only in the UI.
- Secrets only in environment variables; list each new one in .env.example.
- Encrypt OAuth refresh tokens at rest.
- Write unit tests (Vitest) for business logic and Playwright tests for key flows.
- Keep files small and organised by feature: `src/features/<feature>/{components,server,lib}`.
- After each task, update `docs/CHANGELOG.md` and tell me what to test.
