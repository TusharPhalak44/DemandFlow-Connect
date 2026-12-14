import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import {
  DEFAULT_APPEARANCE,
  checkWhiteOnAccentContrast,
  isValidDockSize,
  isValidPaletteId,
  isValidThemePreference,
  normalizeHex,
} from "@/lib/appearance-palette";

const patchAppearanceSchema = z.object({
  mode: z.enum(["light", "dark", "system"]).optional(),
  palette: z
    .enum(["teal-slate", "indigo", "sage", "ocean-blue", "graphite", "clay", "custom"])
    .optional(),
  customAccent: z.string().nullable().optional(),
  dockMagnification: z.boolean().optional(),
  dockAutoHide: z.boolean().optional(),
  dockSize: z.enum(["small", "medium", "large"]).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await getPrisma().user.findUnique({
    where: { id: session.user.id },
    select: {
      appearanceMode: true,
      appearancePalette: true,
      appearanceAccent: true,
      dockMagnification: true,
      dockAutoHide: true,
      dockSize: true,
    },
  });

  if (!user) {
    return NextResponse.json(DEFAULT_APPEARANCE);
  }

  return NextResponse.json({
    mode: isValidThemePreference(user.appearanceMode)
      ? user.appearanceMode
      : DEFAULT_APPEARANCE.mode,
    palette: isValidPaletteId(user.appearancePalette)
      ? user.appearancePalette
      : DEFAULT_APPEARANCE.palette,
    customAccent: user.appearanceAccent ? normalizeHex(user.appearanceAccent) : null,
    dockMagnification: user.dockMagnification,
    dockAutoHide: user.dockAutoHide,
    dockSize: isValidDockSize(user.dockSize) ? user.dockSize : DEFAULT_APPEARANCE.dockSize,
  });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = patchAppearanceSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid appearance payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { mode, palette, customAccent, dockMagnification, dockAutoHide, dockSize } = parsed.data;
  let normalizedAccent: string | null | undefined = undefined;

  if (palette === "custom" || (customAccent !== undefined && customAccent !== null)) {
    if (!customAccent) {
      return NextResponse.json(
        { error: "A valid hex accent colour is required for custom palettes." },
        { status: 400 },
      );
    }
    const clean = normalizeHex(customAccent);
    if (!clean) {
      return NextResponse.json(
        { error: "Invalid hex colour format. Expected #RRGGBB." },
        { status: 400 },
      );
    }
    const contrast = checkWhiteOnAccentContrast(clean);
    if (!contrast.passesAA) {
      return NextResponse.json(
        {
          error: `White text contrast (${contrast.ratio}:1) is below WCAG AA (4.5:1). Suggested passing shade: ${contrast.suggestedHex}`,
          suggestedHex: contrast.suggestedHex,
          contrastRatio: contrast.ratio,
        },
        { status: 422 },
      );
    }
    normalizedAccent = clean;
  } else if (palette) {
    normalizedAccent = null;
  }

  const updated = await getPrisma().user.update({
    where: { id: session.user.id },
    data: {
      ...(mode ? { appearanceMode: mode } : {}),
      ...(palette ? { appearancePalette: palette } : {}),
      ...(normalizedAccent !== undefined ? { appearanceAccent: normalizedAccent } : {}),
      ...(dockMagnification !== undefined ? { dockMagnification } : {}),
      ...(dockAutoHide !== undefined ? { dockAutoHide } : {}),
      ...(dockSize ? { dockSize } : {}),
    },
    select: {
      appearanceMode: true,
      appearancePalette: true,
      appearanceAccent: true,
      dockMagnification: true,
      dockAutoHide: true,
      dockSize: true,
    },
  });

  return NextResponse.json({
    mode: updated.appearanceMode,
    palette: updated.appearancePalette,
    customAccent: updated.appearanceAccent,
    dockMagnification: updated.dockMagnification,
    dockAutoHide: updated.dockAutoHide,
    dockSize: updated.dockSize,
  });
}
