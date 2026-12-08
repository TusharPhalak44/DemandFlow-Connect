import fs from "node:fs";
import path from "node:path";
import { PrismaClient, Role, UserStatus } from "@prisma/client";

if (!process.env.DATABASE_URL) {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocalPath);
  }
}

const prisma = new PrismaClient();

/**
 * Production-only idempotent seed:
 * Creates ONLY the TaRaj Global organization and the workspace founder ADMIN user.
 * Contains ZERO demo clients, campaigns, contacts, bookings, or deals.
 */
async function main() {
  const adminEmail = (
    process.env.PROD_ADMIN_EMAIL?.trim() || "falaktushar8@gmail.com"
  ).toLowerCase();
  const adminName = process.env.PROD_ADMIN_NAME?.trim() || "Tushar Phalak";

  const org = await prisma.organization.upsert({
    where: { slug: "taraj-global" },
    update: {
      name: "TaRaj Global",
      defaultTimezone: "Asia/Kolkata",
      branding: {
        productName: "DemandFlow Connect",
        tagline: "One Platform. Every Meeting. Every Opportunity.",
        accentToken: "--accent",
      },
    },
    create: {
      name: "TaRaj Global",
      slug: "taraj-global",
      defaultTimezone: "Asia/Kolkata",
      branding: {
        productName: "DemandFlow Connect",
        tagline: "One Platform. Every Meeting. Every Opportunity.",
        accentToken: "--accent",
      },
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      orgId: org.id,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
    },
    create: {
      orgId: org.id,
      email: adminEmail,
      username: "tushar-phalak",
      name: adminName,
      title: "Founder & Workspace Admin",
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
      timezone: "Asia/Kolkata",
      avatarColor: 1,
    },
  });

  console.log(
    `[seed-prod] Ready: Organization="${org.name}" (${org.id}), ADMIN="${admin.email}" (${admin.id}) — zero demo data seeded.`,
  );
}

main()
  .catch((err) => {
    console.error("[seed-prod] Failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
