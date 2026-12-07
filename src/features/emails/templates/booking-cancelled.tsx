import * as React from "react";
import { Section, Text } from "@react-email/components";
import { EMAIL_TOKENS } from "../lib/email-tokens";
import { DemandFlowEmailLayout } from "./email-layout";

export interface BookingCancelledEmailProps {
  recipientName: string;
  campaignLabel: string;
  clientName: string;
  hostName: string;
  prospectName: string;
  cancelledFullLabel: string;
  reason?: string | null;
}

export function BookingCancelledEmail(props: BookingCancelledEmailProps) {
  return (
    <DemandFlowEmailLayout
      preview={`Cancelled: ${props.campaignLabel} (${props.cancelledFullLabel})`}
      badgeLabel="Booking Cancelled"
      badgeTone="danger"
      heading={`Meeting cancelled: ${props.campaignLabel}`}
    >
      <Text
        style={{
          margin: "0 0 18px",
          fontSize: "14px",
          lineHeight: "22px",
          color: EMAIL_TOKENS.fgSecondary,
        }}
      >
        Hi {props.recipientName}, the meeting between{" "}
        <strong style={{ color: EMAIL_TOKENS.fgPrimary }}>{props.prospectName}</strong> and{" "}
        <strong style={{ color: EMAIL_TOKENS.fgPrimary }}>{props.hostName}</strong> ({props.clientName}) has been cancelled. A calendar cancellation (.ics) is attached.
      </Text>

      <Section
        style={{
          backgroundColor: EMAIL_TOKENS.bgSubtle,
          border: `1px solid ${EMAIL_TOKENS.borderSubtle}`,
          borderRadius: "10px",
          padding: "16px 18px",
        }}
      >
        <Text style={{ margin: "0 0 4px", fontSize: "11px", color: EMAIL_TOKENS.fgTertiary, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Cancelled slot
        </Text>
        <Text style={{ margin: "0 0 8px", fontSize: "14px", fontWeight: 600, color: EMAIL_TOKENS.fgPrimary }}>
          {props.cancelledFullLabel}
        </Text>
        {props.reason && (
          <Text style={{ margin: 0, fontSize: "13px", color: EMAIL_TOKENS.fgSecondary }}>
            Reason: {props.reason}
          </Text>
        )}
      </Section>
    </DemandFlowEmailLayout>
  );
}
