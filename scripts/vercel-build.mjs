import { execSync } from "node:child_process";

function run(cmd, env = process.env) {
  console.log(`[vercel-build] $ ${cmd}`);
  execSync(cmd, { stdio: "inherit", env });
}

const isVercel = process.env.VERCEL === "1";

if (isVercel) {
  const migrationUrl =
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.DATABASE_URL;

  run("npx prisma generate");

  if (migrationUrl) {
    const dbEnv = { ...process.env, DATABASE_URL: migrationUrl };
    run("npx prisma migrate deploy", dbEnv);
    run("npx tsx prisma/seed-prod.ts", dbEnv);
  } else {
    console.warn(
      "[vercel-build] Skipping prisma migrate deploy (DATABASE_URL not set).",
    );
  }
}

run("npx next build");
