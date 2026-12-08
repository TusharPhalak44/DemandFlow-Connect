import { ImageResponse } from "next/og";
import { EMAIL_TOKENS } from "@/features/emails/lib/email-tokens";
import { getPublicMeetingTypeBookingData } from "@/features/public-booking/server/public-booking-service";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function MeetingTypeOpenGraphImage({
  params,
}: {
  params: Promise<{ username: string; meetingType: string }>;
}) {
  const { username, meetingType } = await params;
  const data = await getPublicMeetingTypeBookingData({
    username,
    slug: meetingType,
  });

  const repName = data?.host.name ?? username;
  const repTitle = data?.host.title ?? "TaRaj Global";
  const mtName = data?.meetingType.name ?? "Schedule a Meeting";
  const duration = data ? `${data.meetingType.durationMin} min` : "30 min";
  const orgName = data?.host.orgName ?? "TaRaj Global";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: EMAIL_TOKENS.bgCanvas,
          color: EMAIL_TOKENS.fgPrimary,
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Wordmark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                backgroundColor: EMAIL_TOKENS.accent,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: 700,
                color: EMAIL_TOKENS.accentText,
              }}
            >
              DF
            </div>
            <div style={{ display: "flex", fontSize: "26px", fontWeight: 700 }}>
              <span>DemandFlow</span>
              <span style={{ color: EMAIL_TOKENS.accent, marginLeft: "8px" }}>Connect</span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              backgroundColor: EMAIL_TOKENS.accentSoft,
              color: EMAIL_TOKENS.accent,
              fontSize: "18px",
              fontWeight: 600,
              padding: "10px 20px",
              borderRadius: "999px",
            }}
          >
            {`${orgName} · ${duration}`}
          </div>
        </div>

        {/* Center Card */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            backgroundColor: EMAIL_TOKENS.bgSurface,
            border: `2px solid ${EMAIL_TOKENS.borderSubtle}`,
            borderRadius: "24px",
            padding: "44px 48px",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", fontSize: "22px", color: EMAIL_TOKENS.fgSecondary }}>
            {`Book with ${repName} · ${repTitle}`}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "52px",
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              color: EMAIL_TOKENS.fgPrimary,
            }}
          >
            {mtName}
          </div>
        </div>

        {/* Footer Tagline */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            fontSize: "20px",
            color: EMAIL_TOKENS.fgTertiary,
          }}
        >
          <span>One Platform. Every Meeting. Every Opportunity.</span>
          <span>{`/meet/${username}/${meetingType}`}</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
