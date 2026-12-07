import { z } from "zod";
import { APP_ROLES } from "@/features/auth/lib/roles";

export const inviteUserSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid work email address"),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  role: z.enum(APP_ROLES),
});

export const updateUserRoleSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
  role: z.enum(APP_ROLES),
});

export const removeUserSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
});

export type InviteUserInput = z.infer<typeof inviteUserSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type RemoveUserInput = z.infer<typeof removeUserSchema>;
