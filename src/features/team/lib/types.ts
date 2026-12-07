import type { AppRole } from "@/features/auth/lib/roles";
import type { CampaignColorId } from "@/lib/tokens";

export interface TeamUserRecord {
  id: string;
  orgId: string;
  email: string;
  name: string;
  title: string;
  role: AppRole;
  status: "ACTIVE" | "INVITED" | "DISABLED";
  timezone: string;
  avatarColor: CampaignColorId;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  orgId: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}
