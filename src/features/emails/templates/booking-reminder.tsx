import * as React from "react";
import { Button, Link, Section, Text } from "@react-email/components";
import { EMAIL_TOKENS } from "../lib/email-tokens";
import { DemandFlowEmailLayout } from "./email-layout";

export interface BookingReminderEmailProps {
  recipientName: string;
  leadLabel: "24 hours" | "1 hour";
  campaignLabel: string;
  clientName: string;
  hostName: string;
  prospectName: string;
  dateLabel: string;
  timeRangeLabel: string;
  timezoneLabel: string;
  roomUrl: string;
  rescheduleUrl: string;
  cancelUrl: string;
}

export function BookingReminderEmail(props: BookingReminderEmailProps) {
  return (
    <DemandFlowEmailLayout
      preview={`Reminder (${props.leadLabel}): ${props.campaignLabel} — ${props.timeRangeLabel}`}
      badgeLabel={`Starts in ${props.leadLabel}`}
      badgeTone="warning"
      heading={`Upcoming meeting in ${props.leadLabel}`}
    >
      <Text
        style={{
          margin: "0 0 18px",
          fontSize: "14px",
          lineHeight: "22px",
          color: EMAIL_TOKENS.fgSecondary,
        }}
      >
        Hi {props.recipientName}, quick reminder for your upcoming{" "}
        <strong style={{ color: EMAIL_TOKENS.fgPrimary }}>{props.campaignLabel}</strong>{" "}
        session ({props.clientName}).
      </Text>

      <Section
        style={{
          backgroundColor: EMAIL_TOKENS.bgSubtle,
          border: `1px solid ${EMAIL_TOKENS.borderSubtle}`,
          borderRadius: "10px",
          padding: "16px 18px",
          marginBottom: "20px",
        }}
      >
        <Text style={{ margin: "0 0 6px", fontSize: "11px", color: EMAIL_TOKENS.fgTertiary, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Time in your timezone ({props.timezoneLabel})
        </Text>
        <Text style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: 600, color: EMAIL_TOKENS.fgPrimary }}>
          {props.dateLabel} · {props.timeRangeLabel}
        </Text>
        <Text style={{ margin: "0 0 10px", fontSize: "13px", color: EMAIL_TOKENS.fgSecondary }}>
          Participants: {props.prospectName} &amp; {props.hostName}
        </Text>
        <Link href={props.roomUrl} style={{ fontSize: "13px", fontFamily: EMAIL_TOKENS.fontMono, color: EMAIL_TOKENS.accent }}>
          Join room: {props.roomUrl}
        </Link>
      </Section>

      <Section>
        <Button
          href={props.roomUrl}
          style={{
            backgroundColor: EMAIL_TOKENS.accent,
            color: EMAIL_TOKENS.accentText,
            fontSize: "13px",
            fontWeight: 600,
            padding: "10px 18px",
            borderRadius: "8px",
            textDecoration: "none",
            display: "inline-block",
            marginRight: "10px",
          }}
        >
          Open meeting room
        </Button>
        <Link
          href={props.rescheduleUrl}
          style={{
            fontSize: "13px",
            color: EMAIL_TOKENS.fgSecondary,
            marginRight: "14px",
          }}
        >
          Reschedule
        </Link>
        <Link
          href={props.cancelUrl}
          style={{
            fontSize: "13px",
            color: EMAIL_TOKENS.fgTertiary,
          }}
        >
          Cancel
        </Link>
      </Section>
    </DemandFlowEmailLayout>
  );
}
