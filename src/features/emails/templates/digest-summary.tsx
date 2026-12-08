import * as React from "react";
import { Section, Text } from "@react-email/components";
import { EMAIL_TOKENS } from "../lib/email-tokens";
import { DemandFlowEmailLayout } from "./email-layout";

export interface DigestSummaryEmailProps {
  recipientName: string;
  orgName: string;
  dateLabel: string;
  newBookingsCount: number;
  noShowsCount: number;
  overdueActionItemsCount: number;
  highlights: Array<{ label: string; detail: string }>;
}

export function DigestSummaryEmail(props: DigestSummaryEmailProps) {
  return (
    <DemandFlowEmailLayout
      preview={`Daily Digest (${props.orgName}): ${props.newBookingsCount} booked, ${props.noShowsCount} no-shows, ${props.overdueActionItemsCount} overdue action items`}
      badgeLabel="Daily Operations Digest"
      badgeTone="accent"
      heading={`${props.orgName} — ${props.dateLabel}`}
    >
      <Text
        style={{
          margin: "0 0 16px",
          fontSize: "14px",
          lineHeight: "22px",
          color: EMAIL_TOKENS.fgSecondary,
        }}
      >
        Hi {props.recipientName}, here is your automated DemandFlow Connect
        digest covering the past 24 hours and open follow-ups.
      </Text>

      <Section
        style={{
          backgroundColor: EMAIL_TOKENS.bgSubtle,
          border: `1px solid ${EMAIL_TOKENS.borderSubtle}`,
          borderRadius: "10px",
          padding: "16px 18px",
          marginBottom: "18px",
        }}
      >
        <Text
          style={{
            margin: "0 0 8px",
            fontSize: "13px",
            color: EMAIL_TOKENS.fgPrimary,
          }}
        >
          • <strong>New Bookings (24h):</strong> {props.newBookingsCount}
        </Text>
        <Text
          style={{
            margin: "0 0 8px",
            fontSize: "13px",
            color: EMAIL_TOKENS.fgPrimary,
          }}
        >
          • <strong>No-Shows (24h):</strong> {props.noShowsCount}
        </Text>
        <Text
          style={{
            margin: 0,
            fontSize: "13px",
            color: EMAIL_TOKENS.fgPrimary,
          }}
        >
          • <strong>Overdue Action Items:</strong>{" "}
          {props.overdueActionItemsCount}
        </Text>
      </Section>

      {props.highlights.length > 0 && (
        <Section style={{ marginBottom: "12px" }}>
          <Text
            style={{
              margin: "0 0 8px",
              fontSize: "11px",
              color: EMAIL_TOKENS.fgTertiary,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Actionable Highlights
          </Text>
          {props.highlights.map((h, idx) => (
            <Text
              key={`hl-${idx}`}
              style={{
                margin: "0 0 6px",
                fontSize: "13px",
                lineHeight: "19px",
                color: EMAIL_TOKENS.fgSecondary,
              }}
            >
              <strong style={{ color: EMAIL_TOKENS.fgPrimary }}>
                {h.label}:
              </strong>{" "}
              {h.detail}
            </Text>
          ))}
        </Section>
      )}
    </DemandFlowEmailLayout>
  );
}
