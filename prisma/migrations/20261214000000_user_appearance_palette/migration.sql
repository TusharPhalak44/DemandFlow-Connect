-- Idempotent migration: add per-user appearance theme mode, palette preset, and optional custom accent hex
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "appearance_mode" TEXT NOT NULL DEFAULT 'light';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "appearance_palette" TEXT NOT NULL DEFAULT 'teal-slate';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "appearance_accent" TEXT;
