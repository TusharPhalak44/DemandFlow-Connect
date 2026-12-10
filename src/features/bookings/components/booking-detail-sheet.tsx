"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { formatInTimeZone } from "date-fns-tz";
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Film,
  History,
  Mail,
  MessageSquare,
  Phone,
  UserX,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type { CampaignColorId } from "@/lib/tokens";
import type { BookingDetailDTO } from "@/features/bookings/server/lifecycle-service";
import type { ComputedSlotDay } from "@/features/scheduling/lib/compute-slots";
import { BookingNotesPanel } from "@/features/ai-mom/components/booking-notes-panel";

export interface BookingDetailSheetProps {
  bookingId: string | null;
  viewerTimezone: string;
  initialTab?: "details" | "notes";
  onClose: () => void;
  onMutated?: () => void;
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "success" | "warning" | "danger" | "neutral" | "accent" | "live" }
> = {
  CONFIRMED: { label: "Confirmed", variant: "success" },
  IN_PROGRESS: { label: "In progress", variant: "live" },
  RESCHEDULED: { label: "Rescheduled", variant: "accent" },
  COMPLETED: { label: "Completed", variant: "success" },
  NO_SHOW: { label: "No-show", variant: "warning" },
  CANCELLED: { label: "Cancelled", variant: "danger" },
  HELD: { label: "Held", variant: "neutral" },
};

const ACTION_LABELS: Record<string, string> = {
  "booking.created": "Booking created",
  "booking.rescheduled": "Meeting rescheduled",
  "booking.cancelled": "Booking cancelled",
  "booking.marked_completed": "Marked completed",
  "booking.marked_no_show": "Marked no-show",
  "room.host_joined": "Host joined room",
  "room.lobby_requested": "Guest requested entry",
  "room.guest_joined": "Guest joined room",
  "room.guest_admitted": "Guest admitted from lobby",
  "room.guest_denied": "Guest denied in lobby",
  "room.participant_left": "Participant left room",
  "room.ended": "Meeting ended",
  "room.recording_started": "Recording started",
  "room.recording_stopped": "Recording saved",
  "ai.consent_granted": "AI transcription consent granted",
  "ai.consent_revoked": "AI transcription consent revoked",
  "ai.mom_generated": "AI transcript & MoM generated",
  "ai.mom_edited": "Minutes of Meeting edited",
  "mom.approved_and_sent": "MoM approved & emailed",
};

