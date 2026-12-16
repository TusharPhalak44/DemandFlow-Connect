-- Idempotent migration: add per-user floating dock preferences
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "dock_magnification" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "dock_auto_hide" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "dock_size" TEXT NOT NULL DEFAULT 'medium';
