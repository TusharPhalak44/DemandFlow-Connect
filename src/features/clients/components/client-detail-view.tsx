"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  CalendarClock,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
  UserPlus,
} from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, CampaignBadge, StatusPill } from "@/components/ui/badge";
import { AvatarStack } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AnimatedTabs } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { CAMPAIGN_PALETTE, type CampaignColorId } from "@/lib/tokens";
import {
  archiveClientAction,
  createContactAction,
  deleteContactAction,
  restoreClientAction,
  updateClientAction,
} from "@/features/clients/server/actions";
import { createCampaignAction } from "@/features/campaigns/server/actions";
import type { SimpleOrgUser } from "./clients-table-view";

interface ClientDetailProps {
  canEdit: boolean;
  isAdmin: boolean;
  managers: SimpleOrgUser[];
  reps: SimpleOrgUser[];
  client: {
    id: string;
    code: string;
    name: string;
    industry: string;
    status: "ACTIVE" | "ONBOARDING" | "PAUSED" | "ARCHIVED";
    notes: string;
    logoUrl?: string;
    portalTitle?: string;
    brandColorId?: number;
    archivedAt: string | null;
    managerId: string | null;
    manager: { id: string; name: string | null; email: string } | null;
    leadOwnerId: string | null;
    leadOwner: { id: string; name: string | null; email: string } | null;
    contacts: {
      id: string;
      name: string;
      email: string;
      phone: string;
      company: string;
      title: string;
    }[];
    campaigns: {
      id: string;
      code: string;
      name: string;
      type: string;
      status: string;
      colorId: number;
      bookingSlug: string;
      archivedAt: string | null;
      durationMin: number;
      timezone: string;
      reps: { id: string; name: string; avatarColor: number }[];
    }[];
  };
  auditLogs: {
    id: string;
    action: string;
    details: Record<string, unknown>;
    createdAt: string;
  }[];
}