export function BookingDetailSheet({
  bookingId,
  viewerTimezone,
  initialTab = "details",
  onClose,
  onMutated,
}: BookingDetailSheetProps) {
  const { toast } = useToast();
  const [sheetTab, setSheetTab] = React.useState<"details" | "notes">(initialTab);
  const [loading, setLoading] = React.useState(false);
  const [detail, setDetail] = React.useState<BookingDetailDTO | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Action panel state
  const [panel, setPanel] = React.useState<"none" | "reschedule" | "cancel" | "outcome">("none");
  const [slotsLoading, setSlotsLoading] = React.useState(false);
  const [slotDays, setSlotDays] = React.useState<ComputedSlotDay[]>([]);
  const [selectedDayIso, setSelectedDayIso] = React.useState("");
  const [selectedSlot, setSelectedSlot] = React.useState<{
    startUtc: string;
    endUtc: string;
  } | null>(null);
  const [reason, setReason] = React.useState("");
  const [outcomeTarget, setOutcomeTarget] = React.useState<"COMPLETED" | "NO_SHOW">("COMPLETED");
  const [submitting, setSubmitting] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);

  const loadDetail = React.useCallback(async (id: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`);
      const data = (await res.json()) as BookingDetailDTO & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Could not load booking details.");
        setDetail(null);
        return;
      }
      setDetail(data);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!bookingId) {
      setDetail(null);
      setPanel("none");
      setErrorMsg(null);
      return;
    }
    setPanel("none");
    setSheetTab(initialTab);
    setReason("");
    setSelectedSlot(null);
    loadDetail(bookingId);
  }, [bookingId, initialTab, loadDetail]);

  const openReschedulePanel = async () => {
    if (!detail) return;
    if (panel === "reschedule") {
      setPanel("none");
      return;
    }
    setPanel("reschedule");
    setReason("");
    setSelectedSlot(null);
    setErrorMsg(null);
    setSlotsLoading(true);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(detail.id)}/slots?tz=${encodeURIComponent(viewerTimezone)}`,
      );
      const data = (await res.json()) as { days?: ComputedSlotDay[]; error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to load available slots.");
        setSlotDays([]);
        return;
      }
      const days = data.days ?? [];
      setSlotDays(days);
      setSelectedDayIso(days[0]?.dateIso ?? "");
    } finally {
      setSlotsLoading(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!detail || !selectedSlot) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(detail.id)}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newStartUtc: selectedSlot.startUtc,
          newEndUtc: selectedSlot.endUtc,
          reason: reason.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string; googleWarning?: string | null };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Reschedule failed.");
        return;
      }
      toast({
        tone: "success",
        title: "Meeting rescheduled",
        description: data.googleWarning ?? "Updated booking, reminders, and email notices.",
      });
      setPanel("none");
      await loadDetail(detail.id);
      onMutated?.();
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!detail) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(detail.id)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      const data = (await res.json()) as { error?: string; googleWarning?: string | null };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Cancellation failed.");
        return;
      }
      toast({
        tone: "default",
        title: "Booking cancelled",
        description: data.googleWarning ?? "Cancellation notice sent and calendar updated.",
      });
      setPanel("none");
      await loadDetail(detail.id);
      onMutated?.();
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmOutcome = async () => {
    if (!detail) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(detail.id)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome: outcomeTarget,
          notes: reason.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to update status.");
        return;
      }
      toast({
        tone: "success",
        title: outcomeTarget === "COMPLETED" ? "Marked completed" : "Marked no-show",
        description: "Status recorded in Postgres and AuditLog.",
      });
      setPanel("none");
      await loadDetail(detail.id);
      onMutated?.();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyManageLink = async () => {
    if (!detail) return;
    try {
      await navigator.clipboard.writeText(detail.manageUrl);
      setCopiedLink(true);
      toast({ tone: "success", title: "Copied signed manage link" });
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast({ tone: "warning", title: "Could not access clipboard" });
    }
  };

  const activeDay = slotDays.find((d) => d.dateIso === selectedDayIso) ?? slotDays[0];
  const isModifiable =
    detail?.canMutate &&
    (detail.status === "CONFIRMED" || detail.status === "RESCHEDULED");

  return (
    <Dialog.Root open={Boolean(bookingId)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-canvas/70 backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className="surface-glass fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-lg flex-col border-l border-border-default shadow-2xl focus:outline-none"
        >
          {/* Sheet Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-base font-semibold tracking-[-0.02em] text-fg-primary">
                {detail ? detail.contact.name : "Booking Details"}
              </Dialog.Title>
              {detail?.campaign && (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span
                    data-campaign={detail.campaign.colorId}
                    className="camp-pill rounded-pill px-2 py-0.5 font-mono text-[11px] font-medium"
                  >
                    {detail.campaign.code}
                  </span>
                  <span className="truncate text-xs text-fg-secondary">
                    {detail.campaign.name} · {detail.campaign.clientName}
                  </span>
                </div>
              )}
            </div>

            <Dialog.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close booking details">
                <X className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </Dialog.Close>
          </div>

          {detail && (
            <div className="border-b border-border-subtle px-5 py-2.5">
              <AnimatedTabs
                layoutGroupId="booking-detail-sheet-tabs"
                value={sheetTab}
                onChange={(v) => setSheetTab(v as "details" | "notes")}
                items={[
                  { value: "details", label: "Details" },
                  { value: "notes", label: "Notes & AI MoM" },
                ]}
              />
            </div>
          )}

          {/* Sheet Body */}
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {loading && (
              <div className="space-y-3">
                <div className="h-20 animate-pulse rounded-control bg-subtle/60" />
                <div className="h-28 animate-pulse rounded-control bg-subtle/60" />
                <div className="h-24 animate-pulse rounded-control bg-subtle/60" />
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-control border border-danger-border bg-danger-soft px-3 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{errorMsg}</span>
              </div>
            )}

            {!loading && detail && sheetTab === "notes" && (
              <BookingNotesPanel
                bookingId={detail.id}
                canMutate={detail.canMutate}
                meetingTitle={
                  detail.campaign
                    ? `${detail.campaign.code} · ${detail.campaign.name}`
                    : detail.contact.name
                }
                meetingDateLabel={formatInTimeZone(
                  new Date(detail.startAt),
                  viewerTimezone,
                  "EEE, MMM d, yyyy · h:mm a zzz",
                )}
                hostName={detail.host.name}
                contactName={detail.contact.name}
                contactCompany={detail.contact.company}
                campaignName={detail.campaign?.name ?? null}
                onMutated={() => {
                  loadDetail(detail.id);
                  onMutated?.();
                }}
              />
            )}

            {!loading && detail && sheetTab === "details" && (
              <>
                {/* Status + Time Card */}
                <div className="rounded-control border border-border-subtle bg-surface/80 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={STATUS_BADGE[detail.status]?.variant ?? "neutral"}>
                      {STATUS_BADGE[detail.status]?.label ?? detail.status}
                    </Badge>
                    <div className="flex items-center gap-2">
                      {detail.rescheduleCount > 0 && (
                        <Badge variant="code" className="text-[10px]">
                          Rescheduled ×{detail.rescheduleCount}
                        </Badge>
                      )}
                      <Badge
                        variant={detail.googleEventId ? "success" : "neutral"}
                        className="text-[10px]"
                      >
                        {detail.googleEventId ? "Synced to Google" : "DemandFlow only"}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-sm">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                    <div>
                      <div className="font-medium text-fg-primary tabular-nums">
                        {formatInTimeZone(
                          new Date(detail.startAt),
                          viewerTimezone,
                          "EEE, MMM d, yyyy · h:mm a",
                        )}{" "}
                        –{" "}
                        {formatInTimeZone(
                          new Date(detail.endAt),
                          viewerTimezone,
                          "h:mm a zzz",
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-fg-tertiary tabular-nums">
                        Rep timezone ({detail.host.timezone}):{" "}
                        {formatInTimeZone(
                          new Date(detail.startAt),
                          detail.host.timezone,
                          "h:mm a",
                        )}{" "}
                        –{" "}
                        {formatInTimeZone(
                          new Date(detail.endAt),
                          detail.host.timezone,
                          "h:mm a zzz",
                        )}
                      </div>
                    </div>
                  </div>

                  {detail.cancellationReason && (
                    <div className="rounded-control border border-danger-border/60 bg-danger-soft/50 px-3 py-2 text-xs text-danger">
                      Cancellation reason: {detail.cancellationReason}
                    </div>
                  )}

                  {detail.outcomeNotes && (
                    <div className="rounded-control border border-border-subtle bg-subtle/40 px-3 py-2 text-xs text-fg-secondary">
                      Outcome notes: {detail.outcomeNotes}
                    </div>
                  )}
                </div>

                {/* Video Room & Action Controls */}
                {(detail.status === "CONFIRMED" ||
                  detail.status === "IN_PROGRESS" ||
                  detail.status === "RESCHEDULED") && (
                  <div className="flex flex-wrap items-center gap-2 rounded-control border border-live-border/60 bg-live-soft/30 p-3">
                    <Button asChild size="sm" variant="live" className="gap-1.5">
                      <a href={`/room/${detail.id}`}>
                        <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {detail.status === "IN_PROGRESS" ? "Rejoin live room" : "Join video room"}
                      </a>
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="gap-1.5"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(detail.guestJoinUrl);
                          toast({
                            tone: "success",
                            title: "Copied signed guest room link",
                            description: "Guest can join directly with no account needed.",
                          });
                        } catch {
                          toast({ tone: "warning", title: "Could not access clipboard" });
                        }
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Copy guest link
                    </Button>
                  </div>
                )}

                {detail.canMutate && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {isModifiable && (
                        <>
                          <Button
                            size="sm"
                            variant={panel === "reschedule" ? "primary" : "secondary"}
                            className="gap-1.5"
                            onClick={openReschedulePanel}
                          >
                            <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.5} />
                            Reschedule
                          </Button>
                          <Button
                            size="sm"
                            variant={
                              panel === "outcome" && outcomeTarget === "COMPLETED"
                                ? "primary"
                                : "secondary"
                            }
                            className="gap-1.5"
                            onClick={() => {
                              setOutcomeTarget("COMPLETED");
                              setReason("");
                              setPanel(
                                panel === "outcome" && outcomeTarget === "COMPLETED"
                                  ? "none"
                                  : "outcome",
                              );
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            Completed
                          </Button>
                          <Button
                            size="sm"
                            variant={
                              panel === "outcome" && outcomeTarget === "NO_SHOW"
                                ? "primary"
                                : "secondary"
                            }
                            className="gap-1.5"
                            onClick={() => {
                              setOutcomeTarget("NO_SHOW");
                              setReason("");
                              setPanel(
                                panel === "outcome" && outcomeTarget === "NO_SHOW"
                                  ? "none"
                                  : "outcome",
                              );
                            }}
                          >
                            <UserX className="h-3.5 w-3.5" strokeWidth={1.5} />
                            No-show
                          </Button>
                          <Button
                            size="sm"
                            variant={panel === "cancel" ? "destructive" : "ghost"}
                            className="gap-1.5"
                            onClick={() => {
                              setReason("");
                              setPanel(panel === "cancel" ? "none" : "cancel");
                            }}
                          >
                            <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                            Cancel
                          </Button>
                        </>
                      )}

                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1.5"
                        onClick={handleCopyManageLink}
                      >
                        {copiedLink ? (
                          <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.75} />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                        Manage link
                      </Button>
                    </div>

                    {/* Inline Reschedule Panel */}
                    {panel === "reschedule" && (
                      <div className="space-y-3 rounded-control border border-border-default bg-surface p-3.5">
                        <div className="text-xs font-semibold text-fg-primary">
                          Pick new slot for {detail.host.name}
                        </div>
                        {slotsLoading ? (
                          <div className="h-24 animate-pulse rounded-control bg-subtle/60" />
                        ) : slotDays.length === 0 ? (
                          <p className="text-xs text-fg-tertiary">
                            No open slots found for this rep in the booking window.
                          </p>
                        ) : (
                          <>
                            <div className="flex gap-1.5 overflow-x-auto pb-1">
                              {slotDays.slice(0, 7).map((d) => (
                                <button
                                  key={d.dateIso}
                                  type="button"
                                  onClick={() => {
                                    setSelectedDayIso(d.dateIso);
                                    setSelectedSlot(null);
                                  }}
                                  className={cn(
                                    "shrink-0 rounded-control border px-2.5 py-1.5 text-center transition-colors cursor-pointer",
                                    d.dateIso === activeDay?.dateIso
                                      ? "border-accent bg-accent-soft text-fg-primary"
                                      : "border-border-subtle bg-subtle/30 text-fg-secondary hover:border-border-strong",
                                  )}
                                >
                                  <div className="text-[10px] font-medium">{d.weekday}</div>
                                  <div className="text-xs font-semibold tabular-nums">
                                    {d.dayNum}
                                  </div>
                                </button>
                              ))}
                            </div>

                            {activeDay && (
                              <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                                {activeDay.slots.map((s) => {
                                  const selected = selectedSlot?.startUtc === s.startUtc;
                                  return (
                                    <button
                                      key={s.id}
                                      type="button"
                                      onClick={() =>
                                        setSelectedSlot({
                                          startUtc: s.startUtc,
                                          endUtc: s.endUtc,
                                        })
                                      }
                                      className={cn(
                                        "rounded-control border px-2.5 py-1.5 text-xs font-medium tabular-nums transition-colors cursor-pointer",
                                        selected
                                          ? "border-accent bg-accent text-accent-foreground"
                                          : "border-border-subtle bg-surface text-fg-primary hover:border-border-strong",
                                      )}
                                    >
                                      {s.viewerStartLabel} – {s.viewerEndLabel}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            <textarea
                              rows={2}
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              placeholder="Optional reschedule note..."
                              className="surface-neu-inset w-full rounded-control border border-border-subtle px-2.5 py-1.5 text-xs text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                            />

                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPanel("none")}
                              >
                                Close
                              </Button>
                              <Button
                                size="sm"
                                disabled={!selectedSlot}
                                loading={submitting}
                                onClick={handleConfirmReschedule}
                              >
                                Confirm reschedule
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Inline Cancel Panel */}
                    {panel === "cancel" && (
                      <div className="space-y-3 rounded-control border border-danger-border/70 bg-surface p-3.5">
                        <div className="text-xs font-semibold text-fg-primary">
                          Cancel this booking?
                        </div>
                        <textarea
                          rows={2}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Reason for cancellation (optional)..."
                          className="surface-neu-inset w-full rounded-control border border-border-subtle px-2.5 py-1.5 text-xs text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                        />
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="ghost" onClick={() => setPanel("none")}>
                            Back
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            loading={submitting}
                            onClick={handleConfirmCancel}
                          >
                            Confirm cancellation
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Inline Outcome Panel */}
                    {panel === "outcome" && (
                      <div className="space-y-3 rounded-control border border-border-default bg-surface p-3.5">
                        <div className="text-xs font-semibold text-fg-primary">
                          Mark meeting as{" "}
                          {outcomeTarget === "COMPLETED" ? "Completed" : "No-show"}
                        </div>
                        <textarea
                          rows={2}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Optional outcome notes..."
                          className="surface-neu-inset w-full rounded-control border border-border-subtle px-2.5 py-1.5 text-xs text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                        />
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="ghost" onClick={() => setPanel("none")}>
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            loading={submitting}
                            onClick={handleConfirmOutcome}
                          >
                            Save status
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Prospect & Host Info */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-control border border-border-subtle bg-surface/60 p-3.5 space-y-1.5">
                    <div className="text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                      Prospect
                    </div>
                    <div className="text-sm font-medium text-fg-primary">
                      {detail.contact.name}
                    </div>
                    {(detail.contact.company || detail.contact.title) && (
                      <div className="text-xs text-fg-secondary">
                        {[detail.contact.title, detail.contact.company]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs text-fg-tertiary">
                      <Mail className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                      <span className="truncate">{detail.contact.email}</span>
                    </div>
                    {detail.contact.phone && (
                      <div className="flex items-center gap-1.5 text-xs text-fg-tertiary">
                        <Phone className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                        <span>{detail.contact.phone}</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-control border border-border-subtle bg-surface/60 p-3.5 space-y-2">
                    <div className="text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                      Assigned Rep &amp; Agent
                    </div>
                    <div className="flex items-center gap-2">
                      <Avatar
                        name={detail.host.name}
                        colorId={((detail.host.avatarColor % 12) || 1) as CampaignColorId}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-fg-primary">
                          {detail.host.name}
                        </div>
                        <div className="truncate text-[11px] text-fg-tertiary">
                          {detail.host.timezone}
                        </div>
                      </div>
                    </div>
                    {detail.bookedBy && (
                      <div className="text-[11px] text-fg-tertiary">
                        Booked by{" "}
                        <span className="text-fg-secondary">{detail.bookedBy.name}</span>
                      </div>
                    )}
                    <a
                      href={detail.manageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                    >
                      Open self-service link
                      <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                    </a>
                  </div>
                </div>

                {/* Recordings & Chat Summary */}
                {(detail.recordings.length > 0 || detail.roomMessagesCount > 0) && (
                  <div className="rounded-control border border-border-subtle bg-surface/60 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                        <Film className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                        Room Recordings &amp; Chat
                      </div>
                      {detail.roomMessagesCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-fg-tertiary tabular-nums">
                          <MessageSquare className="h-3 w-3" strokeWidth={1.5} />
                          {detail.roomMessagesCount} chat msg{detail.roomMessagesCount === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>

                    {detail.recordings.length === 0 ? (
                      <p className="text-xs text-fg-tertiary">No recordings saved for this meeting.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {detail.recordings.map((rec) => (
                          <div
                            key={rec.id}
                            className="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-canvas/60 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 font-medium text-fg-primary">
                                <span>Recording</span>
                                <Badge
                                  variant={rec.status === "READY" ? "success" : "neutral"}
                                  className="text-[10px]"
                                >
                                  {rec.status}
                                </Badge>
                              </div>
                              <div className="mt-0.5 text-[11px] text-fg-tertiary tabular-nums">
                                {rec.durationSec ? `${rec.durationSec}s` : "Processing"} ·{" "}
                                {rec.storageProvider} · AI MoM: {rec.transcriptStatus.toLowerCase().replace(/_/g, " ")}
                              </div>
                            </div>
                            {rec.status === "READY" && (
                              <Button asChild size="sm" variant="secondary" className="h-7 text-xs">
                                <a href={rec.downloadUrl} target="_blank" rel="noreferrer">
                                  Open
                                </a>
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Intake Answers */}
                {Object.keys(detail.intakeAnswers).length > 0 && (
                  <div className="rounded-control border border-border-subtle bg-surface/60 p-3.5 space-y-2">
                    <div className="text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                      Intake Details
                    </div>
                    <dl className="space-y-1.5 text-xs">
                      {Object.entries(detail.intakeAnswers)
                        .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
                        .map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-3">
                            <dt className="text-fg-tertiary">{k}</dt>
                            <dd className="text-right text-fg-primary">{String(v)}</dd>
                          </div>
                        ))}
                    </dl>
                  </div>
                )}

                {/* Audit Trail */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                    <History className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Audit Trail
                  </div>
                  {detail.auditLogs.length === 0 ? (
                    <p className="text-xs text-fg-tertiary">No audit events recorded yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {detail.auditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface/50 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-fg-primary">
                              {ACTION_LABELS[log.action] ?? log.action}
                            </div>
                            <div className="truncate text-[11px] text-fg-tertiary">
                              by {log.actorName}
                            </div>
                          </div>
                          <div className="shrink-0 font-mono text-[10px] text-fg-tertiary tabular-nums">
                            {formatInTimeZone(
                              new Date(log.createdAt),
                              viewerTimezone,
                              "MMM d · HH:mm",
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
