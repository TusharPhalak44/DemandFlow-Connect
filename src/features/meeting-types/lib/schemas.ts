import { z } from "zod";

export const intakeQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1, "Question label is required").max(160),
  type: z.enum(["TEXT", "EMAIL", "PHONE", "TEXTAREA", "SELECT"]).default("TEXT"),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1)).optional(),
});

export type IntakeQuestionItem = z.infer<typeof intakeQuestionSchema>;

export const meetingTypeInputSchema = z.object({
  name: z.string().trim().min(2, "Meeting type name is required").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must use lowercase letters, numbers, and hyphens")
    .min(2)
    .max(80),
  description: z.string().trim().max(500).optional().default(""),
  durationMin: z.coerce.number().int().min(10).max(240).default(30),
  locationType: z.enum(["GOOGLE_MEET", "PHONE", "IN_PERSON"]).default("GOOGLE_MEET"),
  locationDetails: z.string().trim().max(240).optional().default(""),
  bufferBefore: z.coerce.number().int().min(0).max(120).default(10),
  bufferAfter: z.coerce.number().int().min(0).max(120).default(10),
  minNoticeMin: z.coerce.number().int().min(0).max(10080).default(120),
  maxDaysAhead: z.coerce.number().int().min(1).max(90).default(21),
  dailyCap: z.coerce.number().int().min(1).max(30).default(6),
  colorId: z.coerce.number().int().min(1).max(12).default(1),
  active: z.boolean().default(true),
  intakeQuestions: z.array(intakeQuestionSchema).max(12).default([]),
});

export type MeetingTypeInput = z.input<typeof meetingTypeInputSchema>;

export const publicProfileUpdateSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Username must use lowercase letters, numbers, and hyphens")
    .min(3, "Username must be at least 3 characters")
    .max(40),
  publicBio: z.string().trim().max(400).optional().default(""),
  publicNoIndex: z.boolean().default(false),
});

export type PublicProfileUpdateInput = z.input<typeof publicProfileUpdateSchema>;

export function slugifyMeetingName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
