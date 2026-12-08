import * as React from "react";
import { Section, Text } from "@react-email/components";
import { EMAIL_TOKENS } from "../lib/email-tokens";
import { DemandFlowEmailLayout } from "./email-layout";

export interface BookingMomEmailProps {
  recipientName: string;
  meetingTitle: string;
  meetingDateLabel: string;
  hostName: string;
  contactName: string;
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
}

export function BookingMomEmail(props: BookingMomEmailProps) {
  return (
    <DemandFlowEmailLayout
      preview={`Minutes of Meeting: ${props.meetingTitle} (${props.actionItems.length} action items)`}
      badgeLabel="Minutes of Meeting"
      badgeTone="accent"
      heading={`Meeting Recap — ${props.meetingTitle}`}
    >
      <Text
        style={{
          margin: "0 0 16px",
          fontSize: "14px",
          lineHeight: "22px",
          color: EMAIL_TOKENS.fgSecondary,
        }}
      >
        Hi {props.recipientName}, here is the host-approved summary and action
        plan from your meeting on{" "}
        <strong style={{ color: EMAIL_TOKENS.fgPrimary }}>
          {props.meetingDateLabel}
        </strong>{" "}
        with {props.hostName} &amp; {props.contactName}.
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
            margin: "0 0 6px",
            fontSize: "11px",
            color: EMAIL_TOKENS.fgTertiary,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          Executive Summary
        </Text>
        <Text
          style={{
            margin: 0,
            fontSize: "13px",
            lineHeight: "20px",
            color: EMAIL_TOKENS.fgPrimary,
          }}
        >
          {props.summary}
        </Text>
      </Section>

      {props.keyPoints.length > 0 ? (
        <Section style={{ marginBottom: "16px" }}>
          <Text
            style={{
              margin: "0 0 8px",
              fontSize: "11px",
              color: EMAIL_TOKENS.fgTertiary,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Key Discussion Points
          </Text>
          {props.keyPoints.map((pt, idx) => (
            <Text
              key={`kp-${idx}`}
              style={{
                margin: "0 0 6px",
                fontSize: "13px",
                lineHeight: "19px",
                color: EMAIL_TOKENS.fgSecondary,
              }}
            >
              • {pt}
            </Text>
          ))}
        </Section>
      ) : null}

      {props.decisions.length > 0 ? (
        <Section style={{ marginBottom: "16px" }}>
          <Text
            style={{
              margin: "0 0 8px",
              fontSize: "11px",
              color: EMAIL_TOKENS.fgTertiary,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Decisions Agreed
          </Text>
          {props.decisions.map((dec, idx) => (
            <Text
              key={`dec-${idx}`}
              style={{
                margin: "0 0 6px",
                fontSize: "13px",
                lineHeight: "19px",
                color: EMAIL_TOKENS.fgSecondary,
              }}
            >
              ✓ {dec}
            </Text>
          ))}
        </Section>
      ) : null}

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
            margin: "0 0 10px",
            fontSize: "11px",
            color: EMAIL_TOKENS.fgTertiary,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          Action Items
        </Text>
        {props.actionItems.length > 0 ? (
          props.actionItems.map((item, idx) => (
            <Text
              key={`ai-${idx}`}
              style={{
                margin: "0 0 8px",
                fontSize: "13px",
                lineHeight: "19px",
                color: EMAIL_TOKENS.fgPrimary,
              }}
            >
              {item.completed ? "[Done] " : "[ ] "}
              {item.title}{" "}
              <span style={{ color: EMAIL_TOKENS.fgTertiary }}>
                — {item.ownerName}
                {item.dueDate ? ` (Due ${item.dueDate})` : ""}
              </span>
            </Text>
          ))
        ) : (
          <Text
            style={{
              margin: 0,
              fontSize: "13px",
              color: EMAIL_TOKENS.fgSecondary,
            }}
          >
            No action items recorded.
          </Text>
        )}
      </Section>

      {props.nextSteps.length > 0 ? (
        <Section style={{ marginBottom: "8px" }}>
          <Text
            style={{
              margin: "0 0 8px",
              fontSize: "11px",
              color: EMAIL_TOKENS.fgTertiary,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Next Steps
          </Text>
          {props.nextSteps.map((step, idx) => (
            <Text
              key={`ns-${idx}`}
              style={{
                margin: "0 0 6px",
                fontSize: "13px",
                lineHeight: "19px",
                color: EMAIL_TOKENS.fgSecondary,
              }}
            >
              → {step}
            </Text>
          ))}
        </Section>
      ) : null}
    </DemandFlowEmailLayout>
  );
}
