"use client";

import * as React from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  EyeOff,
  Globe,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { CAMPAIGN_PALETTE, type CampaignColorId } from "@/lib/tokens";
import { cn } from "@/lib/utils";
import {
  buildInlineIframeSnippet,
  buildPopupButtonSnippet,
  buildPostMessageListenerSnippet,
  buildPublicBookingUrl,
} from "@/features/public-booking/lib/embed-snippets";
import {
  slugifyMeetingName,
  type IntakeQuestionItem,
} from "../lib/schemas";
import type {
  MeetingTypeDTO,
  RepMeetingTypesPageData,
} from "../server/meeting-type-service";

const LOCATION_META = {
  GOOGLE_MEET: { label: "Google Meet", icon: Video },
  PHONE: { label: "Phone call", icon: Phone },
  IN_PERSON: { label: "In-person", icon: MapPin },
} as const;

interface FormState {
  id: string | null;
  name: string;
  slug: string;
  slugTouched: boolean;
  description: string;
  durationMin: number;
  locationType: "GOOGLE_MEET" | "PHONE" | "IN_PERSON";
  locationDetails: string;
  bufferBefore: number;
  bufferAfter: number;
  minNoticeMin: number;
  maxDaysAhead: number;
  dailyCap: number;
  colorId: number;
  active: boolean;
  intakeQuestions: IntakeQuestionItem[];
}

function createBlankForm(): FormState {
  return {
    id: null,
    name: "",
    slug: "",
    slugTouched: false,
    description: "",
    durationMin: 30,
    locationType: "GOOGLE_MEET",
    locationDetails: "Google Meet video room",
    bufferBefore: 10,
    bufferAfter: 10,
    minNoticeMin: 120,
    maxDaysAhead: 21,
    dailyCap: 6,
    colorId: 1,
    active: true,
    intakeQuestions: [],
  };
}

