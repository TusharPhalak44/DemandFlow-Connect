import { z } from "zod";

export const CAMPAIGN_TYPES = [
  "APPOINTMENT_GENERATION",
  "DEMO_BOOKING",
  "DISCOVERY",
  "CUSTOM",
] as const;

export const CAMPAIGN_STATUSES = ["DRAFT", "LIVE", "PAUSED", "ENDED"] as const;
export const ASSIGNMENT_MODES = ["ROUND_ROBIN", "LEAST_BOOKED", "AGENT_PICKS"] as const;
export const INTAKE_FIELD_TYPES = [
  "TEXT",
  "EMAIL",
  "PHONE",
  "SELECT",
  "TEXTAREA",
  "CHECKBOX",
] as const;

export const weekdayHoursSchema = z.object({
  enabled: z.boolean(),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});

export const workingHoursSchema = z.object({
  mon: weekdayHoursSchema,
  tue: weekdayHoursSchema,
  wed: weekdayHoursSchema,
  thu: weekdayHoursSchema,
  fri: weekdayHoursSchema,
  sat: weekdayHoursSchema,
  sun: weekdayHoursSchema,
});

export type WorkingHoursMap = z.infer<typeof workingHoursSchema>;

export const createCampaignSchema = z.object({
  clientId: z.string().uuid("Select a valid client"),
  name: z.string().trim().min(2, "Campaign name must be at least 2 characters").max(120),
  type: z.enum(CAMPAIGN_TYPES).default("DEMO_BOOKING"),
  colorId: z.number().int().min(1).max(12).default(1),
  startDate: z.string().min(1),
  endDate: z.string().nullable().optional(),
});

export const updateCampaignBasicsSchema = z.object({
  campaignId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  type: z.enum(CAMPAIGN_TYPES),
  status: z.enum(CAMPAIGN_STATUSES),
  colorId: z.number().int().min(1).max(12),
  startDate: z.string().min(1),
  endDate: z.string().nullable().optional(),
});

export const updateCampaignTeamSchema = z.object({
  campaignId: z.string().uuid(),
  reps: z.array(
    z.object({
      userId: z.string().uuid(),
      weight: z.number().int().min(1).max(10).default(1),
    }),
  ),
  agentIds: z.array(z.string().uuid()),
});

export const updateCampaignRulesSchema = z.object({
  campaignId: z.string().uuid(),
  durationMin: z.number().int().min(10).max(180),
  bufferBefore: z.number().int().min(0).max(60),
  bufferAfter: z.number().int().min(0).max(60),
  minNoticeMin: z.number().int().min(0).max(10080),
  maxDaysAhead: z.number().int().min(1).max(90),
  dailyCapPerRep: z.number().int().min(1).max(30),
  timezone: z.string().min(2).max(80),
  assignmentMode: z.enum(ASSIGNMENT_MODES),
  workingHours: workingHoursSchema,
  blackoutDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).default([]),
});

export const intakeFieldInputSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Field label is required").max(100),
  type: z.enum(INTAKE_FIELD_TYPES),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1)).optional().default([]),
  order: z.number().int().min(0),
});

export const saveIntakeFieldsSchema = z.object({
  campaignId: z.string().uuid(),
  fields: z.array(intakeFieldInputSchema).min(1, "At least one intake field is required"),
});

export const updateLinkExpirySchema = z.object({
  campaignId: z.string().uuid(),
  linkExpiresAt: z.string().nullable(),
});

export type CreateCampaignInput = z.input<typeof createCampaignSchema>;
export type UpdateCampaignBasicsInput = z.input<typeof updateCampaignBasicsSchema>;
export type UpdateCampaignTeamInput = z.input<typeof updateCampaignTeamSchema>;
export type UpdateCampaignRulesInput = z.input<typeof updateCampaignRulesSchema>;
export type SaveIntakeFieldsInput = z.input<typeof saveIntakeFieldsSchema>;
export type UpdateLinkExpiryInput = z.input<typeof updateLinkExpirySchema>;
