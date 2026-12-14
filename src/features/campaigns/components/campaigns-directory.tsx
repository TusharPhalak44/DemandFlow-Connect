"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, CalendarClock, Clock, Globe, Plus, Sliders } from "lucide-react";
import { PageTransition } from "@/components/motion/primitives";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, CampaignBadge, StatusPill } from "@/components/ui/badge";
import { AvatarStack } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { CAMPAIGN_PALETTE, type CampaignColorId } from "@/lib/tokens";
import {
  archiveCampaignAction,
  createCampaignAction,
} from "@/features/campaigns/server/actions";

export interface CampaignDirectoryItem {
  id: string;
  clientId: string;
  clientCode: string;
  clientName: string;
  code: string;
  name: string;
  type: string;
  status: string;
  colorId: number;
  bookingSlug: string;
  linkExpiresAt: string | null;
  archivedAt: string | null;
  durationMin: number;
  bufferBefore: number;
  timezone: string;
  assignmentMode: string;
  reps: { id: string; name: string; avatarColor: number }[];
  agentsCount: number;
  canEdit: boolean;
}

export function CampaignsDirectory({
  campaigns,
  editableClients,
}: {
  campaigns: CampaignDirectoryItem[];
  editableClients: { id: string; code: string; name: string }[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [showArchived, setShowArchived] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [clientId, setClientId] = React.useState(editableClients[0]?.id ?? "");
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<
    "APPOINTMENT_GENERATION" | "DEMO_BOOKING" | "DISCOVERY" | "CUSTOM"
  >("DEMO_BOOKING");
  const [colorId, setColorId] = React.useState<CampaignColorId>(1);
  const [submitting, setSubmitting] = React.useState(false);

  const visible = React.useMemo(
    () => (showArchived ? campaigns : campaigns.filter((c) => !c.archivedAt)),
    [campaigns, showArchived],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) return;
    setSubmitting(true);
    const res = await createCampaignAction({
      clientId,
      name,
      type,
      colorId,
      startDate: new Date().toISOString(),
    });
    setSubmitting(false);
    if (!res.ok) {
      toast({ tone: "danger", title: "Could not create campaign", description: res.error });
      return;
    }
    toast({
      tone: "success",
      title: `Campaign ${res.code} created`,
      description: `Private URL /book/${res.bookingSlug}`,
    });
    setOpen(false);
    setName("");
    router.push(`/campaigns/${res.campaignId}`);
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-[1.25] font-semibold tracking-[-0.025em] text-fg-primary">Campaigns</h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Private agent booking desks with per-campaign rules, drag-to-reorder intake forms, and rotatable links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowArchived((s) => !s)}>
            {showArchived ? "Hide archived" : "Show archived"}
          </Button>

          {editableClients.length > 0 && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  New campaign
                </Button>
              </DialogTrigger>
              <DialogContent
                title="Create campaign"
                description="Sequential campaign code (e.g. 1010-03) and private booking slug are assigned transactionally."
              >
                <form onSubmit={handleCreate} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                      Client *
                    </label>
                    <Select value={clientId} onValueChange={setClientId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose client" />
                      </SelectTrigger>
                      <SelectContent>
                        {editableClients.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.code} · {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label htmlFor="camp-dir-name" className="mb-1.5 block text-xs font-medium text-fg-secondary">
                      Campaign name *
                    </label>
                    <Input
                      id="camp-dir-name"
                      required
                      placeholder="Q1 Outbound Demos"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-fg-secondary">Type</label>
                    <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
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
                          onClick={() => setColorId(c.id)}
                          className={`camp-dot h-6 w-6 rounded-pill transition-transform cursor-pointer ${
                            colorId === c.id
                              ? "scale-110 ring-2 ring-fg-primary ring-offset-2 ring-offset-surface"
                              : "opacity-75 hover:opacity-100"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" loading={submitting} loadingText="Creating…">
                      Create &amp; open builder
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          variant="calendar"
          title="No active campaigns yet"
          description="Create your first campaign to configure rep rules, intake fields, and a private agent booking link."
          action={
            editableClients.length > 0 ? (
              <Button size="sm" onClick={() => setOpen(true)}>
                Create campaign
              </Button>
            ) : (
              <Button asChild size="sm" variant="secondary">
                <Link href="/clients">Create a client first</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visible.map((camp) => (
            <Card key={camp.id} data-campaign={camp.colorId} className="camp-border-l">
              <CardHeader className="pb-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CampaignBadge
                      code={camp.code}
                      name={camp.clientName}
                      colorId={(((camp.colorId - 1) % 12) + 1) as CampaignColorId}
                    />
                    <StatusPill
                      status={camp.status === "LIVE" && !camp.archivedAt ? "confirmed" : "paused"}
                      label={camp.archivedAt ? "Archived" : camp.status}
                    />
                  </div>
                  <CardTitle className="mt-2 text-base">
                    <Link href={`/campaigns/${camp.id}`} className="hover:text-accent transition-colors">
                      {camp.name}
                    </Link>
                  </CardTitle>
                </div>
                <Badge variant="neutral">{camp.type.replaceAll("_", " ")}</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-4 text-xs text-fg-secondary">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-fg-tertiary" strokeWidth={1.5} />
                    {camp.durationMin}m · {camp.bufferBefore}m buf
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-fg-tertiary" strokeWidth={1.5} />
                    {camp.timezone}
                  </span>
                  <span className="font-mono text-fg-tertiary tabular-nums">
                    {camp.agentsCount} agent{camp.agentsCount === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                  <AvatarStack
                    items={camp.reps.map((r) => ({
                      id: r.id,
                      name: r.name,
                      colorId: (((r.avatarColor - 1) % 12) + 1) as CampaignColorId,
                    }))}
                    size="sm"
                  />
                  <div className="flex items-center gap-1.5">
                    {camp.canEdit && !camp.archivedAt && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Archive ${camp.code}`}
                        className="h-8 px-2 text-fg-tertiary hover:text-warning"
                        onClick={async () => {
                          const res = await archiveCampaignAction(camp.id);
                          if (res.ok) {
                            toast({ tone: "warning", title: `Archived campaign ${camp.code}` });
                            router.refresh();
                          } else {
                            toast({
                              tone: "danger",
                              title: "Archive failed",
                              description: res.error ?? "Could not archive campaign.",
                            });
                          }
                        }}
                      >
                        <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                    )}
                    <Button asChild size="sm" variant="secondary" className="gap-1.5">
                      <Link href={`/campaigns/${camp.id}`}>
                        <Sliders className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Builder
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost" className="gap-1.5">
                      <Link href={`/book/${camp.bookingSlug}`}>
                        <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Slot picker
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageTransition>
  );
}