export function MeetingTypesManager({
  initialData,
}: {
  initialData: RepMeetingTypesPageData;
}) {
  const { toast } = useToast();
  const [data, setData] = React.useState<RepMeetingTypesPageData>(initialData);
  const [origin, setOrigin] = React.useState("http://localhost:3000");

  // Profile form state
  const [username, setUsername] = React.useState(initialData.targetUser.username ?? "");
  const [publicBio, setPublicBio] = React.useState(initialData.targetUser.publicBio ?? "");
  const [publicNoIndex, setPublicNoIndex] = React.useState(
    initialData.targetUser.publicNoIndex,
  );
  const [savingProfile, setSavingProfile] = React.useState(false);

  // Create / Edit dialog state
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [form, setForm] = React.useState<FormState>(createBlankForm);
  const [savingForm, setSavingForm] = React.useState(false);
  const [newQuestionLabel, setNewQuestionLabel] = React.useState("");
  const [newQuestionType, setNewQuestionType] = React.useState<IntakeQuestionItem["type"]>("TEXT");
  const [newQuestionRequired, setNewQuestionRequired] = React.useState(false);
  const [newQuestionOptions, setNewQuestionOptions] = React.useState("");

  // Embed dialog state
  const [embedTarget, setEmbedTarget] = React.useState<MeetingTypeDTO | null>(null);
  const [embedTab, setEmbedTab] = React.useState("iframe");
  const [embedTheme, setEmbedTheme] = React.useState<"dark" | "light">("dark");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const reloadForRep = async (userId: string) => {
    const res = await fetch(`/api/meeting-types?userId=${encodeURIComponent(userId)}`);
    if (!res.ok) return;
    const next = (await res.json()) as RepMeetingTypesPageData;
    setData(next);
    setUsername(next.targetUser.username ?? "");
    setPublicBio(next.targetUser.publicBio ?? "");
    setPublicNoIndex(next.targetUser.publicNoIndex);
  };

  const copyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast({ tone: "success", title: `Copied ${label}` });
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast({ tone: "warning", title: "Could not access clipboard" });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/meeting-types/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: data.targetUser.id,
          username,
          publicBio,
          publicNoIndex,
        }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          tone: "danger",
          title: "Profile update failed",
          description: payload.error ?? "Check your username format.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Public profile saved",
        description: publicNoIndex
          ? "Search engine indexing disabled (noindex)."
          : "Public profile is discoverable and live.",
      });
      await reloadForRep(data.targetUser.id);
    } finally {
      setSavingProfile(false);
    }
  };

  const openCreateModal = () => {
    setForm(createBlankForm());
    setNewQuestionLabel("");
    setNewQuestionOptions("");
    setEditorOpen(true);
  };

  const openEditModal = (mt: MeetingTypeDTO) => {
    setForm({
      id: mt.id,
      name: mt.name,
      slug: mt.slug,
      slugTouched: true,
      description: mt.description,
      durationMin: mt.durationMin,
      locationType: mt.locationType,
      locationDetails: mt.locationDetails,
      bufferBefore: mt.bufferBefore,
      bufferAfter: mt.bufferAfter,
      minNoticeMin: mt.minNoticeMin,
      maxDaysAhead: mt.maxDaysAhead,
      dailyCap: mt.dailyCap,
      colorId: mt.colorId,
      active: mt.active,
      intakeQuestions: mt.intakeQuestions,
    });
    setNewQuestionLabel("");
    setNewQuestionOptions("");
    setEditorOpen(true);
  };

  const addQuestion = () => {
    const label = newQuestionLabel.trim();
    if (!label) return;
    const options =
      newQuestionType === "SELECT"
        ? newQuestionOptions
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    setForm((prev) => ({
      ...prev,
      intakeQuestions: [
        ...prev.intakeQuestions,
        {
          id: `q-${Date.now().toString(36)}`,
          label,
          type: newQuestionType,
          required: newQuestionRequired,
          ...(options && options.length > 0 ? { options } : {}),
        },
      ],
    }));
    setNewQuestionLabel("");
    setNewQuestionOptions("");
    setNewQuestionRequired(false);
  };

  const handleSaveMeetingType = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    try {
      const url = form.id
        ? `/api/meeting-types/${encodeURIComponent(form.id)}`
        : "/api/meeting-types";
      const method = form.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: data.targetUser.id,
          name: form.name,
          slug: form.slug,
          description: form.description,
          durationMin: form.durationMin,
          locationType: form.locationType,
          locationDetails: form.locationDetails,
          bufferBefore: form.bufferBefore,
          bufferAfter: form.bufferAfter,
          minNoticeMin: form.minNoticeMin,
          maxDaysAhead: form.maxDaysAhead,
          dailyCap: form.dailyCap,
          colorId: form.colorId,
          active: form.active,
          intakeQuestions: form.intakeQuestions,
        }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          tone: "danger",
          title: "Could not save meeting type",
          description: payload.error ?? "Please check the form fields.",
        });
        return;
      }
      toast({
        tone: "success",
        title: form.id ? "Meeting type updated" : "Meeting type created",
      });
      setEditorOpen(false);
      await reloadForRep(data.targetUser.id);
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleActive = async (mt: MeetingTypeDTO) => {
    const res = await fetch(`/api/meeting-types/${encodeURIComponent(mt.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !mt.active }),
    });
    if (res.ok) {
      toast({
        tone: "success",
        title: !mt.active ? `${mt.name} activated` : `${mt.name} paused`,
      });
      await reloadForRep(data.targetUser.id);
    } else {
      toast({
        tone: "danger",
        title: "Update failed",
        description: "Could not change meeting type status.",
      });
    }
  };

  const handleDelete = async (mt: MeetingTypeDTO) => {
    if (
      !window.confirm(
        `Delete "${mt.name}"? (If bookings already exist, it will be deactivated instead.)`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/meeting-types/${encodeURIComponent(mt.id)}`, {
      method: "DELETE",
    });
    const payload = (await res.json()) as { action?: string; error?: string };
    if (!res.ok) {
      toast({ tone: "danger", title: payload.error ?? "Delete failed" });
      return;
    }
    toast({
      tone: "default",
      title:
        payload.action === "deactivated"
          ? "Deactivated (has bookings)"
          : "Meeting type deleted",
    });
    await reloadForRep(data.targetUser.id);
  };

  const savedUsername = (data.targetUser.username || "").trim();
  const hasSavedUsername = savedUsername.length > 0;
  const activeUsername = savedUsername || username.trim() || "set-username-first";
  const publicProfileUrl = hasSavedUsername
    ? `${origin}/meet/${savedUsername}`
    : "";

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-1.5 text-xs text-fg-secondary">
            <Link href="/settings" className="font-medium transition-colors hover:text-accent">
              Settings
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-fg-primary">Meeting Types</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">External Public Booking</Badge>
          </div>
          <h1 className="mt-1.5 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Meeting Types &amp; Public Booking Links
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Configure shareable booking pages, custom intake questions, embeddable widgets, and SEO controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.actor.role === "ADMIN" && data.selectableReps.length > 0 && (
            <select
              aria-label="Manage meeting types for rep"
              value={data.targetUser.id}
              onChange={(e) => reloadForRep(e.target.value)}
              className="surface-neu-inset h-9 rounded-control border border-border-subtle px-3 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            >
              {data.selectableReps.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.username ? `/meet/${r.username}` : r.role})
                </option>
              ))}
            </select>
          )}
          <Button size="sm" className="gap-1.5" onClick={openCreateModal}>
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            New meeting type
          </Button>
        </div>
      </div>

      {/* Public Profile & SEO Settings Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar
                name={data.targetUser.name}
                colorId={((data.targetUser.avatarColor % 12) || 1) as CampaignColorId}
                size="md"
              />
              <div>
                <CardTitle>{data.targetUser.name}&apos;s Public Profile</CardTitle>
                <CardDescription>
                  Share <span className="font-mono text-fg-secondary">/meet/{activeUsername}</span> to let prospects choose any active meeting type.
                </CardDescription>
              </div>
            </div>

            {data.targetUser.username && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="gap-1.5"
                  onClick={() => copyText("profile", publicProfileUrl, "public profile URL")}
                >
                  {copiedKey === "profile" ? (
                    <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.75} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  Copy profile link
                </Button>
                <Button asChild size="sm" variant="ghost" className="gap-1.5">
                  <Link href={`/meet/${data.targetUser.username}`} target="_blank">
                    Preview
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-secondary">
                Public username slug
              </label>
              <Input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="arjun-mehta"
                leadingIcon={<Globe className="h-4 w-4" strokeWidth={1.5} />}
              />
              <p className="font-mono text-[11px] text-fg-tertiary">
                /meet/{username || "username"}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-secondary">
                Short bio (shown on public profile)
              </label>
              <Input
                value={publicBio}
                onChange={(e) => setPublicBio(e.target.value)}
                placeholder="Enterprise cloud discovery & architecture reviews"
              />
            </div>

            <div className="flex flex-col justify-between gap-3">
              <label className="surface-neu-inset flex cursor-pointer items-start gap-2.5 rounded-control border border-border-subtle p-3">
                <input
                  type="checkbox"
                  checked={publicNoIndex}
                  onChange={(e) => setPublicNoIndex(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                />
                <div className="text-xs">
                  <div className="flex items-center gap-1.5 font-medium text-fg-primary">
                    {publicNoIndex ? (
                      <EyeOff className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
                    ) : (
                      <Search className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                    )}
                    Hide from search engines (noindex)
                  </div>
                  <p className="mt-0.5 text-[11px] text-fg-tertiary">
                    Adds robots noindex/nofollow to /meet/{username || "username"} pages.
                  </p>
                </div>
              </label>

              <div className="flex justify-end">
                <Button type="submit" size="sm" loading={savingProfile}>
                  Save profile &amp; SEO
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Meeting Types Grid */}
      {data.meetingTypes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium text-fg-primary">No meeting types yet</p>
            <p className="mt-1 text-xs text-fg-secondary">
              Create your first shareable meeting type (e.g., 30-Min Discovery Call) to start accepting public bookings.
            </p>
            <Button size="sm" className="mt-4 gap-1.5" onClick={openCreateModal}>
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Create meeting type
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {data.meetingTypes.map((mt) => {
            const loc = LOCATION_META[mt.locationType];
            const LocIcon = loc.icon;
            const liveUrl = buildPublicBookingUrl(origin, activeUsername, mt.slug);

            return (
              <div
                key={mt.id}
                data-campaign={mt.colorId}
                className={cn(
                  "surface-card camp-border-l flex flex-col justify-between gap-4 rounded-card p-5 transition-all hover:border-border-strong",
                  !mt.active && "opacity-65",
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="truncate text-base font-semibold text-fg-primary">
                          {mt.name}
                        </h2>
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-fg-tertiary">
                        {hasSavedUsername
                          ? `/meet/${savedUsername}/${mt.slug}`
                          : "Save your public username above to activate this link"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleActive(mt)}
                      className="shrink-0 cursor-pointer"
                      aria-label={mt.active ? "Pause meeting type" : "Activate meeting type"}
                    >
                      <Badge variant={mt.active ? "success" : "neutral"}>
                        {mt.active ? "Active" : "Paused"}
                      </Badge>
                    </button>
                  </div>

                  {mt.description && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-fg-secondary">
                      {mt.description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 text-[11px] text-fg-secondary">
                    <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-canvas/60 px-2 py-0.5 tabular-nums">
                      <Clock className="h-3 w-3 text-accent" strokeWidth={1.5} />
                      {mt.durationMin}m
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-canvas/60 px-2 py-0.5">
                      <LocIcon className="h-3 w-3 text-accent" strokeWidth={1.5} />
                      {loc.label}
                    </span>
                    <span className="inline-flex items-center rounded-pill border border-border-subtle bg-canvas/60 px-2 py-0.5 tabular-nums">
                      {mt.bufferBefore}/{mt.bufferAfter}m buffer
                    </span>
                    <span className="inline-flex items-center rounded-pill border border-border-subtle bg-canvas/60 px-2 py-0.5 tabular-nums">
                      Cap {mt.dailyCap}/day
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-fg-tertiary tabular-nums">
                    <span>Min notice: {mt.minNoticeMin}m</span>
                    <span>·</span>
                    <span>Horizon: {mt.maxDaysAhead}d</span>
                    <span>·</span>
                    <span>{mt.intakeQuestions.length} questions</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 border-t border-border-subtle pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!hasSavedUsername}
                    className="gap-1.5 text-xs"
                    onClick={() => copyText(mt.id, liveUrl, `${mt.name} link`)}
                  >
                    {copiedKey === mt.id ? (
                      <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.75} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                    Copy link
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!hasSavedUsername}
                    className="gap-1.5 text-xs"
                    onClick={() => {
                      setEmbedTarget(mt);
                      setEmbedTab("iframe");
                    }}
                  >
                    <Code2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Embed
                  </Button>
                  {hasSavedUsername ? (
                    <Button asChild size="sm" variant="ghost" className="gap-1 text-xs">
                      <Link href={`/meet/${savedUsername}/${mt.slug}`} target="_blank">
                        Open
                        <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                      </Link>
                    </Button>
                  ) : (
                    <Button type="button" size="sm" variant="ghost" disabled className="gap-1 text-xs">
                      Set username
                    </Button>
                  )}
                  <div className="ml-auto flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Edit ${mt.name}`}
                      onClick={() => openEditModal(mt)}
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${mt.name}`}
                      onClick={() => handleDelete(mt)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-fg-tertiary hover:text-danger" strokeWidth={1.5} />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Meeting Type Modal */}
      <Dialog.Root open={editorOpen} onOpenChange={setEditorOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-canvas/70 backdrop-blur-xs" />
          <Dialog.Content
            aria-describedby={undefined}
            className="surface-glass fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-card border border-border-default focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
              <Dialog.Title className="text-base font-semibold text-fg-primary">
                {form.id ? "Edit Meeting Type" : "Create Meeting Type"}
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Close">
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </Dialog.Close>
            </div>

            <form
              onSubmit={handleSaveMeetingType}
              className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-fg-secondary">Name</label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        name: nextName,
                        slug: prev.slugTouched ? prev.slug : slugifyMeetingName(nextName),
                      }));
                    }}
                    placeholder="30-Min Discovery Call"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-fg-secondary">URL Slug</label>
                  <Input
                    required
                    value={form.slug}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        slugTouched: true,
                        slug: e.target.value.toLowerCase(),
                      }))
                    }
                    placeholder="discovery-30"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-fg-secondary">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="What will you cover during this call?"
                  className="surface-neu-inset w-full rounded-control border border-border-subtle px-3 py-2 text-xs text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-fg-secondary">
                    Duration (min)
                  </label>
                  <Input
                    type="number"
                    min={10}
                    max={240}
                    value={form.durationMin}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, durationMin: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-fg-secondary">Location</label>
                  <select
                    value={form.locationType}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        locationType: e.target.value as FormState["locationType"],
                      }))
                    }
                    className="surface-neu-inset h-9 w-full rounded-control border border-border-subtle px-2.5 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  >
                    <option value="GOOGLE_MEET">Google Meet</option>
                    <option value="PHONE">Phone call</option>
                    <option value="IN_PERSON">In-person</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-fg-secondary">
                    Location details
                  </label>
                  <Input
                    value={form.locationDetails}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, locationDetails: e.target.value }))
                    }
                    placeholder="Dial-in / office address"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-fg-secondary">Buf before</label>
                  <Input
                    type="number"
                    min={0}
                    max={120}
                    value={form.bufferBefore}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, bufferBefore: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-fg-secondary">Buf after</label>
                  <Input
                    type="number"
                    min={0}
                    max={120}
                    value={form.bufferAfter}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, bufferAfter: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-fg-secondary">Min notice (m)</label>
                  <Input
                    type="number"
                    min={0}
                    max={10080}
                    value={form.minNoticeMin}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, minNoticeMin: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-fg-secondary">Max days</label>
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    value={form.maxDaysAhead}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, maxDaysAhead: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-fg-secondary">Daily cap</label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={form.dailyCap}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, dailyCap: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>

              {/* Colour Palette */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-fg-secondary">Accent colour</label>
                <div className="flex flex-wrap gap-1.5">
                  {CAMPAIGN_PALETTE.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-campaign={c.id}
                      onClick={() => setForm((prev) => ({ ...prev, colorId: c.id }))}
                      className={cn(
                        "camp-pill rounded-pill px-2.5 py-1 text-[11px] font-medium cursor-pointer",
                        form.colorId === c.id && "ring-2 ring-accent ring-offset-1 ring-offset-canvas",
                      )}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Intake Questions Builder */}
              <div className="space-y-2 rounded-control border border-border-subtle bg-surface/60 p-3.5">
                <div className="text-xs font-semibold text-fg-primary">
                  Custom Intake Questions ({form.intakeQuestions.length})
                </div>

                {form.intakeQuestions.length > 0 && (
                  <div className="space-y-1.5">
                    {form.intakeQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-canvas/60 px-3 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-fg-primary">{q.label}</span>
                          <span className="ml-2 font-mono text-[10px] text-fg-tertiary">
                            {q.type}
                            {q.required ? " · Required" : ""}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              intakeQuestions: prev.intakeQuestions.filter((i) => i.id !== q.id),
                            }))
                          }
                          className="text-fg-tertiary hover:text-danger cursor-pointer"
                          aria-label={`Remove ${q.label}`}
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid gap-2 pt-1 sm:grid-cols-[1fr_110px_auto]">
                  <Input
                    value={newQuestionLabel}
                    onChange={(e) => setNewQuestionLabel(e.target.value)}
                    placeholder="Add a question (e.g., Company size)"
                  />
                  <select
                    value={newQuestionType}
                    onChange={(e) =>
                      setNewQuestionType(e.target.value as IntakeQuestionItem["type"])
                    }
                    className="surface-neu-inset h-9 rounded-control border border-border-subtle px-2 text-xs text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  >
                    <option value="TEXT">Short text</option>
                    <option value="TEXTAREA">Long text</option>
                    <option value="SELECT">Dropdown</option>
                    <option value="PHONE">Phone</option>
                    <option value="EMAIL">Email</option>
                  </select>
                  <Button type="button" size="sm" variant="secondary" onClick={addQuestion}>
                    Add
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-[11px] text-fg-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newQuestionRequired}
                      onChange={(e) => setNewQuestionRequired(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[var(--accent)]"
                    />
                    Required question
                  </label>
                  {newQuestionType === "SELECT" && (
                    <Input
                      value={newQuestionOptions}
                      onChange={(e) => setNewQuestionOptions(e.target.value)}
                      placeholder="Comma-separated options (e.g., 1-10, 11-50, 50+)"
                      className="h-7 flex-1 text-xs"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border-subtle pt-3">
                <label className="flex items-center gap-2 text-xs text-fg-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, active: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  Active (visible on public profile)
                </label>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditorOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" loading={savingForm}>
                    {form.id ? "Save changes" : "Create meeting type"}
                  </Button>
                </div>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Embed & Share Modal */}
      <Dialog.Root
        open={Boolean(embedTarget)}
        onOpenChange={(open) => !open && setEmbedTarget(null)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-canvas/70 backdrop-blur-xs" />
          <Dialog.Content
            aria-describedby={undefined}
            className="surface-glass fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-card border border-border-default p-6 focus:outline-none"
          >
            {embedTarget && (() => {
              const iframeCode = buildInlineIframeSnippet({
                baseUrl: origin,
                username: activeUsername,
                meetingTypeSlug: embedTarget.slug,
                meetingTypeName: embedTarget.name,
                theme: embedTheme,
              });
              const popupCode = buildPopupButtonSnippet({
                baseUrl: origin,
                username: activeUsername,
                meetingTypeSlug: embedTarget.slug,
                buttonLabel: `Book ${embedTarget.name}`,
                theme: embedTheme,
              });
              const listenerCode = buildPostMessageListenerSnippet();
              const activeSnippet =
                embedTab === "iframe"
                  ? iframeCode
                  : embedTab === "popup"
                    ? popupCode
                    : listenerCode;

              return (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Dialog.Title className="text-base font-semibold text-fg-primary">
                        Embed {embedTarget.name}
                      </Dialog.Title>
                      <p className="mt-0.5 text-xs text-fg-secondary">
                        Drop into any marketing site or landing page. Emits a postMessage &quot;booked&quot; event on confirmation.
                      </p>
                    </div>
                    <Dialog.Close asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Close">
                        <X className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                    </Dialog.Close>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <AnimatedTabs
                      layoutGroupId="embed-snippet-tabs"
                      value={embedTab}
                      onChange={setEmbedTab}
                      items={[
                        { value: "iframe", label: "Inline iframe" },
                        { value: "popup", label: "Popup button" },
                        { value: "events", label: "Booked event" },
                      ]}
                    />

                    <div className="flex items-center gap-1 rounded-control border border-border-subtle bg-canvas/60 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setEmbedTheme("dark")}
                        className={cn(
                          "rounded-control px-2.5 py-1 cursor-pointer",
                          embedTheme === "dark"
                            ? "bg-surface text-fg-primary"
                            : "text-fg-tertiary",
                        )}
                      >
                        Dark
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmbedTheme("light")}
                        className={cn(
                          "rounded-control px-2.5 py-1 cursor-pointer",
                          embedTheme === "light"
                            ? "bg-surface text-fg-primary"
                            : "text-fg-tertiary",
                        )}
                      >
                        Light
                      </button>
                    </div>
                  </div>

                  <pre className="max-h-64 overflow-x-auto rounded-control border border-border-subtle bg-canvas p-3.5 font-mono text-xs leading-relaxed text-fg-primary">
                    <code>{activeSnippet}</code>
                  </pre>

                  <div className="flex items-center justify-between gap-2">
                    <Button asChild size="sm" variant="ghost" className="gap-1.5 text-xs">
                      <Link
                        href={`/meet/${activeUsername}/${embedTarget.slug}?embed=true&theme=${embedTheme}`}
                        target="_blank"
                      >
                        Preview embed mode
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      className="gap-1.5"
                      onClick={() => copyText("snippet", activeSnippet, "embed snippet")}
                    >
                      {copiedKey === "snippet" ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      )}
                      Copy snippet
                    </Button>
                  </div>
                </div>
              );
            })()}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </PageTransition>
  );
}
