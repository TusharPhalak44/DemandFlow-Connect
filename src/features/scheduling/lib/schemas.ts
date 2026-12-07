import { z } from "zod";

export const createSlotHoldSchema = z.object({
  startUtc: z.string().datetime(),
  endUtc: z.string().datetime(),
  hostUserId: z.string().uuid(),
});

export const confirmBookingSchema = z.object({
  startUtc: z.string().datetime(),
  endUtc: z.string().datetime(),
  hostUserId: z.string().uuid().optional(),
  holdId: z.string().uuid().optional(),
  prospectName: z.string().trim().min(2, "Prospect name is required").max(120),
  company: z.string().trim().min(1, "Company is required").max(120),
  prospectEmail: z.string().trim().toLowerCase().email("Enter a valid prospect email"),
  phone: z.string().trim().max(40).optional().default(""),
  notes: z.string().trim().max(4000).optional().default(""),
  intakeAnswers: z.record(z.string(), z.unknown()).optional().default({}),
  prospectTimezone: z.string().trim().min(1).max(80).optional().default("Asia/Kolkata"),
  allowDuplicate: z.boolean().optional().default(false),
});

export type CreateSlotHoldInput = z.input<typeof createSlotHoldSchema>;
export type ConfirmBookingInput = z.input<typeof confirmBookingSchema>;
