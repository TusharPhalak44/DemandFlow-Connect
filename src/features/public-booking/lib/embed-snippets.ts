export const DEMANDFLOW_EMBED_MESSAGE_SOURCE = "demandflow-connect" as const;

export interface DemandFlowBookedEventPayload {
  bookingId: string;
  username: string;
  meetingTypeSlug: string;
  meetingTypeName: string;
  startAt: string;
  endAt: string;
  prospectName: string;
  prospectEmail: string;
  manageUrl: string;
}

export interface DemandFlowBookedPostMessage {
  source: typeof DEMANDFLOW_EMBED_MESSAGE_SOURCE;
  type: "booked";
  payload: DemandFlowBookedEventPayload;
}

export function buildBookedPostMessage(
  payload: DemandFlowBookedEventPayload,
): DemandFlowBookedPostMessage {
  return {
    source: DEMANDFLOW_EMBED_MESSAGE_SOURCE,
    type: "booked",
    payload,
  };
}

export function isDemandFlowBookedMessage(
  data: unknown,
): data is DemandFlowBookedPostMessage {
  if (!data || typeof data !== "object") return false;
  const candidate = data as Record<string, unknown>;
  return (
    candidate.source === DEMANDFLOW_EMBED_MESSAGE_SOURCE &&
    candidate.type === "booked" &&
    typeof candidate.payload === "object" &&
    candidate.payload !== null &&
    typeof (candidate.payload as Record<string, unknown>).bookingId === "string"
  );
}

export function buildPublicBookingUrl(
  baseUrl: string,
  username: string,
  meetingTypeSlug: string,
  options?: { embed?: boolean; theme?: "dark" | "light" },
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const path = `${cleanBase}/meet/${encodeURIComponent(username)}/${encodeURIComponent(meetingTypeSlug)}`;
  const qs = new URLSearchParams();
  if (options?.embed) qs.set("embed", "true");
  if (options?.theme) qs.set("theme", options.theme);
  const query = qs.toString();
  return query ? `${path}?${query}` : path;
}

export function buildInlineIframeSnippet(params: {
  baseUrl: string;
  username: string;
  meetingTypeSlug: string;
  meetingTypeName: string;
  theme?: "dark" | "light";
}): string {
  const src = buildPublicBookingUrl(
    params.baseUrl,
    params.username,
    params.meetingTypeSlug,
    { embed: true, theme: params.theme },
  );
  const safeTitle = params.meetingTypeName.replace(/"/g, "&quot;");
  return `<iframe\n  src="${src}"\n  title="Book ${safeTitle} — DemandFlow Connect"\n  style="width:100%;min-width:320px;height:720px;border:0;border-radius:14px;overflow:hidden;"\n  loading="lazy"\n></iframe>`;
}

export function buildPopupButtonSnippet(params: {
  baseUrl: string;
  username: string;
  meetingTypeSlug: string;
  buttonLabel?: string;
  theme?: "dark" | "light";
}): string {
  const cleanBase = params.baseUrl.replace(/\/+$/, "");
  const label = params.buttonLabel ?? "Book a meeting";
  const themeAttr = params.theme ? ` data-demandflow-theme="${params.theme}"` : "";
  return `<button\n  type="button"\n  data-demandflow-book="${params.username}/${params.meetingTypeSlug}"${themeAttr}\n  style="background:#2F6F8F;color:#FFFFFF;border:0;border-radius:10px;padding:10px 18px;font-weight:600;cursor:pointer;"\n>\n  ${label}\n</button>\n<script src="${cleanBase}/embed.js" async></script>`;
}

export function buildPostMessageListenerSnippet(): string {
  return `window.addEventListener("message", function (event) {\n  if (event.data && event.data.source === "demandflow-connect" && event.data.type === "booked") {\n    console.log("Booking confirmed:", event.data.payload);\n  }\n});`;
}
