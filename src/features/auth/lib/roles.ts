export const APP_ROLES = [
  "ADMIN",
  "CAMPAIGN_MANAGER",
  "REP",
  "AGENT",
  "CLIENT_VIEWER",
] as const;

export type AppRole = (typeof APP_ROLES)[number];

export interface RoleMetadata {
  value: AppRole;
  label: string;
  shortLabel: string;
  description: string;
}

export const ROLE_META: Record<AppRole, RoleMetadata> = {
  ADMIN: {
    value: "ADMIN",
    label: "Owner / Admin",
    shortLabel: "Admin",
    description: "Full access: clients, campaigns, users, integrations, reports & recordings.",
  },
  CAMPAIGN_MANAGER: {
    value: "CAMPAIGN_MANAGER",
    label: "Campaign Manager",
    shortLabel: "Manager",
    description: "Create & edit campaigns for assigned clients, assign reps/agents, view reports.",
  },
  REP: {
    value: "REP",
    label: "Sales Rep (Host)",
    shortLabel: "Host / Rep",
    description: "Connect calendar, host meetings, admit lobby guests, record & approve MoMs.",
  },
  AGENT: {
    value: "AGENT",
    label: "Agent (SDR)",
    shortLabel: "Agent",
    description: "Open assigned campaign URLs, book/reschedule/cancel own bookings. No Settings.",
  },
  CLIENT_VIEWER: {
    value: "CLIENT_VIEWER",
    label: "Client Viewer",
    shortLabel: "Viewer",
    description: "Read-only view of scoped campaign bookings and reports.",
  },
};

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}
