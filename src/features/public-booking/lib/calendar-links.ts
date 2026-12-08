function formatGoogleUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    "T" +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  );
}

export interface AddToCalendarInput {
  title: string;
  description: string;
  location: string;
  startAtUtc: Date;
  endAtUtc: Date;
}

export function buildGoogleCalendarAddUrl(input: AddToCalendarInput): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates: `${formatGoogleUtc(input.startAtUtc)}/${formatGoogleUtc(input.endAtUtc)}`,
    details: input.description,
    location: input.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarAddUrl(input: AddToCalendarInput): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: input.title,
    startdt: input.startAtUtc.toISOString(),
    enddt: input.endAtUtc.toISOString(),
    body: input.description,
    location: input.location,
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}
