"use client";

import * as React from "react";
import {
  APPEARANCE_STORAGE_KEY,
  DEFAULT_APPEARANCE,
  LEGACY_THEME_STORAGE_KEY,
  applyPaletteCssVars,
  derivePaletteTokens,
  isValidDockSize,
  isValidPaletteId,
  isValidThemePreference,
  normalizeHex,
  type AppearancePaletteId,
  type AppearancePreferences,
  type DockSize,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/appearance-palette";

export type ThemeMode = ResolvedTheme;

interface ThemeContextValue {
  /** Resolved light/dark mode currently rendered on <html> */
  theme: ResolvedTheme;
  /** User preference: light | dark | system */
  mode: ThemePreference;
  /** Selected palette preset or "custom" */
  palette: AppearancePaletteId;
  /** Custom hex accent (light mode base) when palette === "custom" */
  customAccent: string | null;
  /** Floating dock preferences */
  dockMagnification: boolean;
  dockAutoHide: boolean;
  dockSize: DockSize;
  /** True while persisting appearance to the database */
  savingAppearance: boolean;
  /** Convenience setter for light/dark (preserves existing toggle API) */
  setTheme: (theme: ResolvedTheme) => void;
  /** Convenience toggle between light and dark */
  toggleTheme: () => void;
  /** Set full or partial appearance preferences and optionally persist to API */
  updateAppearance: (
    next: Partial<AppearancePreferences>,
    options?: { persist?: boolean },
  ) => Promise<{ ok: boolean; error?: string }>;
  /** Reset mode + palette back to defaults */
  resetAppearance: () => Promise<{ ok: boolean; error?: string }>;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function resolveMode(mode: ThemePreference): ResolvedTheme {
  if (mode === "light" || mode === "dark") return mode;
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

function cacheAppearance(prefs: AppearancePreferences) {
  try {
    const derived =
      prefs.palette === "custom" && prefs.customAccent
        ? {
            light: derivePaletteTokens("custom", prefs.customAccent, "light"),
            dark: derivePaletteTokens("custom", prefs.customAccent, "dark"),
          }
        : undefined;
    window.localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({ ...prefs, ...(derived ? { derived } : {}) }),
    );
    window.localStorage.setItem(
      LEGACY_THEME_STORAGE_KEY,
      resolveMode(prefs.mode),
    );
  } catch {
    // ignore storage quota / privacy errors
  }
}

function applyToDocument(prefs: AppearancePreferences): ResolvedTheme {
  const resolved = resolveMode(prefs.mode);
  const root = document.documentElement;
  root.classList.remove("dark", "light");
  root.classList.add(resolved);
  root.dataset.theme = resolved;
  root.dataset.palette = prefs.palette;
  applyPaletteCssVars(root, prefs.palette, prefs.customAccent, resolved);
  return resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = React.useState<AppearancePreferences>(DEFAULT_APPEARANCE);
  const [resolvedTheme, setResolvedTheme] = React.useState<ResolvedTheme>("light");
  const [savingAppearance, setSavingAppearance] = React.useState(false);

  // 1. Hydrate from localStorage + URL overrides immediately on mount
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTheme = params.get("theme");
    const urlPalette = params.get("palette");

    let initial: AppearancePreferences = { ...DEFAULT_APPEARANCE };
    try {
      const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppearancePreferences>;
        if (isValidThemePreference(parsed.mode)) initial.mode = parsed.mode;
        if (isValidPaletteId(parsed.palette)) initial.palette = parsed.palette;
        if (typeof parsed.customAccent === "string") {
          initial.customAccent = normalizeHex(parsed.customAccent);
        }
        if (typeof parsed.dockMagnification === "boolean") {
          initial.dockMagnification = parsed.dockMagnification;
        }
        if (typeof parsed.dockAutoHide === "boolean") {
          initial.dockAutoHide = parsed.dockAutoHide;
        }
        if (isValidDockSize(parsed.dockSize)) {
          initial.dockSize = parsed.dockSize;
        }
      } else {
        const legacy = window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
        if (legacy === "dark" || legacy === "light") {
          initial.mode = legacy;
        }
      }
    } catch {
      // ignore malformed localStorage
    }

    if (urlTheme === "light" || urlTheme === "dark") {
      initial = { ...initial, mode: urlTheme };
    }
    if (urlPalette && isValidPaletteId(urlPalette) && urlPalette !== "custom") {
      initial = { ...initial, palette: urlPalette, customAccent: null };
    }

    setPrefs(initial);
    setResolvedTheme(applyToDocument(initial));

    // If URL overrides are not forcing a preview, sync with persisted DB preference
    if (!urlTheme && !urlPalette) {
      let cancelled = false;
      fetch("/api/settings/appearance")
        .then((res) => (res.ok ? res.json() : null))
        .then((remote: Partial<AppearancePreferences> | null) => {
          if (cancelled || !remote) return;
          const synced: AppearancePreferences = {
            mode: isValidThemePreference(remote.mode) ? remote.mode : initial.mode,
            palette: isValidPaletteId(remote.palette) ? remote.palette : initial.palette,
            customAccent:
              typeof remote.customAccent === "string"
                ? normalizeHex(remote.customAccent)
                : null,
            dockMagnification:
              typeof remote.dockMagnification === "boolean"
                ? remote.dockMagnification
                : initial.dockMagnification,
            dockAutoHide:
              typeof remote.dockAutoHide === "boolean"
                ? remote.dockAutoHide
                : initial.dockAutoHide,
            dockSize: isValidDockSize(remote.dockSize) ? remote.dockSize : initial.dockSize,
          };
          setPrefs(synced);
          setResolvedTheme(applyToDocument(synced));
          cacheAppearance(synced);
        })
        .catch(() => null);
      return () => {
        cancelled = true;
      };
    }
  }, []);

  // 2. React to OS theme changes when mode === "system"
  React.useEffect(() => {
    if (prefs.mode !== "system" || typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      setResolvedTheme(applyToDocument(prefs));
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [prefs]);

  const persistToApi = React.useCallback(async (next: AppearancePreferences) => {
    setSavingAppearance(true);
    try {
      const res = await fetch("/api/settings/appearance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) {
        if (res.status === 401) {
          // Public/unauthenticated visitor — localStorage persistence still succeeded
          return { ok: true };
        }
        const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
        return { ok: false, error: errBody?.error ?? "Could not save appearance settings." };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while saving appearance." };
    } finally {
      setSavingAppearance(false);
    }
  }, []);

  const updateAppearance = React.useCallback(
    async (
      partial: Partial<AppearancePreferences>,
      options: { persist?: boolean } = { persist: true },
    ) => {
      let merged: AppearancePreferences = DEFAULT_APPEARANCE;
      setPrefs((prev) => {
        merged = {
          mode: partial.mode ?? prev.mode,
          palette: partial.palette ?? prev.palette,
          customAccent:
            partial.customAccent !== undefined ? partial.customAccent : prev.customAccent,
          dockMagnification: partial.dockMagnification ?? prev.dockMagnification,
          dockAutoHide: partial.dockAutoHide ?? prev.dockAutoHide,
          dockSize: partial.dockSize ?? prev.dockSize,
        };
        setResolvedTheme(applyToDocument(merged));
        cacheAppearance(merged);
        return merged;
      });

      if (options.persist !== false) {
        return persistToApi(merged);
      }
      return { ok: true };
    },
    [persistToApi],
  );

  const setTheme = React.useCallback(
    (next: ResolvedTheme) => {
      void updateAppearance({ mode: next }, { persist: true });
    },
    [updateAppearance],
  );

  const toggleTheme = React.useCallback(() => {
    const next: ResolvedTheme = resolvedTheme === "dark" ? "light" : "dark";
    void updateAppearance({ mode: next }, { persist: true });
  }, [resolvedTheme, updateAppearance]);

  const resetAppearance = React.useCallback(async () => {
    return updateAppearance(DEFAULT_APPEARANCE, { persist: true });
  }, [updateAppearance]);

  const value = React.useMemo<ThemeContextValue>(
    () => ({
      theme: resolvedTheme,
      mode: prefs.mode,
      palette: prefs.palette,
      customAccent: prefs.customAccent,
      dockMagnification: prefs.dockMagnification,
      dockAutoHide: prefs.dockAutoHide,
      dockSize: prefs.dockSize,
      savingAppearance,
      setTheme,
      toggleTheme,
      updateAppearance,
      resetAppearance,
    }),
    [
      resolvedTheme,
      prefs.mode,
      prefs.palette,
      prefs.customAccent,
      prefs.dockMagnification,
      prefs.dockAutoHide,
      prefs.dockSize,
      savingAppearance,
      setTheme,
      toggleTheme,
      updateAppearance,
      resetAppearance,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