export function ClientDetailView({
  client,
  canEdit,
  isAdmin,
  managers,
  reps,
  auditLogs,
}: ClientDetailProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [tab, setTab] = React.useState("campaigns");

  // New Campaign dialog
  const [campOpen, setCampOpen] = React.useState(false);
  const [campName, setCampName] = React.useState("");
  const [campType, setCampType] = React.useState<
    "APPOINTMENT_GENERATION" | "DEMO_BOOKING" | "DISCOVERY" | "CUSTOM"
  >("DEMO_BOOKING");
  const [campColor, setCampColor] = React.useState<CampaignColorId>(1);
  const [campSubmitting, setCampSubmitting] = React.useState(false);

  // Add Contact dialog
  const [contactOpen, setContactOpen] = React.useState(false);
  const [ctName, setCtName] = React.useState("");
  const [ctEmail, setCtEmail] = React.useState("");
  const [ctTitle, setCtTitle] = React.useState("");
  const [ctPhone, setCtPhone] = React.useState("");
  const [ctSubmitting, setCtSubmitting] = React.useState(false);

  // Client profile edit
  const [editName, setEditName] = React.useState(client.name);
  const [editIndustry, setEditIndustry] = React.useState(client.industry);
  const [editStatus, setEditStatus] = React.useState<"ACTIVE" | "ONBOARDING" | "PAUSED">(
    client.status === "ARCHIVED" ? "PAUSED" : client.status,
  );
  const [editManagerId, setEditManagerId] = React.useState(client.managerId ?? "none");
  const [editLeadOwnerId, setEditLeadOwnerId] = React.useState(client.leadOwnerId ?? "none");
  const [editNotes, setEditNotes] = React.useState(client.notes);
  const [savingProfile, setSavingProfile] = React.useState(false);

  // White-label Client Portal branding state
  const [portalTitle, setPortalTitle] = React.useState(client.portalTitle ?? "");
  const [logoUrl, setLogoUrl] = React.useState(client.logoUrl ?? "");
  const [savingBranding, setSavingBranding] = React.useState(false);

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBranding(true);
    try {
      const res = await fetch(
        `/api/clients/${encodeURIComponent(client.id)}/branding`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            portalTitle: portalTitle.trim() || null,
            logoUrl: logoUrl.trim() || null,
          }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          tone: "danger",
          title: "Could not save portal branding",
          description: data.error,
        });
        return;
      }
      toast({
        tone: "success",
        title: "White-label portal branding saved",
        description: "Client viewers now see the updated logo and portal title.",
      });
      router.refresh();
    } finally {
      setSavingBranding(false);
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setCampSubmitting(true);
    const res = await createCampaignAction({
      clientId: client.id,
      name: campName,
      type: campType,
      colorId: campColor,
      startDate: new Date().toISOString(),
    });
    setCampSubmitting(false);

    if (!res.ok) {
      toast({ tone: "danger", title: "Could not create campaign", description: res.error });
      return;
    }

    toast({
      tone: "success",
      title: `Campaign ${res.code} created`,
      description: `Private URL /book/${res.bookingSlug} generated.`,
    });
    setCampOpen(false);
    setCampName("");
    router.push(`/campaigns/${res.campaignId}`);
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setCtSubmitting(true);
    const res = await createContactAction({
      clientId: client.id,
      name: ctName,
      email: ctEmail,
      title: ctTitle,
      phone: ctPhone,
    });
    setCtSubmitting(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Could not add contact", description: res.error });
      return;
    }
    toast({ tone: "success", title: `Added ${ctName}` });
    setContactOpen(false);
    setCtName("");
    setCtEmail("");
    setCtTitle("");
    setCtPhone("");
    router.refresh();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateClientAction({
      clientId: client.id,
      name: editName,
      industry: editIndustry,
      status: editStatus,
      notes: editNotes,
      managerId: editManagerId === "none" ? null : editManagerId,
      leadOwnerId: editLeadOwnerId === "none" ? null : editLeadOwnerId,
    });
    setSavingProfile(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Update failed", description: res.error });
      return;
    }
    toast({ tone: "success", title: "Client details saved" });
    router.refresh();
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 text-xs text-fg-secondary">
            <Link href="/clients" className="font-medium transition-colors hover:text-accent">
              Clients
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-fg-primary">{client.name}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="code">Client {client.code}</Badge>
            <StatusPill
              status={
                client.status === "ACTIVE"
                  ? "confirmed"
                  : client.status === "ONBOARDING"
                    ? "pending"
                    : "paused"
              }
              label={client.status}
            />
            {client.manager && (
              <Badge variant="neutral">
                Manager: {client.manager.name ?? client.manager.email}
              </Badge>
            )}
          </div>
          <h1 className="mt-2 text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">
            {client.name}
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">{client.industry || "Client workspace"}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && !client.archivedAt && (
            <>
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5"
                onClick={async () => {
                  const res = await archiveClientAction(client.id);
                  if (res.ok) {
                    toast({ tone: "warning", title: `Archived ${client.code}` });
                    router.refresh();
                  } else {
                    toast({ tone: "danger", title: "Error", description: res.error });
                  }
                }}
              >
                <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                Archive client
              </Button>

              <Dialog open={campOpen} onOpenChange={setCampOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5">
                    <Plus className="h-4 w-4" strokeWidth={1.75} />
                    New campaign
                  </Button>
                </DialogTrigger>
                <DialogContent
                  title={`New campaign for ${client.code} · ${client.name}`}
                  description="Campaign code (e.g. 1010-03) and private booking slug are generated automatically inside a transaction."
                >
                  <form onSubmit={handleCreateCampaign} className="space-y-4">
                    <div>
                      <label htmlFor="new-camp-name" className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Campaign name *
                      </label>
                      <Input
                        id="new-camp-name"
                        required
                        placeholder="Q1 Enterprise Discovery"
                        value={campName}
                        onChange={(e) => setCampName(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Type
                      </label>
                      <Select
                        value={campType}
                        onValueChange={(v) => setCampType(v as typeof campType)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="APPOINTMENT_GENERATION">Appointment Generation</SelectItem>
                          <SelectItem value="DEMO_BOOKING">Demo Booking</SelectItem>
                          <SelectItem value="DISCOVERY">Discovery Call</SelectItem>
                          <SelectItem value="CUSTOM">Custom</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                        Campaign colour
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {CAMPAIGN_PALETTE.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            title={c.name}
                            data-campaign={c.id}
                            onClick={() => setCampColor(c.id)}
                            className={`camp-dot h-6 w-6 rounded-pill transition-transform cursor-pointer ${
                              campColor === c.id ? "scale-110 ring-2 ring-fg-primary ring-offset-2 ring-offset-surface" : "opacity-75 hover:opacity-100"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setCampOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" loading={campSubmitting} loadingText="Creating…">
                        Create &amp; open builder
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </>
          )}

          {canEdit && client.archivedAt && (
            <Button
              size="sm"
              variant="secondary"
              className="gap-1.5"
              onClick={async () => {
                const res = await restoreClientAction(client.id);
                if (res.ok) {
                  toast({ tone: "success", title: `Restored ${client.code}` });
                  router.refresh();
                }
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              Restore client
            </Button>
          )}
        </div>
      </div>

      <AnimatedTabs
        layoutGroupId="client-detail-tabs"
        value={tab}
        onChange={setTab}
        items={[
          { value: "campaigns", label: "Campaigns", count: client.campaigns.length },
          { value: "contacts", label: "Contacts", count: client.contacts.length },
          { value: "settings", label: "Details & Notes" },
        ]}
      />

      {/* Campaigns Tab */}
      {tab === "campaigns" && (
        client.campaigns.length === 0 ? (
          <EmptyState
            variant="calendar"
            title="No campaigns yet for this client"
            description="Create a campaign to auto-generate its sequential code, rules, intake form, and private agent booking link."
            action={
              canEdit && !client.archivedAt ? (
                <Button size="sm" onClick={() => setCampOpen(true)}>
                  Create first campaign
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {client.campaigns.map((cp) => (
              <Card key={cp.id} data-campaign={cp.colorId} className="camp-border-l">
                <CardHeader className="pb-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CampaignBadge
                        code={cp.code}
                        colorId={(((cp.colorId - 1) % 12) + 1) as CampaignColorId}
                      />
                      <StatusPill
                        status={cp.status === "LIVE" ? "confirmed" : "paused"}
                        label={cp.archivedAt ? "Archived" : cp.status}
                      />
                    </div>
                    <CardTitle className="mt-2">{cp.name}</CardTitle>
                  </div>
                  <Badge variant="neutral">{cp.type.replaceAll("_", " ")}</Badge>
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-3 pt-2">
                  <AvatarStack
                    items={cp.reps.map((r) => ({
                      id: r.id,
                      name: r.name,
                      colorId: (((r.avatarColor - 1) % 12) + 1) as CampaignColorId,
                    }))}
                    size="sm"
                  />
                  <div className="flex items-center gap-2">
                    <Button asChild size="sm" variant="secondary" className="gap-1.5">
                      <Link href={`/campaigns/${cp.id}`}>
                        <Sliders className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Builder
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost" className="gap-1.5">
                      <Link href={`/book/${cp.bookingSlug}`}>
                        <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Desk
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {/* Contacts Tab */}
      {tab === "contacts" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Client Contacts</CardTitle>
              <CardDescription>Stakeholders and prospect contacts linked to {client.name}</CardDescription>
            </div>
            {canEdit && (
              <Dialog open={contactOpen} onOpenChange={setContactOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="secondary" className="gap-1.5">
                    <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Add contact
                  </Button>
                </DialogTrigger>
                <DialogContent title="Add client contact">
                  <form onSubmit={handleAddContact} className="space-y-3.5">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Name *</label>
                      <Input required value={ctName} onChange={(e) => setCtName(e.target.value)} />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Email *</label>
                      <Input type="email" required value={ctEmail} onChange={(e) => setCtEmail(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Title</label>
                        <Input value={ctTitle} onChange={(e) => setCtTitle(e.target.value)} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Phone</label>
                        <Input value={ctPhone} onChange={(e) => setCtPhone(e.target.value)} />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setContactOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" loading={ctSubmitting}>
                        Save contact
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </CardHeader>
          <CardContent>
            {client.contacts.length === 0 ? (
              <EmptyState
                variant="inbox"
                title="No contacts recorded yet"
                description="Add key client stakeholders or prospect contacts to track correspondence and bookings."
              />
            ) : (
              <div className="divide-y divide-border-subtle">
                {client.contacts.map((ct) => (
                  <div key={ct.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <div className="text-sm font-medium text-fg-primary">{ct.name}</div>
                      <div className="text-xs text-fg-tertiary">
                        <span className="font-mono">{ct.email}</span>
                        {ct.title ? ` · ${ct.title}` : ""}
                        {ct.phone ? ` · ${ct.phone}` : ""}
                      </div>
                    </div>
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${ct.name}`}
                        onClick={async () => {
                          if (!window.confirm(`Remove contact ${ct.name}?`)) return;
                          const res = await deleteContactAction(ct.id, client.id);
                          if (res.ok) {
                            toast({ tone: "warning", title: `Removed ${ct.name}` });
                            router.refresh();
                          } else {
                            toast({
                              tone: "danger",
                              title: "Could not remove contact",
                              description: res.error ?? "Please try again.",
                            });
                          }
                        }}
                        className="h-8 text-xs text-fg-tertiary hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Details & Notes Tab */}
      {tab === "settings" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <div>
                <CardTitle>Client Profile</CardTitle>
                <CardDescription>
                  {canEdit ? "Edit client metadata, explicit Campaign Manager, and notes." : "Read-only view (assigned Campaign Manager or Admin required to edit)."}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Name</label>
                    <Input disabled={!canEdit} value={editName} onChange={(e) => setEditName(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Industry</label>
                    <Input disabled={!canEdit} value={editIndustry} onChange={(e) => setEditIndustry(e.target.value)} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Status</label>
                    <Select
                      disabled={!canEdit}
                      value={editStatus}
                      onValueChange={(v) => setEditStatus(v as typeof editStatus)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ACTIVE">Active</SelectItem>
                        <SelectItem value="ONBOARDING">Onboarding</SelectItem>
                        <SelectItem value="PAUSED">Paused</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Campaign Manager</label>
                    <Select
                      disabled={!isAdmin}
                      value={editManagerId}
                      onValueChange={setEditManagerId}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Admin only</SelectItem>
                        {managers.map((m) => (
                          <SelectItem key={m.id} value={m.id}>{m.name ?? m.email}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Sales Lead Owner</label>
                    <Select
                      disabled={!canEdit}
                      value={editLeadOwnerId}
                      onValueChange={setEditLeadOwnerId}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {reps.map((r) => (
                          <SelectItem key={r.id} value={r.id}>{r.name ?? r.email}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Notes</label>
                  <textarea
                    disabled={!canEdit}
                    rows={4}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="surface-neu-inset w-full resize-none rounded-control border border-border-subtle px-3 py-2 text-sm text-fg-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60"
                  />
                </div>

                {canEdit && (
                  <Button type="submit" size="sm" loading={savingProfile}>
                    Save changes
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <div>
                <CardTitle>White-Label Client Portal</CardTitle>
                <CardDescription>
                  Customize logo &amp; portal title for {client.code} CLIENT_VIEWER users
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleSaveBranding} className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    Portal Title
                  </label>
                  <Input
                    disabled={!canEdit}
                    placeholder={`${client.name} Executive Portal`}
                    value={portalTitle}
                    onChange={(e) => setPortalTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">
                    White-Label Logo URL (https:// or /path)
                  </label>
                  <Input
                    disabled={!canEdit}
                    placeholder="https://cdn.example.com/logo.svg"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canEdit && (
                    <Button type="submit" size="sm" loading={savingBranding}>
                      Save Portal Branding
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" asChild>
                    <Link href={`/portal?clientId=${encodeURIComponent(client.id)}`}>
                      Preview Portal
                    </Link>
                  </Button>
                </div>
              </form>

              <div className="border-t border-border-subtle pt-3">
                <div className="mb-2 text-xs font-semibold text-fg-primary">
                  Recent Audit Activity
                </div>
                <div className="divide-y divide-border-subtle">
                  {auditLogs.length === 0 ? (
                    <p className="text-xs text-fg-tertiary">No audit events recorded yet.</p>
                  ) : (
                    auditLogs.slice(0, 6).map((log) => (
                      <div key={log.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                        <Badge variant="code">{log.action}</Badge>
                        <span className="font-mono text-[11px] text-fg-tertiary tabular-nums">
                          {log.createdAt.slice(0, 16).replace("T", " ")} UTC
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </PageTransition>
  );
}
