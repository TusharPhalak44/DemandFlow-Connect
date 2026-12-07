import * as React from "react";
import { Button, Link, Section, Text } from "@react-email/components";
import { EMAIL_TOKENS } from "../lib/email-tokens";
import { DemandFlowEmailLayout } from "./email-layout";

export interface BookingConfirmationEmailProps {
  recipientName: string;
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

export function BookingConfirmationEmail(props: BookingConfirmationEmailProps) {
  return (
    <DemandFlowEmailLayout
      preview={`Confirmed: ${props.campaignLabel} on ${props.dateLabel} (${props.timeRangeLabel})`}
      badgeLabel="Booking Confirmed"
      badgeTone="success"
      heading={`You're booked for ${props.campaignLabel}`}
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
        ({props.clientName}) is locked in. A calendar invite (.ics) is attached to this email.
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
          When ({props.timezoneLabel})
        </Text>
        <Text style={{ margin: "0 0 14px", fontSize: "15px", fontWeight: 600, color: EMAIL_TOKENS.fgPrimary }}>
          {props.dateLabel} · {props.timeRangeLabel}
        </Text>

        <Text style={{ margin: "0 0 4px", fontSize: "11px", color: EMAIL_TOKENS.fgTertiary, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Participants
        </Text>
        <Text style={{ margin: "0 0 12px", fontSize: "13px", color: EMAIL_TOKENS.fgSecondary }}>
          {props.prospectName} &amp; {props.hostName}
        </Text>

        <Text style={{ margin: "0 0 4px", fontSize: "11px", color: EMAIL_TOKENS.fgTertiary, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Meeting Room
        </Text>
        <Link href={props.roomUrl} style={{ fontSize: "13px", fontFamily: EMAIL_TOKENS.fontMono, color: EMAIL_TOKENS.accent }}>
          {props.roomUrl}
        </Link>
      </Section>

      <Section style={{ marginBottom: "16px" }}>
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
          Reschedule meeting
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
