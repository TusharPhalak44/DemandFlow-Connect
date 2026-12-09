import crypto from "node:crypto";
import * as React from "react";
import { Resend } from "resend";
import { render } from "@react-email/components";
import {
  buildBookingManageUrl,
  createBookingManageToken,
} from "@/features/bookings/lib/manage-token";
import {
  buildGuestRoomJoinUrl,
  buildHostRoomUrl,
  createGuestRoomToken,
} from "@/features/rooms/lib/room-token";
import { formatRecipientMeetingTime } from "@/features/reminders/lib/reminder-timing";
import { buildBookingIcs } from "../lib/ics";
import { BookingConfirmationEmail } from "../templates/booking-confirmation";
import { BookingReminderEmail } from "../templates/booking-reminder";
import { BookingRescheduledEmail } from "../templates/booking-rescheduled";
import { BookingCancelledEmail } from "../templates/booking-cancelled";
import { BookingMomEmail } from "../templates/booking-mom";
import { DigestSummaryEmail } from "../templates/digest-summary";

export interface EmailAttachment {
  filename: string;
  content: string;
  contentType?: string;
}

export interface SendEmailResult {
  mode: "resend" | "console";
  id: string;
}

export interface BookingEmailContext {
  bookingId: string;
  orgId: string;
  campaignCode: string;
  campaignName: string;
  clientName: string;
  hostName: string;
  hostEmail: string;
  hostTimezone: string;
  prospectName: string;
  prospectEmail: string;
  prospectTimezone: string;
  startAt: Date;
  endAt: Date;
  icsSequence: number;
}

function getAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

export function buildBookingRoomUrl(_campaignCode: string, bookingId: string): string {
  return buildHostRoomUrl(bookingId, getAppBaseUrl());
}

