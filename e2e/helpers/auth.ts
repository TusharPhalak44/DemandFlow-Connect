import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";
import type { BrowserContext, Page } from "@playwright/test";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

let sharedPrisma: PrismaClient | null = null;
export function getQaPrisma(): PrismaClient {
  if (!sharedPrisma) {
    sharedPrisma = new PrismaClient();
  }
  return sharedPrisma;
}

export async function closeQaPrisma(): Promise<void> {
  if (sharedPrisma) {
    await sharedPrisma.$disconnect();
    sharedPrisma = null;
  }
}

export type QaRoleEmail =
  | "qa-admin@example.test"
  | "qa-manager@example.test"
  | "qa-rep@example.test"
  | "qa-agent@example.test"
  | "qa-client-viewer@example.test";

export async function signInQaUser(
  context: BrowserContext,
  email: QaRoleEmail,
  baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
): Promise<void> {
  const prisma = getQaPrisma();
  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
  });

  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET must be configured in .env.local to mint QA session cookies.");
  }

  const parsedUrl = new URL(baseURL);
  const isHttps = parsedUrl.protocol === "https:";
  const cookieName = isHttps ? "__Secure-authjs.session-token" : "authjs.session-token";

  const token = await encode({
    secret,
    salt: cookieName,
    maxAge: 60 * 60 * 4,
    token: {
      sub: user.id,
      userId: user.id,
      orgId: user.orgId,
      role: user.role,
      email: user.email,
      name: user.name,
      timezone: user.timezone,
      avatarColor: user.avatarColor,
    },
  });

  await context.addCookies([
    {
      name: cookieName,
      value: token,
      domain: parsedUrl.hostname,
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
      secure: isHttps,
    },
  ]);
}

export async function gotoAuthed(
  page: Page,
  context: BrowserContext,
  email: QaRoleEmail,
  targetPath: string,
): Promise<void> {
  await signInQaUser(context, email);
  await page.goto(targetPath, { waitUntil: "networkidle" });
}

export async function getQaSeedIds() {
  const prisma = getQaPrisma();
  const org = await prisma.organization.findUniqueOrThrow({
    where: { slug: "taraj-global" },
  });
  const client = await prisma.client.findUniqueOrThrow({
    where: { orgId_code: { orgId: org.id, code: "9999" } },
  });
  const campaign = await prisma.campaign.findUniqueOrThrow({
    where: { orgId_code: { orgId: org.id, code: "9999-01" } },
  });
  const [roomBooking, momBooking, portalBooking] = await Promise.all([
    prisma.booking.findUniqueOrThrow({ where: { manageToken: "qa_manage_token_room_01" } }),
    prisma.booking.findUniqueOrThrow({ where: { manageToken: "qa_manage_token_mom_01" } }),
    prisma.booking.findUniqueOrThrow({ where: { manageToken: "qa_manage_token_portal_01" } }),
  ]);

  return {
    orgId: org.id,
    clientId: client.id,
    campaignId: campaign.id,
    campaignSlug: campaign.bookingSlug,
    roomBookingId: roomBooking.id,
    momBookingId: momBooking.id,
    portalBookingId: portalBooking.id,
  };
}

export function envKeyMissing(keys: string | string[]): boolean {
  const list = Array.isArray(keys) ? keys : [keys];
  return list.some((k) => !process.env[k] || !process.env[k]!.trim());
}
