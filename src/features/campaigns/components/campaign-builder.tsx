"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Reorder } from "framer-motion";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  Copy,
  GripVertical,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, CampaignBadge, StatusPill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AnimatedTabs } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { CAMPAIGN_PALETTE, type CampaignColorId } from "@/lib/tokens";
import { COMMON_TIMEZONES } from "@/lib/demo-data";
import {
  INTAKE_FIELD_TYPES,
  type WorkingHoursMap,
} from "@/features/campaigns/lib/schemas";
import {
  archiveCampaignAction,
  rotateCampaignSlugAction,
  saveCampaignIntakeFieldsAction,
  updateCampaignBasicsAction,
  updateCampaignLinkExpiryAction,
  updateCampaignRulesAction,
  updateCampaignTeamAction,
} from "@/features/campaigns/server/actions";
import {
  DEFAULT_MOM_TEMPLATES,
  resolveCampaignMomTemplate,
  type MomTemplatePreset,
} from "@/features/ai-mom/lib/templates";
import { cn } from "@/lib/utils";

interface IntakeFieldRow {
  id: string;
  label: string;
  type: (typeof INTAKE_FIELD_TYPES)[number];
  required: boolean;
  options: string[];
  order: number;
}

interface BuilderProps {
  canEdit: boolean;
  orgUsers: {
    id: string;
    name: string;
    email: string;
    role: string;
    avatarColor: number;
  }[];
  campaign: {
    id: string;
    clientId: string;
    clientCode: string;
    clientName: string;
    code: string;
    name: string;
    type: "APPOINTMENT_GENERATION" | "DEMO_BOOKING" | "DISCOVERY" | "CUSTOM";
    status: "DRAFT" | "LIVE" | "PAUSED" | "ENDED";
    colorId: number;
    startDate: string;
    endDate: string | null;
    bookingSlug: string;
    linkExpiresAt: string | null;
    archivedAt: string | null;
    momTemplateType?: string | null;
    momTemplateConfig?: unknown;
    rules: {
      durationMin: number;
      bufferBefore: number;
      bufferAfter: number;
      minNoticeMin: number;
      maxDaysAhead: number;
      dailyCapPerRep: number;
      timezone: string;
      assignmentMode: "ROUND_ROBIN" | "LEAST_BOOKED" | "AGENT_PICKS";
      workingHours: WorkingHoursMap;
      blackoutDates: string[];
    };
    reps: { userId: string; weight: number }[];
    agentIds: string[];
    intakeFields: IntakeFieldRow[];
    slugHistory: { id: string; slug: string; expiredAt: string }[];
  };
}

const WEEKDAY_KEYS: { key: keyof WorkingHoursMap; label: string }[] = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

