"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArrowUpRight, Plus, RotateCcw } from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  archiveClientAction,
  createClientAction,
  restoreClientAction,
} from "@/features/clients/server/actions";

export interface ClientRowItem {
  id: string;
  code: string;
  name: string;
  industry: string;
  status: "ACTIVE" | "ONBOARDING" | "PAUSED" | "ARCHIVED";
  notes: string;
  archivedAt: string | null;
  managerId: string | null;
  managerName: string | null;
  leadOwnerId: string | null;
  leadOwnerName: string | null;
  activeCampaigns: number;
  contactsCount: number;
  canEdit: boolean;
}

export interface SimpleOrgUser {
  id: string;
  name: string | null;
  email: string;
  role: string;
  avatarColor: number;
}

export function ClientsTableView({
  clients,
  managers,
  reps,
  canCreate,
  isAdmin,
}: {
  clients: ClientRowItem[];
  managers: SimpleOrgUser[];
  reps: SimpleOrgUser[];
  canCreate: boolean;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [showArchived, setShowArchived] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [industry, setIndustry] = React.useState("");
  const [status, setStatus] = React.useState<"ACTIVE" | "ONBOARDING" | "PAUSED">("ACTIVE");
  const [managerId, setManagerId] = React.useState<string>("none");
  const [leadOwnerId, setLeadOwnerId] = React.useState<string>("none");
  const [notes, setNotes] = React.useState("");

  const visibleClients = React.useMemo(
    () => (showArchived ? clients : clients.filter((c) => !c.archivedAt)),
    [clients, showArchived],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const res = await createClientAction({
      code: code.trim() || undefined,
      name,
      industry,
      status,
      notes,
      managerId: managerId === "none" ? null : managerId,
      leadOwnerId: leadOwnerId === "none" ? null : leadOwnerId,
    });

    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }

    toast({
      tone: "success",
      title: `Client ${res.code} created`,
      description: `${name} added to your organization.`,
    });
    setDialogOpen(false);
    setCode("");
    setName("");
    setIndustry("");
    setNotes("");
    router.push(`/clients/${res.clientId}`);
  };

  const handleArchive = async (client: ClientRowItem) => {
    const res = await archiveClientAction(client.id);
    if (!res.ok) {
      toast({ tone: "danger", title: "Archive failed", description: res.error });
      return;
    }
    toast({
      tone: "warning",
      title: `Archived ${client.code} · ${client.name}`,
      description: "Client and active campaigns were soft-archived (history preserved).",
    });
    router.refresh();
  };

  const handleRestore = async (client: ClientRowItem) => {
    const res = await restoreClientAction(client.id);
    if (!res.ok) {
      toast({ tone: "danger", title: "Restore failed", description: res.error });
      return;
    }
    toast({ tone: "success", title: `Restored ${client.code} · ${client.name}` });
    router.refresh();
  };

  const columns: DataTableColumn<ClientRowItem>[] = [
    {
      key: "code",
      header: "Code",
      render: (r) => <Badge variant="code">{r.code}</Badge>,
    },
    {
      key: "name",
      header: "Client",
      render: (r) => (
        <Link href={`/clients/${r.id}`} className="group block">
          <div className="font-medium text-fg-primary group-hover:text-accent transition-colors">
            {r.name}
          </div>
          <div className="text-xs text-fg-tertiary">{r.industry || "—"}</div>
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusPill
          status={
            r.status === "ACTIVE"
              ? "confirmed"
              : r.status === "ONBOARDING"
                ? "pending"
                : "paused"
          }
          label={r.status.charAt(0) + r.status.slice(1).toLowerCase()}
        />
      ),
    },
    {
      key: "manager",
      header: "Campaign Manager",
      render: (r) => (
        <span className="text-xs text-fg-secondary">{r.managerName ?? "Admin-managed"}</span>
      ),
    },
    {
      key: "campaigns",
      header: "Campaigns",
      align: "right",
      render: (r) => <span className="font-medium tabular-nums">{r.activeCampaigns}</span>,
    },
    {
      key: "contacts",
      header: "Contacts",
      align: "right",
      render: (r) => <span className="font-medium tabular-nums">{r.contactsCount}</span>,
    },
  ];

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">Clients</h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Unique 4-digit client codes with explicit Campaign Manager assignments and soft-archive protection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="md"
            onClick={() => setShowArchived((s) => !s)}
          >
            {showArchived ? "Hide archived" : "Show archived"}
          </Button>

          {canCreate && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="md" className="gap-1.5">
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Add client
                </Button>
              </DialogTrigger>
              <DialogContent
                title="Create new client"
                description="Leave the 4-digit code blank to auto-assign the next unique code safely inside a database transaction."
              >
                <form onSubmit={handleCreate} className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="client-code" className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        4-digit code (optional)
                      </label>
                      <Input
                        id="client-code"
                        placeholder="Auto (e.g. 1069)"
                        maxLength={4}
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="client-name" className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Client name *
                      </label>
                      <Input
                        id="client-name"
                        required
                        placeholder="Acme Cloud Systems"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="client-industry" className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Industry
                      </label>
                      <Input
                        id="client-industry"
                        placeholder="Enterprise SaaS"
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Status
                      </label>
                      <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ACTIVE">Active</SelectItem>
                          <SelectItem value="ONBOARDING">Onboarding</SelectItem>
                          <SelectItem value="PAUSED">Paused</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {isAdmin && (
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                          Campaign Manager (explicit RBAC)
                        </label>
                        <Select value={managerId} onValueChange={setManagerId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Unassigned (Admin only)" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Unassigned (Admin only)</SelectItem>
                            {managers.map((m) => (
                              <SelectItem key={m.id} value={m.id}>
                                {m.name ?? m.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Sales Lead Owner
                      </label>
                      <Select value={leadOwnerId} onValueChange={setLeadOwnerId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Optional" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {reps.map((r) => (
                            <SelectItem key={r.id} value={r.id}>
                              {r.name ?? r.email}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="client-notes" className="mb-1.5 block text-xs font-medium text-fg-secondary">
                      Notes
                    </label>
                    <textarea
                      id="client-notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="surface-neu-inset w-full resize-none rounded-control border border-border-subtle px-3 py-2 text-sm text-fg-primary placeholder:text-fg-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="rounded-control border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger">
                      {error}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" loading={submitting} loadingText="Creating…">
                      Create client
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {visibleClients.length === 0 ? (
        <div className="rounded-card border border-border-subtle bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-fg-primary">No clients yet</p>
          <p className="mt-1 text-xs text-fg-secondary">
            Create your first client workspace to organize campaigns, contacts, and Client Portal reporting.
          </p>
          {canCreate && (
            <div className="mt-4">
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                Create first client
              </Button>
            </div>
          )}
        </div>
      ) : (
        <DataTable
          data={visibleClients}
          columns={columns}
          searchPlaceholder="Search by 4-digit code or client name…"
          searchFilter={(r, q) =>
            r.code.toLowerCase().includes(q) ||
            r.name.toLowerCase().includes(q) ||
            r.industry.toLowerCase().includes(q)
          }
          filterLabel="Status"
          filterOptions={[
            { value: "ACTIVE", label: "Active" },
            { value: "ONBOARDING", label: "Onboarding" },
            { value: "PAUSED", label: "Paused" },
            ...(showArchived ? [{ value: "ARCHIVED", label: "Archived" }] : []),
          ]}
          filterPredicate={(r, f) => r.status === f}
          rowActions={(r) => (
            <div className="flex items-center gap-1">
              <Button asChild size="sm" variant="ghost" className="h-7 gap-1 text-xs">
                <Link href={`/clients/${r.id}`}>
                  Open
                  <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} />
                </Link>
              </Button>
              {r.canEdit && !r.archivedAt && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Archive ${r.name}`}
                  onClick={() => handleArchive(r)}
                  className="h-7 px-2 text-xs text-fg-tertiary hover:text-warning"
                >
                  <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              )}
              {r.canEdit && r.archivedAt && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Restore ${r.name}`}
                  onClick={() => handleRestore(r)}
                  className="h-7 px-2 text-xs text-fg-tertiary hover:text-success"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              )}
            </div>
          )}
        />
      )}
    </PageTransition>
  );
}
