"use client";

import * as React from "react";
import {
  Activity,
  Bell,
  Calendar,
  ExternalLink,
  Globe,
  Layers,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Video,
} from "lucide-react";
import {
  ACCENT_AND_SEMANTIC_TOKENS,
  CAMPAIGN_PALETTE,
  SURFACE_TOKENS,
} from "@/lib/tokens";
import { COMMON_TIMEZONES, DEMO_CLIENTS, TEAM_MEMBERS, type DemoClient } from "@/lib/demo-data";
import { useTheme } from "@/components/providers/theme-provider";
import { PageTransition, CheckmarkDraw, LivePulseDot, StreamingText } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { Badge, CampaignBadge, StatusPill } from "@/components/ui/badge";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { AnimatedTabs } from "@/components/ui/tabs";
import { Sheet } from "@/components/ui/sheet";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { KpiCardSkeleton, TimelineSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

const SECTION_TABS = [
  { value: "all", label: "All" },
  { value: "tokens", label: "Tokens & Palette" },
  { value: "components", label: "Components" },
  { value: "overlays", label: "Data & Overlays" },
  { value: "motion", label: "Motion & States" },
];

export function DesignSystemShowcase() {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [section, setSection] = React.useState("all");
  const [demoTab, setDemoTab] = React.useState("summary");
  const [selectRole, setSelectRole] = React.useState("rep");
  const [tz, setTz] = React.useState("Asia/Kolkata");
  const [pickedDate, setPickedDate] = React.useState<Date>(() => new Date(2026, 11, 10));
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [loadingBtn, setLoadingBtn] = React.useState(false);
  const [replayKey, setReplayKey] = React.useState(0);
  const [statePreview, setStatePreview] = React.useState<"live" | "loading" | "empty" | "error">("live");

  const show = (group: "tokens" | "components" | "overlays" | "motion") =>
    section === "all" || section === group;

  const clientColumns: DataTableColumn<DemoClient>[] = [
    {
      key: "code",
      header: "Code",
      render: (row) => <Badge variant="code">{row.code}</Badge>,
    },
    {
      key: "name",
      header: "Client",
      render: (row) => (
        <div>
          <div className="font-medium text-fg-primary">{row.name}</div>
          <div className="text-xs text-fg-tertiary">{row.industry}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusPill
          status={row.status === "Active" ? "confirmed" : row.status === "Onboarding" ? "pending" : "paused"}
          label={row.status}
        />
      ),
    },
    {
      key: "campaigns",
      header: "Campaigns",
      align: "right",
      render: (row) => <span className="tabular-nums">{row.activeCampaigns}</span>,
    },
    {
      key: "bookings",
      header: "Bookings (Mo)",
      align: "right",
      render: (row) => <span className="font-medium tabular-nums">{row.bookingsThisMonth}</span>,
    },
    {
      key: "showRate",
      header: "Show Rate",
      align: "right",
      render: (row) => <span className="font-medium text-success tabular-nums">{row.showRate}%</span>,
    },
  ];

  return (
    <PageTransition className="pb-16">
      {/* Header with Theme Switcher */}
      <section className="hero-glow border-b border-border-subtle px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">Soft Neumorphism + Light Glass</Badge>
                <Badge variant="neutral">WCAG 2.2 AA</Badge>
                <Badge variant="neutral">Reduced-Transparency Fallback</Badge>
                <Badge variant="neutral">Single Theme File</Badge>
              </div>
              <h1 className="mt-2 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
                DemandFlow Connect Design System
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-fg-secondary">
                Single source of truth for CSS tokens, 12-colour campaign palette, shadcn/ui
                components, and Framer Motion physics across both dark and light themes.
              </p>
            </div>

            {/* Instant Theme Switcher */}
            <div
              role="group"
              aria-label="Theme switcher"
              className="surface-neu-inset inline-flex w-fit shrink-0 items-center gap-1 rounded-control border border-border-subtle p-1"
            >
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  theme === "dark"
                    ? "bg-accent text-accent-foreground"
                    : "text-fg-secondary hover:text-fg-primary",
                )}
              >
                <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
                Dark
              </button>
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  theme === "light"
                    ? "bg-accent text-accent-foreground"
                    : "text-fg-secondary hover:text-fg-primary",
                )}
              >
                <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
                Light
              </button>
            </div>
          </div>

          <div className="mt-5">
            <AnimatedTabs
              items={SECTION_TABS}
              value={section}
              onChange={setSection}
              layoutGroupId="ds-sections"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] space-y-8 px-4 pt-7 lg:px-8">
        {/* 1. TOKENS & PALETTE */}
        {show("tokens") && (
          <section className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-fg-primary">
                1. Core Tokens &amp; Surfaces
              </h2>
              <p className="mt-0.5 text-xs text-fg-secondary">
                All colour values live in <code className="font-mono text-fg-primary">globals.css</code> as CSS custom properties bound into Tailwind utilities.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
              <div className="surface-neu rounded-card border border-border-subtle p-4">
                <Badge variant="code">surface-neu</Badge>
                <div className="mt-2.5 text-sm font-semibold text-fg-primary">
                  Neumorphic Card
                </div>
                <p className="mt-1 text-xs text-fg-secondary">
                  Dual-directional soft extrusion for cards, KPI tiles, and booking shells.
                </p>
              </div>

              <div className="surface-neu-inset rounded-card border border-border-subtle p-4">
                <Badge variant="code">surface-neu-inset</Badge>
                <div className="mt-2.5 text-sm font-semibold text-fg-primary">
                  Recessed Input Well
                </div>
                <p className="mt-1 text-xs text-fg-secondary">
                  Carved inset depth for text fields, search triggers, and slot tracks.
                </p>
              </div>

              <div className="surface-neu rounded-card border border-border-subtle p-4">
                <Badge variant="accent">surface-neu-cta</Badge>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="primary">Brand CTA</Button>
                  <Button size="sm" variant="secondary">Tactile</Button>
                </div>
                <p className="mt-2 text-xs text-fg-secondary">
                  Brand indigo lift on primary CTAs with tactile active press.
                </p>
              </div>

              <div className="surface-glass rounded-card border border-border-default p-4">
                <Badge variant="live">surface-glass</Badge>
                <div className="mt-2.5 text-sm font-semibold text-fg-primary">
                  Frosted Glass Layer
                </div>
                <p className="mt-1 text-xs text-fg-secondary">
                  Sidebar, topbar, dialogs, and command palette — falls back to opaque AA surfaces under reduced transparency.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Ink &amp; Surface Scale</CardTitle>
                    <CardDescription>
                      {theme === "dark"
                        ? "Obsidian-slate neumorphic surfaces with dual shadow depth"
                        : "Cool alabaster canvas with crisp elevated white surfaces"}
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {SURFACE_TOKENS.map((t) => (
                    <div
                      key={t.token}
                      className="flex flex-col gap-2 rounded-control border border-border-subtle p-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "h-9 w-12 shrink-0 rounded-sm border border-border-default",
                            t.swatchClass,
                          )}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-fg-primary">{t.label}</span>
                            <span className="font-mono text-[11px] text-fg-secondary tabular-nums sm:hidden">
                              {theme === "dark" ? t.darkValue : t.lightValue}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] whitespace-nowrap text-fg-tertiary">
                            {t.token}
                          </div>
                          <div className="mt-0.5 text-[11px] text-fg-tertiary sm:hidden">
                            {t.usage}
                          </div>
                        </div>
                      </div>
                      <div className="hidden shrink-0 text-right font-mono text-[11px] text-fg-secondary tabular-nums sm:block">
                        <div>{theme === "dark" ? t.darkValue : t.lightValue}</div>
                        <div className="text-[10px] text-fg-tertiary">{t.usage}</div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Signature Accent, Live Telemetry &amp; Semantics</CardTitle>
                    <CardDescription>Cyan is strictly reserved for live / recording / AI states</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {ACCENT_AND_SEMANTIC_TOKENS.map((t) => (
                    <div
                      key={t.token}
                      className="flex flex-col gap-2 rounded-control border border-border-subtle p-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn("h-9 w-12 shrink-0 rounded-sm", t.swatchClass)}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-fg-primary">{t.label}</span>
                            <span className="font-mono text-[11px] text-fg-secondary tabular-nums sm:hidden">
                              {theme === "dark" ? t.darkValue : t.lightValue}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] whitespace-nowrap text-fg-tertiary">
                            {t.token}
                          </div>
                          <div className="mt-0.5 text-[11px] text-fg-tertiary sm:hidden">
                            {t.usage}
                          </div>
                        </div>
                      </div>
                      <div className="hidden shrink-0 text-right font-mono text-[11px] text-fg-secondary tabular-nums sm:block">
                        <div>{theme === "dark" ? t.darkValue : t.lightValue}</div>
                        <div className="text-[10px] text-fg-tertiary">{t.usage}</div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* 12-Colour Campaign Palette */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>12-Colour Campaign Palette</CardTitle>
                  <CardDescription>
                    Tuned for AA contrast on both dark and light surfaces. Applied via{" "}
                    <code className="font-mono text-fg-primary">data-campaign=&quot;1..12&quot;</code>{" "}
                    for dots, left borders, pills, and calendar events.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {CAMPAIGN_PALETTE.map((c) => (
                    <div
                      key={c.id}
                      data-campaign={c.id}
                      className="camp-border-l flex flex-col justify-between gap-2.5 rounded-control border border-border-subtle bg-muted/40 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="camp-dot h-2.5 w-2.5 rounded-full" />
                          <span className="text-xs font-semibold text-fg-primary">{c.name}</span>
                        </div>
                        <span className="font-mono text-[10px] text-fg-tertiary tabular-nums">
                          {theme === "dark" ? c.darkValue : c.lightValue}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <CampaignBadge code={c.exampleCode} colorId={c.id} />
                        <span className="font-mono text-[10px] whitespace-nowrap text-fg-tertiary">
                          {c.cssVar}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Typography & Radii */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <div>
                    <CardTitle>Typography Scale</CardTitle>
                    <CardDescription>Geist Sans UI + Geist Mono codes + tabular numerals</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle pb-3">
                    <span className="text-[32px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
                      84.2%
                    </span>
                    <span className="font-mono text-xs text-fg-tertiary">Display KPI · 32px / -0.03em / tabular-nums</span>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle pb-3">
                    <span className="text-2xl font-semibold tracking-[-0.025em]">
                      Calm Command Centre
                    </span>
                    <span className="font-mono text-xs text-fg-tertiary">Heading 1 · 24px / -0.025em</span>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle pb-3">
                    <span className="text-lg font-semibold tracking-[-0.02em]">
                      Bookings This Week by Campaign
                    </span>
                    <span className="font-mono text-xs text-fg-tertiary">Heading 2 · 18px / -0.02em</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="code">1010</Badge>
                      <Badge variant="code">1010-02</Badge>
                      <Badge variant="code">/book/1010-02-x7k2p</Badge>
                    </div>
                    <span className="font-mono text-xs text-fg-tertiary">Geist Mono · 12px</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <div>
                    <CardTitle>Radii, Hairlines &amp; Floating Glass</CardTitle>
                    <CardDescription>4px spacing grid · Glass strictly for floating layers</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                    <div className="rounded-card border border-border-default bg-muted/60 p-3">
                      <div className="font-mono font-semibold text-fg-primary">12px</div>
                      <div className="mt-0.5 text-[11px] text-fg-tertiary">Cards</div>
                    </div>
                    <div className="rounded-control border border-border-default bg-muted/60 p-3">
                      <div className="font-mono font-semibold text-fg-primary">8px</div>
                      <div className="mt-0.5 text-[11px] text-fg-tertiary">Controls</div>
                    </div>
                    <div className="rounded-pill border border-border-default bg-muted/60 p-3">
                      <div className="font-mono font-semibold text-fg-primary">9999px</div>
                      <div className="mt-0.5 text-[11px] text-fg-tertiary">Pills/Avatars</div>
                    </div>
                  </div>

                  {/* Floating Glass Demo */}
                  <div className="hero-glow relative overflow-hidden rounded-card border border-border-subtle p-4">
                    <div className="surface-glass flex items-center justify-between rounded-control border border-border-default px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <LivePulseDot tone="live" />
                        <span className="font-medium text-fg-primary">Floating glass layer</span>
                      </div>
                      <kbd className="rounded-sm border border-border-default bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-secondary">
                        ⌘K
                      </kbd>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </section>
        )}

        {/* 2. COMPONENTS */}
        {show("components") && (
          <section className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-fg-primary">
                2. Core UI Components
              </h2>
              <p className="mt-0.5 text-xs text-fg-secondary">
                Accessible keyboard navigation, visible focus rings, Lucide 1.5px stroke icons, and 98% tap-press micro-interaction.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Buttons */}
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Button</CardTitle>
                    <CardDescription>Primary, secondary, ghost, destructive, live &amp; loading</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button>
                      <Plus className="h-4 w-4" strokeWidth={1.75} />
                      Primary
                    </Button>
                    <Button variant="secondary">Secondary</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="destructive">
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Destructive
                    </Button>
                    <Button variant="live">
                      <Video className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Join live
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      loading={loadingBtn}
                      loadingText="Syncing calendar…"
                      onClick={() => {
                        setLoadingBtn(true);
                        window.setTimeout(() => setLoadingBtn(false), 1400);
                      }}
                    >
                      Trigger loading state
                    </Button>
                    <Button size="sm" disabled>
                      Disabled
                    </Button>
                    <Tooltip content="Open notifications" shortcut="N">
                      <Button variant="secondary" size="icon-sm" aria-label="Notifications">
                        <Bell className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                    </Tooltip>
                  </div>
                </CardContent>
              </Card>

              {/* Badges, StatusPills & Avatars */}
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Badges, Status Pills &amp; Avatars</CardTitle>
                    <CardDescription>Live recording pulses, semantic states, and stacked rep avatars</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status="live" />
                    <StatusPill status="recording" />
                    <StatusPill status="confirmed" />
                    <StatusPill status="pending" />
                    <StatusPill status="overdue" />
                    <Badge variant="code">1010-02</Badge>
                    <CampaignBadge code="1024-01" name="CFO Discovery" colorId={3} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name="Arjun Mehta" colorId={1} size="xs" />
                      <Avatar name="Priya Nair" colorId={2} size="sm" online />
                      <Avatar name="Daniel Brooks" colorId={3} size="md" />
                      <Avatar name="Elena Vance" colorId={6} size="lg" />
                    </div>
                    <AvatarStack
                      max={3}
                      size="sm"
                      items={TEAM_MEMBERS.slice(0, 5).map((m) => ({
                        id: m.id,
                        name: m.name,
                        colorId: m.avatarColor,
                      }))}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Form Controls */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <div>
                    <CardTitle>Inputs, Select, Combobox &amp; DatePicker</CardTitle>
                    <CardDescription>8px radius, crisp focus rings, and floating glass popovers</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Search Input
                      </label>
                      <Input
                        placeholder="Client code e.g. 1010"
                        leadingIcon={<Search className="h-3.5 w-3.5" strokeWidth={1.5} />}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Role Select
                      </label>
                      <Select value={selectRole} onValueChange={setSelectRole}>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin / Owner</SelectItem>
                          <SelectItem value="manager">Campaign Manager</SelectItem>
                          <SelectItem value="rep">Sales Rep (Host)</SelectItem>
                          <SelectItem value="agent">Agent (SDR)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Time Zone Combobox
                      </label>
                      <Combobox
                        value={tz}
                        onChange={setTz}
                        options={COMMON_TIMEZONES}
                        leadingIcon={<Globe className="h-3.5 w-3.5" strokeWidth={1.5} />}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Campaign Start DatePicker
                      </label>
                      <DatePicker value={pickedDate} onChange={setPickedDate} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <KpiCard
                label="Show Rate"
                value="84.2%"
                delta="+4.6%"
                footnote="7d rolling"
                accentTone="success"
                sparkline={[72, 75, 78, 77, 81, 83, 84.2]}
                icon={<Activity className="h-4 w-4" strokeWidth={1.5} />}
              />
              <KpiCard
                label="Qualified Pipeline"
                value="39"
                delta="+18%"
                footnote="from 64 calls"
                accentTone="accent"
                sparkline={[22, 26, 29, 31, 33, 36, 39]}
                icon={<Layers className="h-4 w-4" strokeWidth={1.5} />}
              />
              <KpiCard
                label="Live Rooms Today"
                value="14"
                delta="100% HD"
                deltaTone="neutral"
                footnote="LiveKit Cloud"
                accentTone="live"
                sparkline={[8, 10, 9, 12, 11, 13, 14]}
                icon={<Video className="h-4 w-4" strokeWidth={1.5} />}
              />
            </div>
          </section>
        )}

        {/* 3. DATA TABLE, TABS & OVERLAYS */}
        {show("overlays") && (
          <section className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-fg-primary">
                3. DataTable, Animated Tabs &amp; Overlays
              </h2>
              <p className="mt-0.5 text-xs text-fg-secondary">
                Sticky table headers, column filters, animated tab underline, spring drawers, glass dialogs, and interactive lobby toasts.
              </p>
            </div>

            <DataTable
              data={DEMO_CLIENTS}
              columns={clientColumns}
              searchPlaceholder="Search clients by 4-digit code or name…"
              searchFilter={(row, q) =>
                row.code.toLowerCase().includes(q) ||
                row.name.toLowerCase().includes(q) ||
                row.industry.toLowerCase().includes(q)
              }
              filterLabel="Status"
              filterOptions={[
                { value: "Active", label: "Active" },
                { value: "Onboarding", label: "Onboarding" },
              ]}
              filterPredicate={(row, filter) => row.status === filter}
              rowActions={(row) => (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 text-xs"
                  onClick={() =>
                    toast({
                      tone: "default",
                      title: `Client ${row.code} · ${row.name}`,
                      description: `${row.activeCampaigns} active campaigns managed by ${row.leadOwner}.`,
                    })
                  }
                >
                  Inspect
                  <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                </Button>
              )}
            />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Animated Underline Tabs */}
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Tabs with Animated Underline</CardTitle>
                    <CardDescription>Shared layoutId indicator · used in MoM &amp; Meeting sidebar</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <AnimatedTabs
                    layoutGroupId="demo-mom-tabs"
                    value={demoTab}
                    onChange={setDemoTab}
                    items={[
                      { value: "summary", label: "Summary" },
                      { value: "decisions", label: "Decisions", count: 3 },
                      { value: "actions", label: "Action Items", count: 4 },
                      { value: "transcript", label: "Transcript" },
                    ]}
                  />
                  <div className="mt-4 rounded-control border border-border-subtle bg-muted/40 p-3.5 text-xs leading-relaxed text-fg-secondary">
                    {demoTab === "summary" &&
                      "Executive walkthrough confirmed Q1 deployment scope for 140 engineering seats with LiveKit recording and automated MoM distribution."}
                    {demoTab === "decisions" &&
                      "1. Approve SSO + Google Workspace internal app first. 2. Lock 5-minute slot hold timers on all campaign links. 3. Weekly client CSV digest every Monday."}
                    {demoTab === "actions" &&
                      "Arjun Mehta to share VPC peering guide by Dec 9 (linked to 14:22 in transcript). Priya Nair to provision NetSuite sandbox."}
                    {demoTab === "transcript" &&
                      "[14:22] Maya Lin: \"If slot holds expire automatically at five minutes, our outbound desk won't double-book senior architects.\""}
                  </div>
                </CardContent>
              </Card>

              {/* Sheet, Dialog, Toast & Tooltip Triggers */}
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Sheet, Dialog, Toast &amp; Tooltip</CardTitle>
                    <CardDescription>Spring drawers, frosted glass dialogs, and Admit/Deny lobby toasts</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-2.5">
                  <Button variant="secondary" onClick={() => setSheetOpen(true)}>
                    Open Spring Sheet
                  </Button>

                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="secondary">Open Glass Dialog</Button>
                    </DialogTrigger>
                    <DialogContent
                      title="Rotate campaign booking link?"
                      description="Rotating the slug for 1010-02 immediately invalidates the previous URL (/book/1010-02-x7k2p). Active bookings remain unaffected."
                    >
                      <div className="rounded-control border border-border-subtle bg-muted/60 p-3 font-mono text-xs text-fg-secondary">
                        New URL: /book/1010-02-p8w4k
                      </div>
                      <div className="mt-5 flex justify-end gap-2">
                        <DialogClose asChild>
                          <Button variant="ghost" size="sm">Cancel</Button>
                        </DialogClose>
                        <Button
                          size="sm"
                          onClick={() =>
                            toast({
                              tone: "success",
                              title: "Campaign link rotated",
                              description: "New private URL copied to clipboard.",
                            })
                          }
                        >
                          Rotate &amp; copy
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>

                  <Button
                    variant="live"
                    onClick={() =>
                      toast({
                        tone: "live",
                        title: "Lobby request · Henrik Lindholm",
                        description: "CFO at NordicPay Group is waiting to join df-1024-nordicpay.",
                        actions: [
                          {
                            label: "Admit",
                            variant: "primary",
                            onClick: () =>
                              toast({ tone: "success", title: "Henrik admitted to call" }),
                          },
                          {
                            label: "Deny",
                            variant: "destructive",
                            onClick: () =>
                              toast({ tone: "warning", title: "Guest denied entry" }),
                          },
                        ],
                      })
                    }
                  >
                    Trigger Lobby Toast
                  </Button>

                  <Tooltip content="Jump to any client code" shortcut="⌘K">
                    <Button variant="ghost">Hover for shortcut tooltip</Button>
                  </Tooltip>
                </CardContent>
              </Card>
            </div>

            <Sheet
              open={sheetOpen}
              onOpenChange={setSheetOpen}
              title="Campaign 1010-02 · Quick Rules"
              description="Spring-animated side drawer respecting prefers-reduced-motion."
            >
              <div className="space-y-4 text-xs text-fg-secondary">
                <div className="rounded-control border border-border-subtle bg-muted/50 p-3.5">
                  <div className="font-semibold text-fg-primary">Slot Engine Configuration</div>
                  <ul className="mt-2 space-y-1.5 font-mono text-[11px]">
                    <li>Duration: 30 min</li>
                    <li>Buffer before / after: 10m / 10m</li>
                    <li>Min notice: 4 hours</li>
                    <li>Hold lock: 5 minutes</li>
                    <li>Assignment: Agent Picks</li>
                  </ul>
                </div>
                <Button className="w-full" onClick={() => setSheetOpen(false)}>
                  Done
                </Button>
              </div>
            </Sheet>
          </section>
        )}

        {/* 4. MOTION, SKELETONS & EMPTY STATES */}
        {show("motion") && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-fg-primary">
                  4. Motion, Content Skeletons &amp; Empty States
                </h2>
                <p className="mt-0.5 text-xs text-fg-secondary">
                  150–250ms ease-out transitions, AI streaming shimmer, SVG checkmark draw, and content-shaped skeletons.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5"
                onClick={() => setReplayKey((k) => k + 1)}
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                Replay motion demos
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* AI Streaming + Checkmark */}
              <Card className="lg:col-span-6">
                <CardHeader>
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-live" strokeWidth={1.75} />
                      AI Streaming MoM &amp; Confirmation Draw
                    </CardTitle>
                    <CardDescription>Word-by-word reveal with cyan shimmer + SVG path draw</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-control border border-live-border bg-live-soft/30 p-3.5">
                    <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold text-live">
                      <LivePulseDot tone="live" />
                      <span>AI Minutes · Generating Summary</span>
                    </div>
                    <StreamingText
                      key={`stream-${replayKey}`}
                      text="Confirmed Q1 deployment timeline for VantaScale Cloud. Security team requested VPC peering documentation and DPA addendum by Thursday 17:00 IST."
                    />
                  </div>

                  <div className="flex items-center gap-4 rounded-control border border-border-subtle bg-muted/40 p-3.5">
                    <CheckmarkDraw key={`check-${replayKey}`} size={44} />
                    <div>
                      <div className="text-sm font-semibold text-fg-primary">
                        Slot booked &amp; calendar invite dispatched
                      </div>
                      <div className="text-xs text-fg-secondary">
                        Checkmark draws smoothly upon booking confirmation.
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Content-shaped Skeletons */}
              <Card className="lg:col-span-6">
                <CardHeader>
                  <div>
                    <CardTitle>Content-Shaped Skeletons</CardTitle>
                    <CardDescription>Never full-page spinners — skeletons mirror real bento geometry</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <KpiCardSkeleton />
                  <TimelineSkeleton />
                </CardContent>
              </Card>
            </div>

            {/* Interactive Dashboard Page-State Switcher (Live / Loading / Empty / Error) */}
            <Card>
              <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Page State Patterns</CardTitle>
                  <CardDescription>
                    Interactive switcher for Live, Loading (content-shaped skeletons), Empty, and Error states
                  </CardDescription>
                </div>
                <div
                  role="group"
                  aria-label="Preview page states"
                  className="inline-flex w-fit items-center rounded-control border border-border-subtle bg-muted p-0.5 text-xs"
                >
                  {(["live", "loading", "empty", "error"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatePreview(st)}
                      className={cn(
                        "rounded-[6px] px-2.5 py-1 font-medium capitalize transition-colors cursor-pointer",
                        statePreview === st
                          ? "surface-neu-button text-accent"
                          : "text-fg-tertiary hover:text-fg-secondary",
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent>
                {statePreview === "live" && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <KpiCard
                      label="Show Rate (7d)"
                      value="84.2%"
                      delta="+4.6%"
                      footnote="vs prior 7d"
                      accentTone="success"
                      sparkline={[74, 77, 76, 79, 81, 83, 84.2]}
                      icon={<Activity className="h-4 w-4" strokeWidth={1.5} />}
                    />
                    <KpiCard
                      label="Bookings This Week"
                      value="64"
                      delta="+14.3%"
                      footnote="of 76 goal"
                      accentTone="accent"
                      sparkline={[41, 46, 52, 49, 58, 61, 64]}
                      icon={<Calendar className="h-4 w-4" strokeWidth={1.5} />}
                    />
                  </div>
                )}
                {statePreview === "loading" && (
                  <div className="space-y-3">
                    <KpiCardSkeleton />
                    <TimelineSkeleton />
                  </div>
                )}
                {statePreview === "empty" && (
                  <EmptyState
                    variant="calendar"
                    title="No campaigns scheduled for this client yet"
                    description="Create a campaign to generate a unique code (e.g. 1068-01), assign sales reps, and publish a private agent booking desk."
                    action={
                      <Button size="sm" className="gap-1.5" onClick={() => setStatePreview("live")}>
                        <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} />
                        New campaign
                      </Button>
                    }
                  />
                )}
                {statePreview === "error" && (
                  <EmptyState
                    variant="error"
                    title="Unable to reach Google Calendar API"
                    description="Free/busy cache is 14 minutes old. Retry the connection or re-authenticate your Google Workspace token in Integrations."
                    action={
                      <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => setStatePreview("live")}>
                        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Retry sync
                      </Button>
                    }
                  />
                )}
              </CardContent>
            </Card>
          </section>
        )}
      </div>
    </PageTransition>
  );
}