export function CampaignBuilder({ campaign, orgUsers, canEdit }: BuilderProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = React.useState("basics");

  // 1. Basics state
  const [name, setName] = React.useState(campaign.name);
  const [type, setType] = React.useState(campaign.type);
  const [status, setStatus] = React.useState(campaign.status);
  const [colorId, setColorId] = React.useState<CampaignColorId>(
    (((campaign.colorId - 1) % 12) + 1) as CampaignColorId,
  );
  const [startDate, setStartDate] = React.useState(() => new Date(campaign.startDate));
  const [endDate, setEndDate] = React.useState<Date | null>(() =>
    campaign.endDate ? new Date(campaign.endDate) : null,
  );
  const [savingBasics, setSavingBasics] = React.useState(false);

  // 2. Team state
  const [repWeights, setRepWeights] = React.useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const r of campaign.reps) map[r.userId] = r.weight;
    return map;
  });
  const [agentSet, setAgentSet] = React.useState<Set<string>>(() => new Set(campaign.agentIds));
  const [savingTeam, setSavingTeam] = React.useState(false);

  // 3. Rules state
  const [durationMin, setDurationMin] = React.useState(campaign.rules.durationMin);
  const [bufferBefore, setBufferBefore] = React.useState(campaign.rules.bufferBefore);
  const [bufferAfter, setBufferAfter] = React.useState(campaign.rules.bufferAfter);
  const [minNoticeMin, setMinNoticeMin] = React.useState(campaign.rules.minNoticeMin);
  const [maxDaysAhead, setMaxDaysAhead] = React.useState(campaign.rules.maxDaysAhead);
  const [dailyCapPerRep, setDailyCapPerRep] = React.useState(campaign.rules.dailyCapPerRep);
  const [timezone, setTimezone] = React.useState(campaign.rules.timezone);
  const [assignmentMode, setAssignmentMode] = React.useState(campaign.rules.assignmentMode);
  const [workingHours, setWorkingHours] = React.useState<WorkingHoursMap>(
    campaign.rules.workingHours,
  );
  const [blackoutDates, setBlackoutDates] = React.useState<string[]>(
    campaign.rules.blackoutDates,
  );
  const [newBlackout, setNewBlackout] = React.useState("");
  const [savingRules, setSavingRules] = React.useState(false);

  // 4. Intake form drag-to-reorder state
  const [fields, setFields] = React.useState<IntakeFieldRow[]>(campaign.intakeFields);
  const [savingIntake, setSavingIntake] = React.useState(false);

  // 6. Campaign AI MoM Template state
  const resolvedMomTemplate = React.useMemo(
    () =>
      resolveCampaignMomTemplate(
        campaign.momTemplateType,
        campaign.momTemplateConfig,
      ),
    [campaign.momTemplateType, campaign.momTemplateConfig],
  );
  const [momPreset, setMomPreset] = React.useState<MomTemplatePreset>(
    resolvedMomTemplate.preset,
  );
  const [momLabel, setMomLabel] = React.useState(
    resolvedMomTemplate.config.label,
  );
  const [momFocusAreas, setMomFocusAreas] = React.useState(
    resolvedMomTemplate.config.focusAreas.join("\n"),
  );
  const [momInstructions, setMomInstructions] = React.useState(
    resolvedMomTemplate.config.customInstructions,
  );
  const [savingMomTemplate, setSavingMomTemplate] = React.useState(false);

  const handleApplyMomPreset = (nextPreset: MomTemplatePreset) => {
    setMomPreset(nextPreset);
    const tpl = DEFAULT_MOM_TEMPLATES[nextPreset];
    setMomLabel(tpl.label);
    setMomFocusAreas(tpl.focusAreas.join("\n"));
    setMomInstructions(tpl.customInstructions);
  };

  const handleSaveMomTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMomTemplate(true);
    try {
      const focusAreas = momFocusAreas
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(
        `/api/campaigns/${encodeURIComponent(campaign.id)}/mom-template`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            momTemplateType: momPreset,
            label: momLabel.trim(),
            focusAreas: focusAreas.length > 0 ? focusAreas : ["Core discussion points"],
            customInstructions: momInstructions.trim(),
          }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          tone: "danger",
          title: "Could not save AI MoM template",
          description: data.error,
        });
        return;
      }
      toast({
        tone: "success",
        title: "Campaign AI MoM template saved",
        description: `Meetings under ${campaign.code} will now use ${momLabel}.`,
      });
      router.refresh();
    } finally {
      setSavingMomTemplate(false);
    }
  };

  // 5. Booking link state
  const [bookingSlug, setBookingSlug] = React.useState(campaign.bookingSlug);
  const [slugHistory, setSlugHistory] = React.useState(campaign.slugHistory);
  const [expiryDate, setExpiryDate] = React.useState<Date | null>(() =>
    campaign.linkExpiresAt ? new Date(campaign.linkExpiresAt) : null,
  );
  const [copied, setCopied] = React.useState(false);
  const [rotateOpen, setRotateOpen] = React.useState(false);
  const [rotating, setRotating] = React.useState(false);
  const [savingExpiry, setSavingExpiry] = React.useState(false);

  const repCandidates = orgUsers.filter(
    (u) => u.role === "REP" || u.role === "ADMIN" || u.role === "CAMPAIGN_MANAGER",
  );
  const agentCandidates = orgUsers.filter(
    (u) => u.role === "AGENT" || u.role === "ADMIN" || u.role === "CAMPAIGN_MANAGER",
  );

  const saveBasics = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBasics(true);
    const res = await updateCampaignBasicsAction({
      campaignId: campaign.id,
      name,
      type,
      status,
      colorId,
      startDate: startDate.toISOString(),
      endDate: endDate ? endDate.toISOString() : null,
    });
    setSavingBasics(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Save failed", description: res.error });
      return;
    }
    toast({ tone: "success", title: "Campaign basics saved" });
    router.refresh();
  };

  const saveTeam = async () => {
    setSavingTeam(true);
    const reps = Object.entries(repWeights).map(([userId, weight]) => ({ userId, weight }));
    const res = await updateCampaignTeamAction({
      campaignId: campaign.id,
      reps,
      agentIds: Array.from(agentSet),
    });
    setSavingTeam(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Save failed", description: res.error });
      return;
    }
    toast({
      tone: "success",
      title: "Campaign team updated",
      description: `${reps.length} reps and ${agentSet.size} agents assigned.`,
    });
    router.refresh();
  };

  const saveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    const res = await updateCampaignRulesAction({
      campaignId: campaign.id,
      durationMin,
      bufferBefore,
      bufferAfter,
      minNoticeMin,
      maxDaysAhead,
      dailyCapPerRep,
      timezone,
      assignmentMode,
      workingHours,
      blackoutDates,
    });
    setSavingRules(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Save failed", description: res.error });
      return;
    }
    toast({ tone: "success", title: "Booking rules saved" });
    router.refresh();
  };

  const moveField = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next.map((f, i) => ({ ...f, order: i }));
    });
  };

  const saveIntake = async () => {
    setSavingIntake(true);
    const res = await saveCampaignIntakeFieldsAction({
      campaignId: campaign.id,
      fields: fields.map((f, idx) => ({ ...f, order: idx })),
    });
    setSavingIntake(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Save failed", description: res.error });
      return;
    }
    toast({ tone: "success", title: "Intake form saved", description: `${fields.length} fields ordered.` });
    router.refresh();
  };

  const handleRotateSlug = async () => {
    setRotating(true);
    const oldSlug = bookingSlug;
    const res = await rotateCampaignSlugAction(campaign.id);
    setRotating(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Rotation failed", description: res.error });
      return;
    }
    setBookingSlug(res.bookingSlug);
    setSlugHistory((prev) => [
      { id: `rot-${Date.now()}`, slug: oldSlug, expiredAt: new Date().toISOString() },
      ...prev,
    ]);
    setRotateOpen(false);
    toast({
      tone: "success",
      title: "Booking link rotated",
      description: `Old link /book/${oldSlug} now displays a Link Expired page.`,
    });
    router.refresh();
  };

  const handleSaveExpiry = async (nextDate: Date | null) => {
    setSavingExpiry(true);
    const res = await updateCampaignLinkExpiryAction({
      campaignId: campaign.id,
      linkExpiresAt: nextDate ? nextDate.toISOString() : null,
    });
    setSavingExpiry(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Update failed", description: res.error });
      return;
    }
    setExpiryDate(nextDate);
    toast({
      tone: "success",
      title: nextDate ? "Link expiry updated" : "Link expiry cleared",
    });
    router.refresh();
  };

  const copyBookingUrl = async () => {
    const url = `${window.location.origin}/book/${bookingSlug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast({ tone: "success", title: "Booking URL copied", description: url });
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-fg-secondary">
            <Link href="/campaigns" className="font-medium transition-colors hover:text-accent">
              Campaigns
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={`/clients/${campaign.clientId}`}
              className="font-medium transition-colors hover:text-accent"
            >
              {campaign.clientName}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-fg-primary">{name}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <CampaignBadge code={campaign.code} colorId={colorId} />
            <StatusPill
              status={status === "LIVE" && !campaign.archivedAt ? "confirmed" : "paused"}
              label={campaign.archivedAt ? "Archived" : status}
            />
            {!canEdit && <Badge variant="neutral">Read-only</Badge>}
          </div>
          <h1 className="mt-2 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            {name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && !campaign.archivedAt && (
            <Button
              size="sm"
              variant="secondary"
              className="gap-1.5"
              onClick={async () => {
                const res = await archiveCampaignAction(campaign.id);
                if (res.ok) {
                  toast({ tone: "warning", title: `Archived ${campaign.code}` });
                  router.refresh();
                } else {
                  toast({ tone: "danger", title: "Archive failed", description: res.error });
                }
              }}
            >
              <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
              Archive campaign
            </Button>
          )}
          <Button asChild size="sm" className="gap-1.5">
            <Link href={`/book/${bookingSlug}`}>
              <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} />
              Open slot picker
            </Link>
          </Button>
        </div>
      </div>

      {/* 5 Builder Tabs */}
      <AnimatedTabs
        layoutGroupId="campaign-builder-tabs"
        value={tab}
        onChange={setTab}
        items={[
          { value: "basics", label: "Basics" },
          { value: "team", label: "Team", count: Object.keys(repWeights).length + agentSet.size },
          { value: "rules", label: "Rules" },
          { value: "intake", label: "Intake Form", count: fields.length },
          { value: "link", label: "Booking Link" },
          { value: "mom", label: "AI MoM" },
        ]}
      />

      {/* TAB 1: BASICS */}
      {tab === "basics" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Campaign Basics</CardTitle>
              <CardDescription>Identity, lifecycle status, schedule window, and calendar colour</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBasics} className="max-w-2xl space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Campaign code</label>
                  <Input disabled value={campaign.code} className="font-mono" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Campaign name *</label>
                  <Input disabled={!canEdit} required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Type</label>
                  <Select disabled={!canEdit} value={type} onValueChange={(v) => setType(v as typeof type)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="APPOINTMENT_GENERATION">Appointment Generation</SelectItem>
                      <SelectItem value="DEMO_BOOKING">Demo Booking</SelectItem>
                      <SelectItem value="DISCOVERY">Discovery Call</SelectItem>
                      <SelectItem value="CUSTOM">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Status</label>
                  <Select disabled={!canEdit} value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DRAFT">Draft</SelectItem>
                      <SelectItem value="LIVE">Live</SelectItem>
                      <SelectItem value="PAUSED">Paused</SelectItem>
                      <SelectItem value="ENDED">Ended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Start date</label>
                  <DatePicker value={startDate} onChange={setStartDate} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                    End date (optional)
                  </label>
                <div className="flex items-center gap-2">
                  {endDate ? (
                    <>
                      <DatePicker
                        value={endDate}
                        onChange={(d) => {
                          if (canEdit) setEndDate(d);
                        }}
                      />
                      {canEdit && (
                        <Button type="button" size="sm" variant="ghost" onClick={() => setEndDate(null)}>
                          Clear
                        </Button>
                      )}
                    </>
                  ) : canEdit ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setEndDate(new Date(startDate.getTime() + 30 * 86400000))}
                    >
                      Set end date
                    </Button>
                  ) : (
                    <span className="text-xs text-fg-tertiary">No end date</span>
                  )}
                </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-fg-secondary">
                  Campaign colour (12-colour design system palette)
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CAMPAIGN_PALETTE.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      disabled={!canEdit}
                      data-campaign={c.id}
                      onClick={() => setColorId(c.id)}
                      className={cn(
                        "flex items-center gap-2 rounded-control border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                        colorId === c.id
                          ? "border-accent bg-accent-soft text-fg-primary"
                          : "border-border-subtle bg-muted/40 text-fg-secondary hover:border-border-default",
                      )}
                    >
                      <span className="camp-dot h-2.5 w-2.5 shrink-0 rounded-full" />
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {canEdit && (
                <Button type="submit" size="sm" loading={savingBasics} loadingText="Saving…">
                  Save basics
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: TEAM */}
      {tab === "team" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Assigned Sales Reps (Hosts)</CardTitle>
                <CardDescription>People who take this campaign&apos;s meetings &amp; round-robin weight</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {repCandidates.map((u) => {
                const assigned = u.id in repWeights;
                return (
                  <div
                    key={u.id}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-control border p-3 transition-colors",
                      assigned ? "border-accent-border bg-accent-soft/40" : "border-border-subtle bg-muted/30",
                    )}
                  >
                    <label className="flex min-w-0 flex-1 items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={assigned}
                        onChange={(e) => {
                          setRepWeights((prev) => {
                            const next = { ...prev };
                            if (e.target.checked) next[u.id] = 1;
                            else delete next[u.id];
                            return next;
                          });
                        }}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                      <Avatar
                        name={u.name}
                        colorId={(((u.avatarColor - 1) % 12) + 1) as CampaignColorId}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-fg-primary">{u.name}</div>
                        <div className="truncate text-xs text-fg-secondary">{u.email}</div>
                      </div>
                    </label>
                    {assigned && (
                      <div className="flex shrink-0 items-center gap-1.5 text-xs">
                        <span className="text-fg-tertiary">Weight</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          disabled={!canEdit}
                          value={repWeights[u.id] ?? 1}
                          onChange={(e) =>
                            setRepWeights((prev) => ({
                              ...prev,
                              [u.id]: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                            }))
                          }
                          className="surface-neu-inset h-8 w-14 rounded-control border border-border-subtle px-2 text-xs text-fg-primary tabular-nums focus:border-accent focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Assigned Booking Agents (SDRs)</CardTitle>
                <CardDescription>Agents permitted to open `/book/{bookingSlug}` and book slots</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {agentCandidates.map((u) => {
                const assigned = agentSet.has(u.id);
                return (
                  <label
                    key={u.id}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-control border p-3 transition-colors cursor-pointer",
                      assigned ? "border-accent-border bg-accent-soft/40" : "border-border-subtle bg-muted/30",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={assigned}
                        onChange={(e) => {
                          setAgentSet((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(u.id);
                            else next.delete(u.id);
                            return next;
                          });
                        }}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                      <Avatar
                        name={u.name}
                        colorId={(((u.avatarColor - 1) % 12) + 1) as CampaignColorId}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-fg-primary">{u.name}</div>
                        <div className="truncate text-xs text-fg-secondary">{u.email}</div>
                      </div>
                    </div>
                    <Badge variant="neutral" className="text-[10px]">{u.role}</Badge>
                  </label>
                );
              })}
            </CardContent>
          </Card>

          {canEdit && (
            <div className="lg:col-span-2">
              <Button size="sm" loading={savingTeam} loadingText="Saving team…" onClick={saveTeam}>
                Save team assignments
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RULES */}
      {tab === "rules" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Availability &amp; Booking Rules</CardTitle>
              <CardDescription>Feeds directly into the Phase 2b UTC slot engine (`computeSlots`)</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveRules} className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Duration (min)</label>
                  <Input
                    type="number"
                    min={10}
                    max={180}
                    disabled={!canEdit}
                    value={durationMin}
                    onChange={(e) => setDurationMin(Number(e.target.value) || 30)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Buffer before (min)</label>
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    disabled={!canEdit}
                    value={bufferBefore}
                    onChange={(e) => setBufferBefore(Number(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Buffer after (min)</label>
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    disabled={!canEdit}
                    value={bufferAfter}
                    onChange={(e) => setBufferAfter(Number(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Min notice (min)</label>
                  <Input
                    type="number"
                    min={0}
                    disabled={!canEdit}
                    value={minNoticeMin}
                    onChange={(e) => setMinNoticeMin(Number(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Max days ahead</label>
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    disabled={!canEdit}
                    value={maxDaysAhead}
                    onChange={(e) => setMaxDaysAhead(Number(e.target.value) || 14)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Daily cap per rep</label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    disabled={!canEdit}
                    value={dailyCapPerRep}
                    onChange={(e) => setDailyCapPerRep(Number(e.target.value) || 8)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Assignment mode</label>
                  <Select
                    disabled={!canEdit}
                    value={assignmentMode}
                    onValueChange={(v) => setAssignmentMode(v as typeof assignmentMode)}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ROUND_ROBIN">Round Robin</SelectItem>
                      <SelectItem value="LEAST_BOOKED">Least Booked This Week</SelectItem>
                      <SelectItem value="AGENT_PICKS">Agent Picks</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Campaign timezone</label>
                  <Combobox
                    value={timezone}
                    onChange={setTimezone}
                    options={COMMON_TIMEZONES}
                    searchPlaceholder="Search timezone…"
                  />
                </div>
              </div>

              {/* Weekday Working Hours */}
              <div className="space-y-2 border-t border-border-subtle pt-4">
                <div className="text-xs font-semibold text-fg-primary">Working Hours</div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {WEEKDAY_KEYS.map(({ key, label }) => {
                    const row = workingHours[key];
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-control border border-border-subtle bg-muted/35 px-3 py-2 text-xs"
                      >
                        <label className="flex items-center gap-2 font-medium text-fg-primary cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={row.enabled}
                            onChange={(e) =>
                              setWorkingHours((prev) => ({
                                ...prev,
                                [key]: { ...prev[key], enabled: e.target.checked },
                              }))
                            }
                            className="h-4 w-4 accent-[var(--accent)]"
                          />
                          <span className="w-20">{label}</span>
                        </label>
                        {row.enabled ? (
                          <div className="flex items-center gap-1.5 font-mono">
                            <input
                              type="time"
                              disabled={!canEdit}
                              value={row.start}
                              onChange={(e) =>
                                setWorkingHours((prev) => ({
                                  ...prev,
                                  [key]: { ...prev[key], start: e.target.value },
                                }))
                              }
                              className="h-7 rounded-sm border border-border-default bg-surface px-2 text-xs text-fg-primary"
                            />
                            <span className="text-fg-tertiary">–</span>
                            <input
                              type="time"
                              disabled={!canEdit}
                              value={row.end}
                              onChange={(e) =>
                                setWorkingHours((prev) => ({
                                  ...prev,
                                  [key]: { ...prev[key], end: e.target.value },
                                }))
                              }
                              className="h-7 rounded-sm border border-border-default bg-surface px-2 text-xs text-fg-primary"
                            />
                          </div>
                        ) : (
                          <span className="text-fg-tertiary">Unavailable</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Blackout Dates */}
              <div className="space-y-2 border-t border-border-subtle pt-4">
                <div className="text-xs font-semibold text-fg-primary">Blackout Dates</div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    disabled={!canEdit}
                    value={newBlackout}
                    onChange={(e) => setNewBlackout(e.target.value)}
                    className="h-9 rounded-control border border-border-default bg-surface px-3 font-mono text-xs text-fg-primary"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!canEdit || !newBlackout}
                    onClick={() => {
                      if (newBlackout && !blackoutDates.includes(newBlackout)) {
                        setBlackoutDates((prev) => [...prev, newBlackout].sort());
                        setNewBlackout("");
                      }
                    }}
                  >
                    Add blackout date
                  </Button>
                </div>
                {blackoutDates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {blackoutDates.map((d) => (
                      <Badge key={d} variant="code" className="gap-1.5">
                        {d}
                        {canEdit && (
                          <button
                            type="button"
                            aria-label={`Remove ${d}`}
                            onClick={() => setBlackoutDates((prev) => prev.filter((x) => x !== d))}
                            className="text-fg-tertiary hover:text-danger cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {canEdit && (
                <Button type="submit" size="sm" loading={savingRules} loadingText="Saving rules…">
                  Save booking rules
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: INTAKE FORM (DRAG-TO-REORDER) */}
      {tab === "intake" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Custom Intake Form Builder</CardTitle>
              <CardDescription>
                Drag handles (or use arrow buttons) to reorder qualification fields shown to agents
              </CardDescription>
            </div>
            {canEdit && (
              <Button
                size="sm"
                variant="secondary"
                className="gap-1.5"
                onClick={() =>
                  setFields((prev) => [
                    ...prev,
                    {
                      id:
                        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                          ? `field-${crypto.randomUUID()}`
                          : `field-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                      label: "New qualification question",
                      type: "TEXT",
                      required: false,
                      options: [],
                      order: prev.length,
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                Add field
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <Reorder.Group
              axis="y"
              values={fields}
              onReorder={(next) => setFields(next.map((f, idx) => ({ ...f, order: idx })))}
              className="space-y-2.5"
            >
              {fields.map((field, index) => (
                <Reorder.Item
                  key={field.id}
                  value={field}
                  dragListener={canEdit}
                  className="rounded-control border border-border-subtle bg-muted/40 p-3.5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-1.5 text-fg-tertiary">
                      <GripVertical className="h-4 w-4 shrink-0 cursor-grab active:cursor-grabbing" strokeWidth={1.5} />
                      <span className="font-mono text-[11px] tabular-nums">{index + 1}</span>
                    </div>

                    <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <Input
                          disabled={!canEdit}
                          value={field.label}
                          aria-label={`Field ${index + 1} label`}
                          onChange={(e) =>
                            setFields((prev) =>
                              prev.map((f) => (f.id === field.id ? { ...f, label: e.target.value } : f)),
                            )
                          }
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <Select
                          disabled={!canEdit}
                          value={field.type}
                          onValueChange={(v) =>
                            setFields((prev) =>
                              prev.map((f) =>
                                f.id === field.id
                                  ? { ...f, type: v as IntakeFieldRow["type"] }
                                  : f,
                              ),
                            )
                          }
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {INTAKE_FIELD_TYPES.map((ft) => (
                              <SelectItem key={ft} value={ft}>
                                {ft.charAt(0) + ft.slice(1).toLowerCase()}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <label className="flex items-center gap-2 text-xs text-fg-secondary sm:col-span-3 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={field.required}
                          onChange={(e) =>
                            setFields((prev) =>
                              prev.map((f) =>
                                f.id === field.id ? { ...f, required: e.target.checked } : f,
                              ),
                            )
                          }
                          className="h-4 w-4 accent-[var(--accent)]"
                        />
                        Required
                      </label>
                    </div>

                    {canEdit && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Move field up"
                          disabled={index === 0}
                          onClick={() => moveField(index, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </Button>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Move field down"
                          disabled={index === fields.length - 1}
                          onClick={() => moveField(index, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </Button>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Delete field"
                          disabled={fields.length <= 1}
                          onClick={() =>
                            setFields((prev) => prev.filter((f) => f.id !== field.id))
                          }
                          className="text-fg-tertiary hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </Button>
                      </div>
                    )}
                  </div>

                  {field.type === "SELECT" && (
                    <div className="mt-2.5 pl-6">
                      <Input
                        disabled={!canEdit}
                        placeholder="Comma-separated options (e.g. <50 seats, 50-200 seats, 200+ seats)"
                        value={field.options.join(", ")}
                        onChange={(e) =>
                          setFields((prev) =>
                            prev.map((f) =>
                              f.id === field.id
                                ? {
                                    ...f,
                                    options: e.target.value
                                      .split(",")
                                      .map((s) => s.trim())
                                      .filter(Boolean),
                                  }
                                : f,
                            ),
                          )
                        }
                      />
                    </div>
                  )}
                </Reorder.Item>
              ))}
            </Reorder.Group>

            {canEdit && (
              <Button size="sm" loading={savingIntake} loadingText="Saving form…" onClick={saveIntake}>
                Save intake form
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 5: BOOKING LINK */}
      {tab === "link" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <div>
                <CardTitle>Private Agent Booking Link</CardTitle>
                <CardDescription>
                  Random 5-character suffix prevents guessing other campaigns. Rotated URLs automatically show a Link Expired page.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input readOnly value={`/book/${bookingSlug}`} className="font-mono" />
                <Button variant="secondary" size="sm" className="h-9 shrink-0 gap-1.5" onClick={copyBookingUrl}>
                  {copied ? <Check className="h-3.5 w-3.5 text-success" strokeWidth={2} /> : <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  {copied ? "Copied" : "Copy URL"}
                </Button>
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
                  <Dialog open={rotateOpen} onOpenChange={setRotateOpen}>
                    <DialogTrigger asChild>
                      <Button variant="destructive" size="sm" className="gap-1.5">
                        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Rotate booking slug
                      </Button>
                    </DialogTrigger>
                    <DialogContent
                      title="Rotate private booking link?"
                      description={`Rotating immediately moves /book/${bookingSlug} to expired slug history so anyone visiting the old link sees a "Booking link expired" notice. Existing confirmed bookings stay intact.`}
                    >
                      <div className="flex justify-end gap-2 pt-3">
                        <Button variant="ghost" size="sm" onClick={() => setRotateOpen(false)}>
                          Cancel
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          loading={rotating}
                          loadingText="Rotating…"
                          onClick={handleRotateSlug}
                        >
                          Rotate link now
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              )}

              <div className="space-y-2 border-t border-border-subtle pt-4">
                <div className="text-xs font-semibold text-fg-primary">Link Expiry (Optional)</div>
                {canEdit && (
                  <div className="flex flex-wrap items-center gap-2">
                    {expiryDate ? (
                      <>
                        <div className="w-60">
                          <DatePicker
                            value={expiryDate}
                            onChange={(d) => handleSaveExpiry(d)}
                          />
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={savingExpiry}
                          onClick={() => handleSaveExpiry(null)}
                        >
                          Clear expiry
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={savingExpiry}
                        onClick={() =>
                          handleSaveExpiry(new Date(Date.now() + 14 * 86400000))
                        }
                      >
                        Set link expiry (14d)
                      </Button>
                    )}
                  </div>
                )}
                <p className="text-[11px] text-fg-tertiary">
                  {expiryDate
                    ? `Expires on ${expiryDate.toISOString().slice(0, 10)}. Agents visiting after expiry see a Link Expired page.`
                    : "No expiry set — active until manually rotated or campaign is archived."}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <div>
                <CardTitle>Rotated Link History</CardTitle>
                <CardDescription>Retired slugs that resolve to the Link Expired screen</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-border-subtle">
              {slugHistory.length === 0 ? (
                <p className="text-xs text-fg-tertiary">No previous slugs rotated yet.</p>
              ) : (
                slugHistory.map((h) => (
                  <div key={h.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <Link
                      href={`/book/${h.slug}`}
                      className="font-mono text-fg-secondary hover:text-accent hover:underline"
                    >
                      /book/{h.slug}
                    </Link>
                    <Badge variant="warning" className="text-[10px]">Expired</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 6: AI MoM TEMPLATE */}
      {tab === "mom" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>AI Minutes of Meeting Template</CardTitle>
              <CardDescription>
                Tailor how Gemini structures summaries, objections, sales signals,
                and live host questions for {campaign.code} meetings.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveMomTemplate} className="max-w-2xl space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                    Template Preset
                  </label>
                  <Select
                    disabled={!canEdit}
                    value={momPreset}
                    onValueChange={(v) =>
                      handleApplyMomPreset(v as MomTemplatePreset)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DISCOVERY">Discovery Call</SelectItem>
                      <SelectItem value="DEMO">Product Demo</SelectItem>
                      <SelectItem value="EXECUTIVE">Executive / QBR</SelectItem>
                      <SelectItem value="CUSTOM">Custom Template</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                    Template Label
                  </label>
                  <Input
                    disabled={!canEdit}
                    required
                    value={momLabel}
                    onChange={(e) => setMomLabel(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                  Focus Areas (one per line)
                </label>
                <textarea
                  rows={4}
                  disabled={!canEdit}
                  value={momFocusAreas}
                  onChange={(e) => setMomFocusAreas(e.target.value)}
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                  Custom AI Instructions
                </label>
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  value={momInstructions}
                  onChange={(e) => setMomInstructions(e.target.value)}
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60"
                />
              </div>

              {canEdit && (
                <Button type="submit" disabled={savingMomTemplate}>
                  {savingMomTemplate ? "Saving…" : "Save AI MoM Template"}
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      )}
    </PageTransition>
  );
}
