"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_LIGHT_ACCENT,
  PALETTE_PRESETS,
  checkWhiteOnAccentContrast,
  deriveDarkAccent,
  derivePaletteTokens,
  normalizeHex,
  type DockSize,
  type PalettePresetId,
  type ThemePreference,
} from "@/lib/appearance-palette";
import { cn } from "@/lib/utils";

const PREVIEW_CHART_BARS = [
  { day: "Mon", count: 4 },
  { day: "Tue", count: 7 },
  { day: "Wed", count: 0 },
  { day: "Thu", count: 9 },
  { day: "Fri", count: 6 },
];

export function AppearanceSettingsTab() {
  const {
    theme,
    mode,
    palette,
    customAccent,
    dockMagnification,
    dockAutoHide,
    dockSize,
    savingAppearance,
    updateAppearance,
    resetAppearance,
  } = useTheme();
  const { toast } = useToast();

  const [hexDraft, setHexDraft] = React.useState<string>(
    customAccent ?? DEFAULT_LIGHT_ACCENT,
  );

  React.useEffect(() => {
    if (customAccent) {
      setHexDraft(customAccent);
    }
  }, [customAccent]);

  const normalizedDraft = normalizeHex(hexDraft);
  const contrastCheck = React.useMemo(
    () => (normalizedDraft ? checkWhiteOnAccentContrast(normalizedDraft) : null),
    [normalizedDraft],
  );

  const derivedDarkCustom = React.useMemo(
    () => (normalizedDraft ? deriveDarkAccent(normalizedDraft) : null),
    [normalizedDraft],
  );

  // Live preview tokens reflect the currently active palette (or valid draft if user is editing custom)
  const previewPalette = palette === "custom" ? "custom" : palette;
  const previewCustomHex =
    palette === "custom"
      ? normalizedDraft && contrastCheck?.passesAA
        ? normalizedDraft
        : customAccent ?? DEFAULT_LIGHT_ACCENT
      : null;

  const previewTokens = React.useMemo(
    () => derivePaletteTokens(previewPalette, previewCustomHex, theme),
    [previewPalette, previewCustomHex, theme],
  );

  const handleModeChange = async (nextMode: ThemePreference) => {
    const res = await updateAppearance({ mode: nextMode }, { persist: true });
    if (!res.ok) {
      toast({ tone: "danger", title: "Could not save theme mode", description: res.error });
    }
  };

  const handleSelectPreset = async (presetId: PalettePresetId, name: string) => {
    const res = await updateAppearance(
      { palette: presetId, customAccent: null },
      { persist: true },
    );
    if (!res.ok) {
      toast({ tone: "danger", title: "Could not save palette", description: res.error });
      return;
    }
    toast({
      tone: "success",
      title: `${name} palette applied`,
      description: "Saved to your profile and synced across calendar campaign accents.",
    });
  };

  const handleApplyCustom = async (hexToApply: string) => {
    const clean = normalizeHex(hexToApply);
    if (!clean) {
      toast({
        tone: "warning",
        title: "Invalid hex colour",
        description: "Enter a 6-digit hex code such as 2F6F8F.",
      });
      return;
    }
    const check = checkWhiteOnAccentContrast(clean);
    if (!check.passesAA) {
      toast({
        tone: "warning",
        title: "Contrast too low for WCAG AA",
        description: `White text contrast is ${check.ratio}:1. Use ${check.suggestedHex} (${check.suggestedRatio}:1) instead.`,
      });
      return;
    }
    setHexDraft(clean);
    const res = await updateAppearance(
      { palette: "custom", customAccent: clean },
      { persist: true },
    );
    if (!res.ok) {
      toast({ tone: "danger", title: "Could not save custom accent", description: res.error });
      return;
    }
    toast({
      tone: "success",
      title: `Custom accent ${clean} saved`,
      description: `WCAG AA verified (${check.ratio}:1) with automatic dark-mode & calendar derivation.`,
    });
  };

  const handleReset = async () => {
    const res = await resetAppearance();
    if (!res.ok) {
      toast({ tone: "danger", title: "Reset failed", description: res.error });
      return;
    }
    setHexDraft(DEFAULT_LIGHT_ACCENT);
    toast({
      tone: "success",
      title: "Appearance reset to default",
      description: "Restored Teal Slate palette and default Light mode.",
    });
  };

  const modeOptions: Array<{
    value: ThemePreference;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="space-y-6">
      {/* Row 1: Theme Mode + Palette Presets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Theme Mode + Presets + Custom Picker */}
        <div className="space-y-6 lg:col-span-7">
          {/* Theme Mode Card */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Theme Mode</CardTitle>
                <CardDescription>
                  Choose Light, Dark, or follow your operating system automatically.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={savingAppearance}
                onClick={handleReset}
                className="gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                Reset to default
              </Button>
            </CardHeader>
            <CardContent>
              <div
                role="radiogroup"
                aria-label="Theme mode"
                className="surface-neu-inset grid grid-cols-3 gap-1.5 rounded-control border border-border-subtle p-1.5"
              >
                {modeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = mode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => void handleModeChange(opt.value)}
                      className={cn(
                        "flex h-10 items-center justify-center gap-2 rounded-[8px] text-sm font-medium transition-all duration-150 cursor-pointer",
                        active
                          ? "surface-neu-button bg-elevated text-accent"
                          : "text-fg-secondary hover:text-fg-primary",
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.6} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-fg-secondary">
                Active mode:{" "}
                <span className="font-medium text-fg-primary capitalize">{mode}</span>
                {mode === "system" ? ` (currently rendering ${theme})` : ""}. Surfaces, text, borders, and status colours remain constant for WCAG AA legibility.
              </p>
            </CardContent>
          </Card>

          {/* Palette Presets Card */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-accent" strokeWidth={1.6} />
                  Colour Palette Presets
                </CardTitle>
                <CardDescription>
                  Only the brand accent and derived calendar campaign hues change — surfaces and shadows stay calm.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {PALETTE_PRESETS.map((preset) => {
                  const selected = palette === preset.id;
                  const sampleTokens = derivePaletteTokens(preset.id, null, theme);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => void handleSelectPreset(preset.id, preset.name)}
                      className={cn(
                        "group relative flex flex-col justify-between gap-3 rounded-card border p-4 text-left transition-all duration-150 cursor-pointer",
                        selected
                          ? "surface-neu-inset border-accent"
                          : "surface-neu-button border-border-subtle hover:border-border-default",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-fg-primary">
                              {preset.name}
                            </span>
                            {preset.id === "teal-slate" && (
                              <span className="rounded-pill bg-subtle px-2 py-0.5 text-[11px] font-medium text-fg-secondary">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-fg-secondary">
                            {preset.description}
                          </p>
                        </div>

                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                            selected
                              ? "border-transparent bg-accent text-accent-foreground"
                              : "border-border-default bg-surface text-transparent",
                          )}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                        </span>
                      </div>

                      {/* Swatch Strip (Accent + Surface + Sample Button) */}
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          <span
                            title={`Light accent ${preset.lightAccent}`}
                            style={{ backgroundColor: preset.lightAccent }}
                            className="h-6 w-6 rounded-full border border-border-default"
                          />
                          <span
                            title={`Dark accent ${preset.darkAccent}`}
                            style={{ backgroundColor: preset.darkAccent }}
                            className="h-6 w-6 rounded-full border border-border-default"
                          />
                          <span
                            title="Card surface"
                            className="h-6 w-6 rounded-full border border-border-default bg-surface"
                          />
                        </div>

                        <span
                          style={{
                            backgroundColor: sampleTokens.accent,
                            color: sampleTokens.accentForeground,
                          }}
                          className="inline-flex h-7 items-center rounded-[8px] px-3 text-xs font-medium"
                        >
                          Button
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Custom Accent Picker Card */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Custom Accent Colour</CardTitle>
                <CardDescription>
                  Pick any brand colour. We check white-text WCAG AA contrast (4.5:1) and automatically derive hover, soft tint, and dark-mode shades.
                </CardDescription>
              </div>
              {palette === "custom" && customAccent && (
                <Badge variant="accent" className="gap-1">
                  <Check className="h-3 w-3" strokeWidth={2} />
                  Active ({customAccent})
                </Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <label className="surface-neu-inset flex h-[38px] w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-control border border-border-subtle p-1">
                  <input
                    type="color"
                    aria-label="Choose custom accent colour"
                    value={normalizedDraft ?? DEFAULT_LIGHT_ACCENT}
                    onChange={(e) => setHexDraft(e.target.value.toUpperCase())}
                    className="h-full w-full cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>

                <div className="flex-1">
                  <Input
                    aria-label="Custom accent hex code"
                    value={hexDraft}
                    onChange={(e) => setHexDraft(e.target.value.toUpperCase())}
                    placeholder={DEFAULT_LIGHT_ACCENT}
                    maxLength={7}
                    error={
                      hexDraft.trim().length > 0 && !normalizedDraft
                        ? "Enter a valid 6-digit hex colour (e.g. 2F6F8F)."
                        : undefined
                    }
                  />
                </div>

                <Button
                  type="button"
                  size="md"
                  disabled={!normalizedDraft || !contrastCheck?.passesAA || savingAppearance}
                  loading={savingAppearance}
                  onClick={() => normalizedDraft && void handleApplyCustom(normalizedDraft)}
                >
                  Apply custom accent
                </Button>
              </div>

              {/* WCAG AA Contrast Status + Nearest Passing Shade Suggestion */}
              {normalizedDraft && contrastCheck && (
                <div
                  className={cn(
                    "rounded-control border p-4 text-xs",
                    contrastCheck.passesAA
                      ? "border-success-border bg-success-soft"
                      : "border-warning-border bg-warning-soft",
                  )}
                >
                  {contrastCheck.passesAA ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-medium text-success">
                        <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <span>
                          WCAG AA Passed — white text contrast is{" "}
                          <strong className="tabular-nums">{contrastCheck.ratio}:1</strong> (≥ 4.5:1)
                        </span>
                      </div>
                      {derivedDarkCustom && (
                        <span className="inline-flex items-center gap-1.5 text-fg-secondary">
                          Auto dark-mode shade:
                          <span
                            style={{ backgroundColor: derivedDarkCustom }}
                            className="inline-block h-3.5 w-3.5 rounded-full border border-border-default"
                          />
                          <span className="font-medium text-fg-primary">{derivedDarkCustom}</span>
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-start gap-2 text-warning">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <div>
                          <p className="font-semibold">
                            Contrast too low for readable buttons ({contrastCheck.ratio}:1 — WCAG AA requires 4.5:1)
                          </p>
                          <p className="mt-0.5 text-fg-secondary">
                            White text on {normalizedDraft} is difficult to read. Use the nearest passing shade in the same hue family instead.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-subtle bg-surface p-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            style={{ backgroundColor: contrastCheck.suggestedHex }}
                            className="h-7 w-7 rounded-control border border-border-default"
                          />
                          <div>
                            <div className="text-xs font-semibold text-fg-primary">
                              Suggested passing shade: {contrastCheck.suggestedHex}
                            </div>
                            <div className="text-[11px] text-fg-secondary tabular-nums">
                              White text contrast: {contrastCheck.suggestedRatio}:1 (WCAG AA)
                            </div>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleApplyCustom(contrastCheck.suggestedHex)}
                        >
                          Use {contrastCheck.suggestedHex}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Floating Dock Preferences Card */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Floating Dock</CardTitle>
                <CardDescription>
                  Customize the macOS-style bottom glass dock magnification, auto-hide behaviour, and icon size.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Magnification On/Off */}
                <div className="surface-neu-inset flex items-center justify-between gap-3 rounded-control border border-border-subtle p-3.5">
                  <div>
                    <div className="text-sm font-medium text-fg-primary">Magnification</div>
                    <p className="text-xs text-fg-secondary">Scale icons on hover</p>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Dock magnification"
                    className="inline-flex rounded-control border border-border-subtle bg-surface p-0.5"
                  >
                    {(
                      [
                        { label: "On", value: true },
                        { label: "Off", value: false },
                      ] as const
                    ).map((opt) => {
                      const active = dockMagnification === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            void updateAppearance({ dockMagnification: opt.value }, { persist: true })
                          }
                          className={cn(
                            "rounded-[7px] px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                            active
                              ? "bg-accent text-accent-foreground"
                              : "text-fg-secondary hover:text-fg-primary",
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Auto-hide On/Off */}
                <div className="surface-neu-inset flex items-center justify-between gap-3 rounded-control border border-border-subtle p-3.5">
                  <div>
                    <div className="text-sm font-medium text-fg-primary">Auto-hide dock</div>
                    <p className="text-xs text-fg-secondary">Show near bottom edge</p>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Auto-hide dock"
                    className="inline-flex rounded-control border border-border-subtle bg-surface p-0.5"
                  >
                    {(
                      [
                        { label: "On", value: true },
                        { label: "Off", value: false },
                      ] as const
                    ).map((opt) => {
                      const active = dockAutoHide === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            void updateAppearance({ dockAutoHide: opt.value }, { persist: true })
                          }
                          className={cn(
                            "rounded-[7px] px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                            active
                              ? "bg-accent text-accent-foreground"
                              : "text-fg-secondary hover:text-fg-primary",
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Dock Size: Small / Medium / Large */}
              <div>
                <div className="mb-2 text-xs font-medium text-fg-secondary">Dock size</div>
                <div
                  role="radiogroup"
                  aria-label="Dock size"
                  className="surface-neu-inset grid grid-cols-3 gap-1.5 rounded-control border border-border-subtle p-1.5"
                >
                  {(
                    [
                      { value: "small", label: "Small" },
                      { value: "medium", label: "Medium" },
                      { value: "large", label: "Large" },
                    ] as Array<{ value: DockSize; label: string }>
                  ).map((opt) => {
                    const active = dockSize === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() =>
                          void updateAppearance({ dockSize: opt.value }, { persist: true })
                        }
                        className={cn(
                          "flex h-9 items-center justify-center rounded-[8px] text-sm font-medium transition-all duration-150 cursor-pointer",
                          active
                            ? "surface-neu-button bg-elevated text-accent"
                            : "text-fg-secondary hover:text-fg-primary",
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Live Preview Panel */}
        <div className="lg:col-span-5">
          <Card className="sticky top-20">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-accent" strokeWidth={1.6} />
                  Live Preview
                </CardTitle>
                <CardDescription>
                  Instant preview of your selected accent across core DemandFlow Connect elements.
                </CardDescription>
              </div>
              <Badge variant="neutral" className="capitalize">
                {theme} mode
              </Badge>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* 1. Preview KPI Card */}
              <div className="surface-card rounded-card border border-border-subtle p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-fg-secondary">
                    Show Rate (30d)
                  </span>
                  <span
                    style={{
                      backgroundColor: previewTokens.accentSoft,
                      color: previewTokens.accent,
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-control"
                  >
                    <Activity className="h-4 w-4" strokeWidth={1.6} />
                  </span>
                </div>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <div className="text-[30px] leading-none font-semibold tracking-[-0.025em] text-fg-primary tabular-nums">
                    86.4%
                  </div>
                  <svg
                    width="88"
                    height="26"
                    viewBox="0 0 104 32"
                    fill="none"
                    aria-hidden="true"
                    style={{ color: previewTokens.accent }}
                    className="opacity-60"
                  >
                    <path
                      d="M 0 24 L 20 20 L 40 22 L 60 12 L 80 14 L 104 6"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <StatusPill status="confirmed" label="+4.2% vs last mo" />
                  <span className="text-xs text-fg-secondary">Live DB</span>
                </div>
              </div>

              {/* 2. Preview Primary & Secondary Buttons */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  style={{
                    backgroundColor: previewTokens.accent,
                    color: previewTokens.accentForeground,
                    boxShadow: previewTokens.ctaShadow,
                  }}
                  className="inline-flex h-[38px] items-center justify-center rounded-control px-4 text-sm font-medium transition-opacity hover:opacity-90"
                >
                  Primary CTA
                </button>
                <Button type="button" variant="secondary" size="md">
                  Secondary Action
                </Button>
              </div>

              {/* 3. Preview Inset Input */}
              <Input
                readOnly
                value="1010 · VantaScale Enterprise"
                aria-label="Preview search input"
                leadingIcon={<Search className="h-4 w-4" strokeWidth={1.5} />}
              />

              {/* 4. Preview Table Row */}
              <div className="overflow-hidden rounded-control border border-border-subtle bg-surface">
                <div className="grid grid-cols-[64px_1fr_auto] items-center gap-3 border-b border-border-subtle px-4 py-2 text-[11px] font-medium tracking-[0.06em] text-fg-secondary uppercase">
                  <span>Code</span>
                  <span>Client</span>
                  <span>Status</span>
                </div>
                <div
                  style={{ backgroundColor: previewTokens.accentSoft }}
                  className="grid h-[60px] grid-cols-[64px_1fr_auto] items-center gap-3 px-4 text-sm"
                >
                  <Badge variant="code">1010</Badge>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-fg-primary">VantaScale</div>
                    <div className="truncate text-xs text-fg-secondary">Cloud SaaS</div>
                  </div>
                  <StatusPill status="confirmed" label="Active" />
                </div>
              </div>

              {/* 5. Preview Mini Bar Chart + Derived Calendar Swatches */}
              <div className="rounded-control border border-border-subtle bg-surface p-4">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-fg-primary">Weekly volume</span>
                  <span className="text-fg-secondary">Calendar palette</span>
                </div>
                <div className="flex h-20 items-end justify-between gap-2.5 border-b border-border-subtle pb-2">
                  {PREVIEW_CHART_BARS.map((bar) => (
                    <div
                      key={bar.day}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                    >
                      {bar.count > 0 ? (
                        <div
                          style={{
                            height: `${Math.round((bar.count / 9) * 100)}%`,
                            backgroundColor: previewTokens.accent,
                          }}
                          className="w-full max-w-[28px] rounded-[6px]"
                        />
                      ) : (
                        <div className="h-[2px] w-full max-w-[28px] rounded-full bg-fg-muted/40" />
                      )}
                      <span className="text-[11px] text-fg-secondary">{bar.day}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-fg-secondary">
                    Derived calendar campaign set:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {previewTokens.campaigns.slice(0, 5).map((c, idx) => (
                      <span
                        key={idx}
                        style={{ backgroundColor: c.solid }}
                        className="h-3.5 w-3.5 rounded-full border border-border-default"
                        title={`Campaign tone ${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
