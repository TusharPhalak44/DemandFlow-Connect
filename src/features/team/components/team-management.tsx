"use client";

import * as React from "react";
import { Bell, Database, Palette, Plug, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Avatar } from "@/components/ui/avatar";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { AppearanceSettingsTab } from "./appearance-settings-tab";
import { APP_ROLES, ROLE_META, type AppRole } from "@/features/auth/lib/roles";
import type { AuditLogEntry, TeamUserRecord } from "@/features/team/lib/types";
import {
  inviteUserAction,
  removeUserAction,
  updateUserRoleAction,
} from "@/features/team/server/actions";
import {
  CalendarIntegrationsCard,
  type CalendarConnectionItem,
} from "@/features/calendar/components/calendar-integrations-card";
import {
  PrivacyUsageCard,
  type OrgPrivacyUsageData,
} from "@/features/ai-mom/components/privacy-usage-card";
import {
  NotificationSettingsCard,
  type NotificationSettingsDTO,
} from "@/features/notifications/components/notification-settings-card";
import { IntegrationsStatusCard } from "@/features/integrations/components/integrations-status-card";
import type { IntegrationStatusItem } from "@/features/integrations/server/status";

export interface TeamManagementProps {
  currentUserId: string;
  initialUsers: TeamUserRecord[];
  initialAuditLogs: AuditLogEntry[];
  calendarConnections: CalendarConnectionItem[];
  googleOAuthConfigured: boolean;
  calendarNotice?: { tone: "success" | "danger"; message: string } | null;
  integrationsStatus: IntegrationStatusItem[];
  privacyUsage: OrgPrivacyUsageData;
  notificationSettings: NotificationSettingsDTO;
  initialTab?: string;
}

type SettingsTabKey = "team" | "integrations" | "privacy" | "appearance" | "audit";

