import * as React from "react";
import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import { EMAIL_TOKENS } from "../lib/email-tokens";

export function DemandFlowEmailLayout({
  preview,
  badgeLabel,
  badgeTone = "accent",
  heading,
  children,
}: {
  preview: string;
  badgeLabel: string;
  badgeTone?: "accent" | "success" | "warning" | "danger";
  heading: string;
  children: React.ReactNode;
}) {
  const badgeColors =
    badgeTone === "success"
      ? { bg: EMAIL_TOKENS.successSoft, fg: EMAIL_TOKENS.success }
      : badgeTone === "warning"
        ? { bg: EMAIL_TOKENS.warningSoft, fg: EMAIL_TOKENS.warning }
        : badgeTone === "danger"
          ? { bg: EMAIL_TOKENS.dangerSoft, fg: EMAIL_TOKENS.danger }
          : { bg: EMAIL_TOKENS.accentSoft, fg: EMAIL_TOKENS.accent };

  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: EMAIL_TOKENS.bgCanvas,
          color: EMAIL_TOKENS.fgPrimary,
          fontFamily: EMAIL_TOKENS.fontSans,
          margin: 0,
          padding: "32px 16px",
        }}
      >
        <Container
          style={{
            maxWidth: "560px",
            margin: "0 auto",
            backgroundColor: EMAIL_TOKENS.bgSurface,
            border: `1px solid ${EMAIL_TOKENS.borderSubtle}`,
            borderRadius: "14px",
            padding: "28px 28px 24px",
          }}
        >
          {/* Wordmark Header */}
          <Section style={{ marginBottom: "20px" }}>
            <Text
              style={{
                margin: 0,
                fontSize: "15px",
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: EMAIL_TOKENS.fgPrimary,
              }}
            >
              DemandFlow{" "}
              <span style={{ color: EMAIL_TOKENS.accent }}>Connect</span>
              <span
                style={{
                  color: EMAIL_TOKENS.fgTertiary,
                  fontWeight: 400,
                  fontSize: "12px",
                  marginLeft: "8px",
                }}
              >
                · TaRaj Global
              </span>
            </Text>
          </Section>

          {/* Status Pill */}
          <Section style={{ marginBottom: "14px" }}>
            <span
              style={{
                display: "inline-block",
                backgroundColor: badgeColors.bg,
                color: badgeColors.fg,
                fontSize: "11px",
                fontWeight: 600,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                padding: "4px 10px",
                borderRadius: "999px",
              }}
            >
              {badgeLabel}
            </span>
          </Section>

          <Text
            style={{
              margin: "0 0 16px",
              fontSize: "21px",
              lineHeight: "28px",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: EMAIL_TOKENS.fgPrimary,
            }}
          >
            {heading}
          </Text>

          {children}

          <Hr
            style={{
              borderColor: EMAIL_TOKENS.borderSubtle,
              margin: "24px 0 16px",
            }}
          />

          <Text
            style={{
              margin: 0,
              fontSize: "12px",
              lineHeight: "18px",
              color: EMAIL_TOKENS.fgTertiary,
            }}
          >
            DemandFlow Connect · One Platform. Every Meeting. Every Opportunity.
          </Text>
          <Text
            style={{
              margin: "4px 0 0",
              fontSize: "11px",
              lineHeight: "16px",
              color: EMAIL_TOKENS.fgTertiary,
            }}
          >
            Sent on behalf of TaRaj Global. Calendar invite (.ics) attached where applicable.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
