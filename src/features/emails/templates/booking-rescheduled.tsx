import * as React from "react";
import { Button, Link, Section, Text } from "@react-email/components";
import { EMAIL_TOKENS } from "../lib/email-tokens";
import { DemandFlowEmailLayout } from "./email-layout";

export interface BookingRescheduledEmailProps {
  recipientName: string;
  campaignLabel: string;
  clientName: string;
  hostName: string;
  prospectName: string;
  previousFullLabel: string;
  newDateLabel: string;
  newTimeRangeLabel: string;
  timezoneLabel: string;
  reason?: string | null;
  roomUrl: string;
  rescheduleUrl: string;
  cancelUrl: string;
}

export function BookingRescheduledEmail(props: BookingRescheduledEmailProps) {
  return (
    <DemandFlowEmailLayout
      preview={`Rescheduled: ${props.campaignLabel} moved to ${props.newDateLabel} (${props.newTimeRangeLabel})`}
      badgeLabel="Meeting Rescheduled"
      badgeTone="accent"
      heading={`Updated time for ${props.campaignLabel}`}
    >
      <Text
        style={{
          margin: "0 0 18px",
          fontSize: "14px",
          lineHeight: "22px",
          color: EMAIL_TOKENS.fgSecondary,
        }}
      >
        Hi {props.recipientName}, your meeting with{" "}
        <strong style={{ color: EMAIL_TOKENS.fgPrimary }}>{props.hostName}</strong>{" "}
        ({props.clientName}) has been moved to a new slot. An updated calendar invite (.ics) is attached.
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
        <Text style={{ margin: "0 0 4px", fontSize: "11px", color: EMAIL_TOKENS.fgTertiary, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Previous time
        </Text>
        <Text
          style={{
            margin: "0 0 12px",
            fontSize: "13px",
            color: EMAIL_TOKENS.fgTertiary,
            textDecoration: "line-through",
          }}
        >
          {props.previousFullLabel}
        </Text>

        <Text style={{ margin: "0 0 4px", fontSize: "11px", color: EMAIL_TOKENS.success, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          New confirmed time ({props.timezoneLabel})
        </Text>
        <Text style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: 600, color: EMAIL_TOKENS.fgPrimary }}>
          {props.newDateLabel} · {props.newTimeRangeLabel}
        </Text>

        {props.reason && (
          <Text style={{ margin: "0 0 10px", fontSize: "12px", color: EMAIL_TOKENS.fgSecondary }}>
            Note: {props.reason}
          </Text>
        )}

        <Link href={props.roomUrl} style={{ fontSize: "13px", fontFamily: EMAIL_TOKENS.fontMono, color: EMAIL_TOKENS.accent }}>
          {props.roomUrl}
        </Link>
      </Section>

      <Section>
        <Button
          href={props.rescheduleUrl}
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
          Pick another time
        </Button>
        <Button
          href={props.cancelUrl}
          style={{
            backgroundColor: EMAIL_TOKENS.bgSubtle,
            color: EMAIL_TOKENS.fgSecondary,
            border: `1px solid ${EMAIL_TOKENS.borderStrong}`,
            fontSize: "13px",
            fontWeight: 500,
            padding: "10px 16px",
            borderRadius: "8px",
            textDecoration: "none",
            display: "inline-block",
          }}
        >
          Cancel booking
        </Button>
      </Section>
    </DemandFlowEmailLayout>
  );
}