export function buildRecipientRoomUrl(
  ctx: BookingEmailContext,
  recipientRole: "prospect" | "rep",
): string {
  if (recipientRole === "rep") {
    return buildHostRoomUrl(ctx.bookingId, getAppBaseUrl());
  }
  const guestToken = createGuestRoomToken({
    bookingId: ctx.bookingId,
    orgId: ctx.orgId,
    guestName: ctx.prospectName,
    guestEmail: ctx.prospectEmail,
    bookingEndAt: ctx.endAt,
  });
  return buildGuestRoomJoinUrl(ctx.bookingId, guestToken, getAppBaseUrl());
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

async function deliverEmail(params: {
  to: string;
  subject: string;
  react: React.ReactElement;
  attachments?: EmailAttachment[];
  meta?: Record<string, string>;
}): Promise<SendEmailResult> {
  const from =
    process.env.EMAIL_FROM?.trim() ||
    "DemandFlow Connect <noreply@tarajglobal.io>";
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const html = await render(params.react);
  const text = await render(params.react, { plainText: true });

  if (!apiKey) {
    const devId = `dev-${crypto.randomBytes(6).toString("hex")}`;
    const divider = "─".repeat(64);
    console.info(
      [
        `\n[DemandFlow Connect · Dev Mailer (RESEND_API_KEY unset)] ${devId}`,
        divider,
        `From:    ${from}`,
        `To:      ${params.to}`,
        `Subject: ${params.subject}`,
        ...(params.attachments?.length
          ? [`Attach:  ${params.attachments.map((a) => `${a.filename} (${a.content.length} bytes)`).join(", ")}`]
          : []),
        ...(params.meta
          ? Object.entries(params.meta).map(([k, v]) => `${k}: ${v}`)
          : []),
        divider,
        text.trim(),
        divider,
      ].join("\n"),
    );
    return { mode: "console", id: devId };
  }

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from,
    to: [params.to],
    subject: params.subject,
    html,
    text,
    attachments: params.attachments?.map((a) => ({
      filename: a.filename,
      content: Buffer.from(a.content, "utf8"),
      contentType: a.contentType ?? "text/calendar; charset=utf-8",
    })),
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return { mode: "resend", id: data?.id ?? `resend-${Date.now()}` };
}

function buildActionLinks(ctx: BookingEmailContext, recipientRole: "prospect" | "rep", recipientEmail: string) {
  const token = createBookingManageToken({
    bookingId: ctx.bookingId,
    orgId: ctx.orgId,
    action: "manage",
    recipientRole,
    recipientEmail,
    bookingEndAt: ctx.endAt,
  });
  return {
    rescheduleUrl: buildBookingManageUrl(token, "reschedule"),
    cancelUrl: buildBookingManageUrl(token, "cancel"),
  };
}

export async function sendBookingConfirmationEmails(ctx: BookingEmailContext) {
  const roomUrl = buildBookingRoomUrl(ctx.campaignCode, ctx.bookingId);
  const campaignLabel = `${ctx.campaignCode} · ${ctx.campaignName}`;
  const ics = buildBookingIcs({
    bookingId: ctx.bookingId,
    method: "REQUEST",
    sequence: ctx.icsSequence,
    startAtUtc: ctx.startAt,
    endAtUtc: ctx.endAt,
    summary: `${campaignLabel} — ${ctx.prospectName}`,
    description: `DemandFlow Connect meeting with ${ctx.hostName} (${ctx.clientName}).\nRoom: ${roomUrl}\nOne Platform. Every Meeting. Every Opportunity.`,
    location: roomUrl,
    organizerName: ctx.hostName,
    organizerEmail: ctx.hostEmail,
    attendeeName: ctx.prospectName,
    attendeeEmail: ctx.prospectEmail,
  });

  const recipients: Array<{
    role: "prospect" | "rep";
    name: string;
    email: string;
    timezone: string;
  }> = [
    {
      role: "prospect",
      name: ctx.prospectName,
      email: ctx.prospectEmail,
      timezone: ctx.prospectTimezone,
    },
    {
      role: "rep",
      name: ctx.hostName,
      email: ctx.hostEmail,
      timezone: ctx.hostTimezone,
    },
  ];

  const results = await Promise.allSettled(
    recipients.map((r) => {
      const formatted = formatRecipientMeetingTime(ctx.startAt, ctx.endAt, r.timezone);
      const { rescheduleUrl, cancelUrl } = buildActionLinks(ctx, r.role, r.email);
      const recipientRoomUrl = buildRecipientRoomUrl(ctx, r.role);

      return deliverEmail({
        to: r.email,
        subject: `Confirmed: ${campaignLabel} · ${formatted.dateLabel} (${formatted.timeRangeLabel})`,
        react: React.createElement(BookingConfirmationEmail, {
          recipientName: r.name,
          campaignLabel,
          clientName: ctx.clientName,
          hostName: ctx.hostName,
          prospectName: ctx.prospectName,
          dateLabel: formatted.dateLabel,
          timeRangeLabel: formatted.timeRangeLabel,
          timezoneLabel: `${formatted.tzShort} · ${r.timezone}`,
          roomUrl: recipientRoomUrl,
          rescheduleUrl,
          cancelUrl,
        }),
        attachments: [
          {
            filename: `demandflow-booking-${ctx.bookingId.slice(0, 8)}.ics`,
            content: ics,
            contentType: "text/calendar; charset=utf-8; method=REQUEST",
          },
        ],
        meta: {
          Room: recipientRoomUrl,
          Reschedule: rescheduleUrl,
          Cancel: cancelUrl,
        },
      });
    }),
  );

  return results;
}

export async function sendBookingRescheduledEmails(
  ctx: BookingEmailContext,
  previousStartAt: Date,
  previousEndAt: Date,
  reason?: string | null,
) {
  const roomUrl = buildBookingRoomUrl(ctx.campaignCode, ctx.bookingId);
  const campaignLabel = `${ctx.campaignCode} · ${ctx.campaignName}`;
  const ics = buildBookingIcs({
    bookingId: ctx.bookingId,
    method: "REQUEST",
    sequence: ctx.icsSequence,
    startAtUtc: ctx.startAt,
    endAtUtc: ctx.endAt,
    summary: `${campaignLabel} — ${ctx.prospectName}`,
    description: `Rescheduled DemandFlow Connect meeting with ${ctx.hostName} (${ctx.clientName}).\nRoom: ${roomUrl}`,
    location: roomUrl,
    organizerName: ctx.hostName,
    organizerEmail: ctx.hostEmail,
    attendeeName: ctx.prospectName,
    attendeeEmail: ctx.prospectEmail,
  });

  const recipients: Array<{
    role: "prospect" | "rep";
    name: string;
    email: string;
    timezone: string;
  }> = [
    {
      role: "prospect",
      name: ctx.prospectName,
      email: ctx.prospectEmail,
      timezone: ctx.prospectTimezone,
    },
    {
      role: "rep",
      name: ctx.hostName,
      email: ctx.hostEmail,
      timezone: ctx.hostTimezone,
    },
  ];

  return Promise.allSettled(
    recipients.map((r) => {
      const prevFmt = formatRecipientMeetingTime(previousStartAt, previousEndAt, r.timezone);
      const nextFmt = formatRecipientMeetingTime(ctx.startAt, ctx.endAt, r.timezone);
      const { rescheduleUrl, cancelUrl } = buildActionLinks(ctx, r.role, r.email);
      const recipientRoomUrl = buildRecipientRoomUrl(ctx, r.role);

      return deliverEmail({
        to: r.email,
        subject: `Rescheduled: ${campaignLabel} → ${nextFmt.dateLabel} (${nextFmt.timeRangeLabel})`,
        react: React.createElement(BookingRescheduledEmail, {
          recipientName: r.name,
          campaignLabel,
          clientName: ctx.clientName,
          hostName: ctx.hostName,
          prospectName: ctx.prospectName,
          previousFullLabel: prevFmt.fullLabel,
          newDateLabel: nextFmt.dateLabel,
          newTimeRangeLabel: nextFmt.timeRangeLabel,
          timezoneLabel: `${nextFmt.tzShort} · ${r.timezone}`,
          reason,
          roomUrl: recipientRoomUrl,
          rescheduleUrl,
          cancelUrl,
        }),
        attachments: [
          {
            filename: `demandflow-booking-${ctx.bookingId.slice(0, 8)}-v${ctx.icsSequence}.ics`,
            content: ics,
            contentType: "text/calendar; charset=utf-8; method=REQUEST",
          },
        ],
        meta: {
          Room: recipientRoomUrl,
          Reschedule: rescheduleUrl,
          Cancel: cancelUrl,
        },
      });
    }),
  );
}

export async function sendBookingCancelledEmails(
  ctx: BookingEmailContext,
  reason?: string | null,
) {
  const campaignLabel = `${ctx.campaignCode} · ${ctx.campaignName}`;
  const ics = buildBookingIcs({
    bookingId: ctx.bookingId,
    method: "CANCEL",
    sequence: ctx.icsSequence,
    startAtUtc: ctx.startAt,
    endAtUtc: ctx.endAt,
    summary: `Cancelled: ${campaignLabel} — ${ctx.prospectName}`,
    description: reason
      ? `Meeting cancelled. Reason: ${reason}`
      : "Meeting cancelled via DemandFlow Connect.",
    organizerName: ctx.hostName,
    organizerEmail: ctx.hostEmail,
    attendeeName: ctx.prospectName,
    attendeeEmail: ctx.prospectEmail,
  });

  const recipients = [
    { name: ctx.prospectName, email: ctx.prospectEmail, timezone: ctx.prospectTimezone },
    { name: ctx.hostName, email: ctx.hostEmail, timezone: ctx.hostTimezone },
  ];

  return Promise.allSettled(
    recipients.map((r) => {
      const fmt = formatRecipientMeetingTime(ctx.startAt, ctx.endAt, r.timezone);
      return deliverEmail({
        to: r.email,
        subject: `Cancelled: ${campaignLabel} (${fmt.dateLabel})`,
        react: React.createElement(BookingCancelledEmail, {
          recipientName: r.name,
          campaignLabel,
          clientName: ctx.clientName,
          hostName: ctx.hostName,
          prospectName: ctx.prospectName,
          cancelledFullLabel: fmt.fullLabel,
          reason,
        }),
        attachments: [
          {
            filename: `demandflow-cancel-${ctx.bookingId.slice(0, 8)}.ics`,
            content: ics,
            contentType: "text/calendar; charset=utf-8; method=CANCEL",
          },
        ],
      });
    }),
  );
}

export async function sendSingleBookingReminderEmail(params: {
  ctx: BookingEmailContext;
  reminderType: "REMINDER_24H" | "REMINDER_1H";
  recipientRole: "PROSPECT" | "REP";
  recipientEmail: string;
  recipientTimezone: string;
}): Promise<SendEmailResult> {
  const { ctx } = params;
  const campaignLabel = `${ctx.campaignCode} · ${ctx.campaignName}`;
  const leadLabel = params.reminderType === "REMINDER_24H" ? "24 hours" : "1 hour";
  const recipientName =
    params.recipientRole === "PROSPECT" ? ctx.prospectName : ctx.hostName;
  const formatted = formatRecipientMeetingTime(
    ctx.startAt,
    ctx.endAt,
    params.recipientTimezone,
  );
  const { rescheduleUrl, cancelUrl } = buildActionLinks(
    ctx,
    params.recipientRole === "PROSPECT" ? "prospect" : "rep",
    params.recipientEmail,
  );

  const recipientRoomUrl = buildRecipientRoomUrl(
    ctx,
    params.recipientRole === "PROSPECT" ? "prospect" : "rep",
  );

  return deliverEmail({
    to: params.recipientEmail,
    subject: `Reminder (${leadLabel}): ${campaignLabel} · ${formatted.timeRangeLabel} ${formatted.tzShort}`,
    react: React.createElement(BookingReminderEmail, {
      recipientName,
      leadLabel,
      campaignLabel,
      clientName: ctx.clientName,
      hostName: ctx.hostName,
      prospectName: ctx.prospectName,
      dateLabel: formatted.dateLabel,
      timeRangeLabel: formatted.timeRangeLabel,
      timezoneLabel: `${formatted.tzShort} · ${params.recipientTimezone}`,
      roomUrl: recipientRoomUrl,
      rescheduleUrl,
      cancelUrl,
    }),
    meta: {
      Lead: leadLabel,
      Timezone: params.recipientTimezone,
      Room: recipientRoomUrl,
      Reschedule: rescheduleUrl,
      Cancel: cancelUrl,
    },
  });
}

export async function sendBookingMomEmails(params: {
  bookingId: string;
  meetingTitle: string;
  meetingDateLabel: string;
  hostName: string;
  hostEmail: string;
  contactName: string;
  contactEmail: string;
  summary: string;
  keyPoints: string[];
  decisions: string[];
  nextSteps: string[];
  actionItems: Array<{
    title: string;
    ownerName: string;
    dueDate: string | null;
    completed: boolean;
  }>;
}) {
  const recipients = [
    { name: params.contactName, email: params.contactEmail },
    ...(params.hostEmail.toLowerCase() !== params.contactEmail.toLowerCase()
      ? [{ name: params.hostName, email: params.hostEmail }]
      : []),
  ];

  const results = await Promise.all(
    recipients.map((r) =>
      deliverEmail({
        to: r.email,
        subject: `Minutes of Meeting: ${params.meetingTitle}`,
        react: React.createElement(BookingMomEmail, {
          recipientName: r.name,
          meetingTitle: params.meetingTitle,
          meetingDateLabel: params.meetingDateLabel,
          hostName: params.hostName,
          contactName: params.contactName,
          summary: params.summary,
          keyPoints: params.keyPoints,
          decisions: params.decisions,
          nextSteps: params.nextSteps,
          actionItems: params.actionItems,
        }),
        meta: {
          Booking: params.bookingId,
          ActionItems: String(params.actionItems.length),
        },
      }),
    ),
  );

  return results;
}

export async function sendDigestSummaryEmail(params: {
  to: string;
  recipientName: string;
  orgName: string;
  dateLabel: string;
  newBookingsCount: number;
  noShowsCount: number;
  overdueActionItemsCount: number;
  highlights: Array<{ label: string; detail: string }>;
}) {
  return deliverEmail({
    to: params.to,
    subject: `DemandFlow Digest (${params.dateLabel}): ${params.newBookingsCount} booked · ${params.noShowsCount} no-shows · ${params.overdueActionItemsCount} overdue`,
    react: React.createElement(DigestSummaryEmail, {
      recipientName: params.recipientName,
      orgName: params.orgName,
      dateLabel: params.dateLabel,
      newBookingsCount: params.newBookingsCount,
      noShowsCount: params.noShowsCount,
      overdueActionItemsCount: params.overdueActionItemsCount,
      highlights: params.highlights,
    }),
    meta: {
      Org: params.orgName,
      NewBookings: String(params.newBookingsCount),
      OverdueItems: String(params.overdueActionItemsCount),
    },
  });
}
