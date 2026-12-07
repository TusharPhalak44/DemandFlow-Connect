import { z } from "zod";
import { clientCodeSchema } from "./codes";

export const CLIENT_STATUSES = ["ACTIVE", "ONBOARDING", "PAUSED", "ARCHIVED"] as const;
export type ClientStatusValue = (typeof CLIENT_STATUSES)[number];

export const createClientSchema = z.object({
  code: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .pipe(clientCodeSchema.optional()),
  name: z.string().trim().min(2, "Client name must be at least 2 characters").max(120),
  industry: z.string().trim().max(80).optional().default(""),
  status: z.enum(["ACTIVE", "ONBOARDING", "PAUSED"]).default("ACTIVE"),
  notes: z.string().trim().max(4000).optional().default(""),
  managerId: z.string().uuid().nullable().optional(),
  leadOwnerId: z.string().uuid().nullable().optional(),
});

export const updateClientSchema = z.object({
  clientId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  industry: z.string().trim().max(80).optional().default(""),
  status: z.enum(["ACTIVE", "ONBOARDING", "PAUSED"]),
  notes: z.string().trim().max(4000).optional().default(""),
  managerId: z.string().uuid().nullable().optional(),
  leadOwnerId: z.string().uuid().nullable().optional(),
});

export const createContactSchema = z.object({
  clientId: z.string().uuid(),
  name: z.string().trim().min(2, "Contact name is required").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z.string().trim().max(40).optional().default(""),
  company: z.string().trim().max(120).optional().default(""),
  title: z.string().trim().max(100).optional().default(""),
});

export type CreateClientInput = z.input<typeof createClientSchema>;
export type UpdateClientInput = z.input<typeof updateClientSchema>;
export type CreateContactInput = z.input<typeof createContactSchema>;