export function TeamManagement({
  currentUserId,
  initialUsers,
  initialAuditLogs,
  calendarConnections,
  googleOAuthConfigured,
  calendarNotice,
  integrationsStatus,
  privacyUsage,
  notificationSettings,
  initialTab,
}: TeamManagementProps) {
  const { toast } = useToast();

  const resolveInitialTab = (): SettingsTabKey => {
    if (
      initialTab === "team" ||
      initialTab === "integrations" ||
      initialTab === "privacy" ||
      initialTab === "appearance" ||
      initialTab === "audit"
    ) {
      return initialTab;
    }
    if (calendarNotice) return "integrations";
    return "team";
  };

  const [activeTab, setActiveTab] = React.useState<SettingsTabKey>(resolveInitialTab);

  const [users, setUsers] = React.useState<TeamUserRecord[]>(initialUsers);
  const [auditLogs, setAuditLogs] = React.useState<AuditLogEntry[]>(initialAuditLogs);
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [confirmRemoveUser, setConfirmRemoveUser] =
    React.useState<TeamUserRecord | null>(null);

  // Invite form state
  const [inviteName, setInviteName] = React.useState("");
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<AppRole>("AGENT");
  const [inviteSubmitting, setInviteSubmitting] = React.useState(false);
  const [inviteError, setInviteError] = React.useState<string | null>(null);
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteSubmitting(true);
    setInviteError(null);

    const res = await inviteUserAction({
      name: inviteName,
      email: inviteEmail,
      role: inviteRole,
    });

    setInviteSubmitting(false);
    if (!res.ok) {
      setInviteError(res.error);
      return;
    }

    setUsers((prev) => [...prev, res.user]);
    setAuditLogs((prev) => [
      {
        id: `local-${Date.now()}`,
        orgId: res.user.orgId,
        actorId: currentUserId,
        action: "user.invited",
        entity: "User",
        entityId: res.user.id,
        details: { email: res.user.email, role: res.user.role },
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setInviteName("");
    setInviteEmail("");
    setInviteRole("AGENT");
    setInviteOpen(false);
    toast({
      tone: "success",
      title: `Invited ${res.user.name}`,
      description: `${res.user.email} added as ${ROLE_META[res.user.role].label}.`,
    });
  };

  const handleRoleChange = async (userId: string, nextRole: AppRole) => {
    setBusyUserId(userId);
    const res = await updateUserRoleAction({ userId, role: nextRole });
    setBusyUserId(null);

    if (!res.ok) {
      toast({ tone: "danger", title: "Role change blocked", description: res.error });
      return;
    }

    setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
    setAuditLogs((prev) => [
      {
        id: `local-${Date.now()}`,
        orgId: res.user.orgId,
        actorId: currentUserId,
        action: "user.role_updated",
        entity: "User",
        entityId: res.user.id,
        details: { email: res.user.email, to: res.user.role },
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    toast({
      tone: "success",
      title: `Updated role for ${res.user.name}`,
      description: `Now assigned as ${ROLE_META[nextRole].label}.`,
    });
  };

  const handleRemove = async (user: TeamUserRecord) => {
    setBusyUserId(user.id);
    const res = await removeUserAction({ userId: user.id });
    setBusyUserId(null);

    if (!res.ok) {
      toast({ tone: "danger", title: "Could not remove user", description: res.error });
      return;
    }

    setUsers((prev) => prev.filter((u) => u.id !== user.id));
    setAuditLogs((prev) => [
      {
        id: `local-${Date.now()}`,
        orgId: user.orgId,
        actorId: currentUserId,
        action: "user.removed",
        entity: "User",
        entityId: user.id,
        details: { email: user.email, role: user.role },
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    toast({
      tone: "warning",
      title: `Removed ${user.name}`,
      description: `${user.email} no longer has access to this workspace.`,
    });
  };

  const columns: DataTableColumn<TeamUserRecord>[] = [
    {
      key: "member",
      header: "Member",
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar
            name={row.name}
            colorId={row.avatarColor}
            size="sm"
            online={row.status === "ACTIVE"}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-medium text-fg-primary">
              <span className="truncate">{row.name}</span>
              {row.id === currentUserId && (
                <Badge variant="accent" className="text-[10px]">
                  You
                </Badge>
              )}
            </div>
            <div className="truncate font-mono text-[11px] text-fg-tertiary">
              {row.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusPill
          status={row.status === "ACTIVE" ? "confirmed" : "pending"}
          label={row.status === "ACTIVE" ? "Active" : "Invited"}
        />
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => (
        <div className="w-44">
          <Select
            value={row.role}
            disabled={busyUserId === row.id}
            onValueChange={(val) => handleRoleChange(row.id, val as AppRole)}
          >
            <SelectTrigger aria-label={`Role for ${row.name}`} className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {APP_ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {ROLE_META[role].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ),
    },
    {
      key: "timezone",
      header: "Time zone",
      render: (row) => (
        <span className="font-mono text-xs text-fg-secondary">{row.timezone}</span>
      ),
    },
  ];

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent" className="gap-1">
              <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
              Admin RBAC Verified
            </Badge>
            <Badge variant="code" className="gap-1">
              <Database className="h-3 w-3" strokeWidth={1.5} />
              PostgreSQL · Prisma
            </Badge>
          </div>
          <h1 className="mt-2 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            Settings &amp; Team
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Invite organization members, assign server-enforced roles, and review workspace audit events.
          </p>
        </div>

        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5 self-start sm:self-auto">
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              Invite user
            </Button>
          </DialogTrigger>
          <DialogContent
            title="Invite team member"
            description="Invited users join your organization automatically with the assigned role when they sign in."
          >
            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label htmlFor="invite-name" className="mb-1.5 block text-xs font-medium text-fg-secondary">
                  Full name *
                </label>
                <Input
                  id="invite-name"
                  required
                  placeholder="Nikhil Sharma"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="invite-email" className="mb-1.5 block text-xs font-medium text-fg-secondary">
                  Work email *
                </label>
                <Input
                  id="invite-email"
                  type="email"
                  required
                  placeholder="nikhil@tarajglobal.io"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                  Role *
                </label>
                <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as AppRole)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {APP_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {ROLE_META[r].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1.5 text-[11px] text-fg-tertiary">
                  {ROLE_META[inviteRole].description}
                </p>
              </div>

              {inviteError && (
                <p role="alert" className="rounded-control border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger">
                  {inviteError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setInviteOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" loading={inviteSubmitting} loadingText="Sending invite…">
                  Send invite
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="max-w-full overflow-x-auto pb-1">
        <AnimatedTabs
          layoutGroupId="settings-section-tabs"
          value={activeTab}
          onChange={(v) => setActiveTab(v as SettingsTabKey)}
          items={[
            {
              value: "team",
              label: "Team",
              count: users.length,
              icon: <Users className="h-3.5 w-3.5" strokeWidth={1.6} />,
            },
            {
              value: "integrations",
              label: "Integrations",
              count: integrationsStatus.length,
              icon: <Plug className="h-3.5 w-3.5" strokeWidth={1.6} />,
            },
            {
              value: "privacy",
              label: "Privacy & Alerts",
              icon: <Bell className="h-3.5 w-3.5" strokeWidth={1.6} />,
            },
            {
              value: "appearance",
              label: "Appearance",
              icon: <Palette className="h-3.5 w-3.5" strokeWidth={1.6} />,
            },
            {
              value: "audit",
              label: "Audit Log",
              count: auditLogs.length,
              icon: <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} />,
            },
          ]}
        />
      </div>

      {/* TAB: TEAM */}
      {activeTab === "team" && (
        <DataTable
          data={users}
          columns={columns}
          searchPlaceholder="Search members by name or email…"
          searchFilter={(row, q) =>
            row.name.toLowerCase().includes(q) ||
            row.email.toLowerCase().includes(q) ||
            row.role.toLowerCase().includes(q)
          }
          filterLabel="Role"
          filterOptions={APP_ROLES.map((r) => ({ value: r, label: ROLE_META[r].shortLabel }))}
          filterPredicate={(row, filter) => row.role === filter}
          rowActions={(row) => (
            <Button
              size="sm"
              variant="ghost"
              disabled={row.id === currentUserId || busyUserId === row.id}
              aria-label={`Remove ${row.name}`}
              onClick={() => setConfirmRemoveUser(row)}
              className="h-8 gap-1 text-xs text-fg-secondary hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Remove
            </Button>
          )}
        />
      )}

      <Dialog
        open={Boolean(confirmRemoveUser)}
        onOpenChange={(open) => {
          if (!open) setConfirmRemoveUser(null);
        }}
      >
        <DialogContent
          title="Remove workspace member?"
          description={
            confirmRemoveUser
              ? `This will immediately revoke access for ${confirmRemoveUser.name} (${confirmRemoveUser.email}).`
              : undefined
          }
        >
          <p className="text-xs text-fg-secondary">
            Historical bookings, audit records, and meeting notes created by this member remain preserved.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConfirmRemoveUser(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={Boolean(confirmRemoveUser && busyUserId === confirmRemoveUser.id)}
              onClick={async () => {
                if (!confirmRemoveUser) return;
                const target = confirmRemoveUser;
                setConfirmRemoveUser(null);
                await handleRemove(target);
              }}
            >
              Remove member
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* TAB: INTEGRATIONS */}
      {activeTab === "integrations" && (
        <div className="space-y-6">
          <IntegrationsStatusCard items={integrationsStatus} />
          <CalendarIntegrationsCard
            currentUserId={currentUserId}
            oauthConfigured={googleOAuthConfigured}
            connections={calendarConnections}
            calendarNotice={calendarNotice}
          />
        </div>
      )}

      {/* TAB: PRIVACY & ALERTS */}
      {activeTab === "privacy" && (
        <div className="space-y-6">
          <PrivacyUsageCard initialData={privacyUsage} />
          <NotificationSettingsCard initialData={notificationSettings} />
        </div>
      )}

      {/* TAB: APPEARANCE */}
      {activeTab === "appearance" && <AppearanceSettingsTab />}

      {/* TAB: AUDIT LOG */}
      {activeTab === "audit" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recent Audit Log</CardTitle>
              <CardDescription>Scoped to your organization (orgId-isolated)</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border-subtle">
            {auditLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-fg-secondary">
                No audit activity recorded yet. Security and team changes will appear here automatically.
              </p>
            ) : (
              auditLogs.slice(0, 20).map((entry) => (
                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">{entry.action}</Badge>
                    <span className="text-fg-secondary">
                      {String(entry.details.email ?? entry.entity)}
                    </span>
                  </div>
                  <span className="text-xs text-fg-secondary tabular-nums">
                    {entry.createdAt.slice(0, 16).replace("T", " ")} UTC
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </PageTransition>
  );
}
