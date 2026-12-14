"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Command } from "cmdk";
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  CheckSquare,
  ExternalLink,
  Globe,
  Headphones,
  LayoutDashboard,
  Megaphone,
  Moon,
  Palette,
  Search,
  Settings,
  Shield,
  Sun,
  User,
  Video,
} from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { SPRING_OVERLAY } from "@/components/motion/primitives";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  publicBookingHref?: string;
  agentBookingHref?: string;
}

interface LiveSearchPayload {
  role: string;
  publicBookingHref: string;
  clients: Array<{
    id: string;
    code: string;
    name: string;
    industry: string;
    activeCampaigns: number;
  }>;
  campaigns: Array<{
    id: string;
    code: string;
    name: string;
    status: string;
    bookingSlug: string;
    colorId: number;
    clientName: string;
  }>;
  meetings: Array<{
    id: string;
    title: string;
    prospectName: string;
    prospectCompany: string;
    startIso: string;
  }>;
  team: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
  }>;
}

export function CommandPalette({
  open,
  onOpenChange,
  publicBookingHref,
  agentBookingHref,
}: CommandPaletteProps) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [data, setData] = React.useState<LiveSearchPayload | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    fetch("/api/search")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: LiveSearchPayload | null) => {
        if (!cancelled && payload) setData(payload);
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const runAction = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  const isClientViewer = data?.role === "CLIENT_VIEWER";

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 bg-scrim backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={SPRING_OVERLAY}
            className="surface-glass relative z-10 w-full max-w-xl overflow-hidden rounded-card border border-border-default"
          >
            <Command label="Global Command Menu" className="flex flex-col">
              <div className="flex items-center gap-2.5 border-b border-border-subtle px-4 py-3">
                <Search className="h-4 w-4 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
                <Command.Input
                  autoFocus
                  placeholder="Search clients, campaigns, meetings, or jump to a page…"
                  className="w-full bg-transparent text-sm text-fg-primary placeholder:text-fg-tertiary focus:outline-none"
                />
                <kbd className="rounded-sm border border-border-default bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-tertiary">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[380px] overflow-y-auto p-2">
                <Command.Empty className="py-10 text-center text-xs text-fg-tertiary">
                  {loading
                    ? "Loading workspace items…"
                    : "No clients, campaigns, meetings, or actions match your query."}
                </Command.Empty>

                <Command.Group
                  heading="Pages & Navigation"
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.06em] [&_[cmdk-group-heading]]:text-fg-secondary [&_[cmdk-group-heading]]:uppercase"
                >
                  {!isClientViewer && (
                    <>
                      {[
                        { label: "Dashboard", value: "Dashboard home overview kpi", href: "/", icon: LayoutDashboard },
                        { label: "Agent Desk", value: "Agent Desk sdr booking campaigns", href: "/agent", icon: Headphones },
                        { label: "Sales Portal", value: "Sales Portal pipeline deals contacts", href: "/sales", icon: Briefcase },
                        { label: "Clients", value: "Clients list directory accounts", href: "/clients", icon: Building2 },
                        { label: "Campaigns", value: "Campaigns builder desks booking links", href: "/campaigns", icon: Megaphone },
                        { label: "Calendar", value: "Calendar master schedule day week month", href: "/calendar", icon: Calendar },
                        { label: "Meetings", value: "Meetings video rooms live calls recordings", href: "/meetings", icon: Video },
                        { label: "Follow-ups", value: "Follow-ups action items minutes mom", href: "/follow-ups", icon: CheckSquare },
                        { label: "Reports", value: "Reports analytics show rate conversion csv", href: "/reports", icon: BarChart3 },
                        {
                          label: "Client Portal",
                          value: "Client Portal white-label viewer external",
                          href: "/portal",
                          icon: Shield,
                          external: true,
                        },
                        {
                          label: "Agent Slot Picker",
                          value: "Agent Slot Picker book slot live campaign",
                          href: agentBookingHref ?? "/agent",
                          icon: CalendarClock,
                        },
                        {
                          label: "Meeting Types",
                          value: "Meeting Types public booking links embed",
                          href: "/settings/meeting-types",
                          icon: Globe,
                        },
                        {
                          label: "Public Booking",
                          value: "Public Booking external scheduling link meet",
                          href: data?.publicBookingHref ?? publicBookingHref ?? "/settings/meeting-types",
                          icon: Globe,
                          external: true,
                        },
                        { label: "Settings", value: "Settings team integrations privacy audit", href: "/settings", icon: Settings },
                        {
                          label: "Appearance & Dock Settings",
                          value: "Appearance palette theme colour dock magnification",
                          href: "/settings?tab=appearance",
                          icon: Palette,
                        },
                        { label: "Design System", value: "Design System tokens components showcase", href: "/design-system", icon: Palette },
                      ].map((page) => {
                        const PageIcon = page.icon;
                        return (
                          <Command.Item
                            key={page.label}
                            value={page.value}
                            onSelect={() =>
                              runAction(() => {
                                if (page.external) {
                                  window.open(page.href, "_blank", "noopener,noreferrer");
                                } else {
                                  router.push(page.href);
                                }
                              })
                            }
                            className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                          >
                            <span className="flex items-center gap-2.5">
                              <PageIcon className="h-4 w-4 text-accent" strokeWidth={1.6} />
                              <span>{page.label}</span>
                            </span>
                            {page.external && (
                              <ExternalLink className="h-3.5 w-3.5 text-fg-secondary" strokeWidth={1.5} />
                            )}
                          </Command.Item>
                        );
                      })}
                    </>
                  )}

                  {isClientViewer && (
                    <>
                      <Command.Item
                        value="Client Portal campaigns bookings mom"
                        onSelect={() => runAction(() => router.push("/portal"))}
                        className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                      >
                        <span className="flex items-center gap-2.5">
                          <Shield className="h-4 w-4 text-accent" strokeWidth={1.6} />
                          <span>Client Portal</span>
                        </span>
                      </Command.Item>
                      <Command.Item
                        value="Meetings video rooms"
                        onSelect={() => runAction(() => router.push("/meetings"))}
                        className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                      >
                        <span className="flex items-center gap-2.5">
                          <Video className="h-4 w-4 text-accent" strokeWidth={1.6} />
                          <span>Meetings</span>
                        </span>
                      </Command.Item>
                      <Command.Item
                        value="Reports analytics"
                        onSelect={() => runAction(() => router.push("/reports"))}
                        className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                      >
                        <span className="flex items-center gap-2.5">
                          <BarChart3 className="h-4 w-4 text-accent" strokeWidth={1.6} />
                          <span>Reports</span>
                        </span>
                      </Command.Item>
                    </>
                  )}

                  <Command.Item
                    value="Toggle theme dark light mode"
                    onSelect={() => runAction(toggleTheme)}
                    className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === "dark" ? (
                        <Sun className="h-4 w-4 text-fg-secondary" strokeWidth={1.5} />
                      ) : (
                        <Moon className="h-4 w-4 text-fg-secondary" strokeWidth={1.5} />
                      )}
                      <span>Switch to {theme === "dark" ? "Light" : "Dark"} mode</span>
                    </span>
                    <kbd className="rounded-sm border border-border-subtle bg-surface px-1.5 py-0.5 text-[10px] text-fg-secondary">
                      T
                    </kbd>
                  </Command.Item>
                </Command.Group>

                {data && data.clients.length > 0 && (
                  <Command.Group
                    heading="Clients"
                    className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
                  >
                    {data.clients.map((client) => (
                      <Command.Item
                        key={client.id}
                        value={`${client.code} ${client.name} ${client.industry}`}
                        onSelect={() =>
                          runAction(() => router.push(`/clients/${client.id}`))
                        }
                        className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-subtle data-[selected=true]:text-fg-primary"
                      >
                        <span className="flex items-center gap-2.5">
                          <Building2 className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                          <span className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-xs text-fg-primary tabular-nums">
                            {client.code}
                          </span>
                          <span>{client.name}</span>
                        </span>
                        <span className="text-xs text-fg-tertiary">
                          {client.activeCampaigns} live
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {data && data.campaigns.length > 0 && (
                  <Command.Group
                    heading="Campaigns"
                    className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
                  >
                    {data.campaigns.map((camp) => (
                      <Command.Item
                        key={camp.id}
                        value={`${camp.code} ${camp.name} ${camp.clientName}`}
                        onSelect={() =>
                          runAction(() =>
                            router.push(
                              camp.status === "LIVE" && !isClientViewer
                                ? `/book/${camp.bookingSlug}`
                                : `/campaigns/${camp.id}`,
                            ),
                          )
                        }
                        className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-subtle data-[selected=true]:text-fg-primary"
                      >
                        <span className="flex items-center gap-2.5">
                          <Megaphone className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                          <span
                            data-campaign={camp.colorId}
                            className="camp-dot h-2 w-2 rounded-full"
                          />
                          <span className="font-mono text-xs text-fg-primary tabular-nums">
                            {camp.code}
                          </span>
                          <span className="truncate">{camp.name}</span>
                        </span>
                        <span className="text-xs text-fg-tertiary">{camp.status}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {data && data.meetings.length > 0 && (
                  <Command.Group
                    heading="Upcoming Meetings"
                    className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
                  >
                    {data.meetings.map((mtg) => (
                      <Command.Item
                        key={mtg.id}
                        value={`${mtg.title} ${mtg.prospectName} ${mtg.prospectCompany}`}
                        onSelect={() =>
                          runAction(() =>
                            router.push(
                              isClientViewer
                                ? `/meetings?bookingId=${mtg.id}`
                                : `/room/${mtg.id}`,
                            ),
                          )
                        }
                        className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-subtle data-[selected=true]:text-fg-primary"
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Video className="h-4 w-4 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
                          <span className="truncate">
                            {mtg.prospectName} · {mtg.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs text-fg-tertiary tabular-nums">
                          {mtg.startIso.slice(5, 16).replace("T", " ")}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {data && data.team.length > 0 && (
                  <Command.Group
                    heading="Team Members"
                    className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
                  >
                    {data.team.map((person) => (
                      <Command.Item
                        key={person.id}
                        value={`${person.name} ${person.role} ${person.email}`}
                        onSelect={() => runAction(() => router.push("/settings"))}
                        className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-subtle data-[selected=true]:text-fg-primary"
                      >
                        <span className="flex items-center gap-2.5">
                          <User className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                          <span>{person.name}</span>
                        </span>
                        <span className="text-xs text-fg-tertiary">{person.role}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
              </Command.List>

              <div className="flex items-center justify-between border-t border-border-subtle px-4 py-2 text-xs text-fg-secondary">
                <span>Navigate with ↑ ↓ · Enter to jump</span>
                <span className="font-medium">DemandFlow Connect</span>
              </div>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
