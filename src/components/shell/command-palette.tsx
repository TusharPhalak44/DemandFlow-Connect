"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Command } from "cmdk";
import {
  Building2,
  CalendarClock,
  Globe,
  Megaphone,
  Moon,
  Palette,
  Plus,
  Search,
  Sun,
  User,
  Video,
} from "lucide-react";
import {
  DEMO_CAMPAIGNS,
  DEMO_CLIENTS,
  TEAM_MEMBERS,
  TODAY_MEETINGS,
} from "@/lib/demo-data";
import { useTheme } from "@/components/providers/theme-provider";
import { useToast } from "@/components/ui/toast";
import { SPRING_OVERLAY } from "@/components/motion/primitives";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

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

  const runAction = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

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
                  placeholder="Type a client code (1010), campaign (1010-02), person, or action…"
                  className="w-full bg-transparent text-sm text-fg-primary placeholder:text-fg-tertiary focus:outline-none"
                />
                <kbd className="rounded-sm border border-border-default bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-tertiary">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[380px] overflow-y-auto p-2">
                <Command.Empty className="py-10 text-center text-xs text-fg-tertiary">
                  No clients, campaigns, meetings, or actions match your query.
                </Command.Empty>

                <Command.Group
                  heading="Quick Actions"
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
                >
                  <Command.Item
                    value="Open Agent Desk dashboard my campaigns today bookings"
                    onSelect={() => runAction(() => router.push("/agent"))}
                    className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      <CalendarClock className="h-4 w-4 text-accent" strokeWidth={1.5} />
                      <span>Open Agent Desk (/agent)</span>
                    </span>
                    <kbd className="rounded-sm border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-tertiary">
                      G A
                    </kbd>
                  </Command.Item>

                  <Command.Item
                    value="Book for 1010-02 Enterprise Cloud Demo agent slot picker"
                    onSelect={() => runAction(() => router.push("/book/1010-02-x7k2p"))}
                    className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      <CalendarClock className="h-4 w-4 text-accent" strokeWidth={1.5} />
                      <span>Book for 1010-02 · VantaScale Enterprise Demo</span>
                    </span>
                    <kbd className="rounded-sm border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-tertiary">
                      B
                    </kbd>
                  </Command.Item>

                  <Command.Item
                    value="Start instant meeting video room live"
                    onSelect={() =>
                      runAction(() =>
                        toast({
                          tone: "live",
                          title: "Instant meeting started · df-instant-84k",
                          description: "Room link copied. Lobby waiting room active.",
                        }),
                      )
                    }
                    className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      <Video className="h-4 w-4 text-live" strokeWidth={1.5} />
                      <span>Start instant meeting</span>
                    </span>
                    <kbd className="rounded-sm border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-tertiary">
                      M
                    </kbd>
                  </Command.Item>

                  <Command.Item
                    value="New campaign create builder"
                    onSelect={() =>
                      runAction(() => {
                        router.push("/campaigns");
                        toast({
                          tone: "default",
                          title: "Campaign Builder",
                          description: "Navigated to Campaigns workspace.",
                        });
                      })
                    }
                    className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      <Plus className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                      <span>New campaign</span>
                    </span>
                    <kbd className="rounded-sm border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-tertiary">
                      C
                    </kbd>
                  </Command.Item>

                  <Command.Item
                    value="Open public booking page guest link arjun mehta"
                    onSelect={() =>
                      runAction(() => router.push("/meet/arjun-mehta/discovery-30"))
                    }
                    className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      <Globe className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                      <span>Open Public Booking · /meet/arjun-mehta/discovery-30</span>
                    </span>
                  </Command.Item>

                  <Command.Item
                    value="Open design system tokens components showcase"
                    onSelect={() => runAction(() => router.push("/design-system"))}
                    className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      <Palette className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                      <span>Open Design System (/design-system)</span>
                    </span>
                  </Command.Item>

                  <Command.Item
                    value="Toggle theme dark light mode"
                    onSelect={() => runAction(toggleTheme)}
                    className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === "dark" ? (
                        <Sun className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                      ) : (
                        <Moon className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                      )}
                      <span>Switch to {theme === "dark" ? "Light" : "Dark"} mode</span>
                    </span>
                    <kbd className="rounded-sm border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-tertiary">
                      T
                    </kbd>
                  </Command.Item>
                </Command.Group>

                <Command.Group
                  heading="Clients (Jump by Code)"
                  className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
                >
                  {DEMO_CLIENTS.map((client) => (
                    <Command.Item
                      key={client.id}
                      value={`${client.code} ${client.name} ${client.industry}`}
                      onSelect={() => runAction(() => router.push("/clients"))}
                      className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-subtle data-[selected=true]:text-fg-primary"
                    >
                      <span className="flex items-center gap-2.5">
                        <Building2 className="h-4 w-4 text-fg-tertiary" strokeWidth={1.5} />
                        <span className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-xs text-fg-primary tabular-nums">
                          {client.code}
                        </span>
                        <span>{client.name}</span>
                      </span>
                      <span className="text-xs text-fg-tertiary">{client.activeCampaigns} active</span>
                    </Command.Item>
                  ))}
                </Command.Group>

                <Command.Group
                  heading="Campaigns"
                  className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
                >
                  {DEMO_CAMPAIGNS.map((camp) => (
                    <Command.Item
                      key={camp.id}
                      value={`${camp.code} ${camp.name} ${camp.clientName}`}
                      onSelect={() =>
                        runAction(() => router.push(`/book/${camp.bookingSlug}`))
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

                <Command.Group
                  heading="Today's Meetings & People"
                  className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
                >
                  {TODAY_MEETINGS.slice(0, 3).map((mtg) => (
                    <Command.Item
                      key={mtg.id}
                      value={`${mtg.title} ${mtg.prospectName} ${mtg.prospectCompany} ${mtg.campaignCode}`}
                      onSelect={() => runAction(() => router.push("/meetings"))}
                      className="flex cursor-pointer items-center justify-between rounded-control px-2.5 py-2 text-sm text-fg-secondary transition-colors data-[selected=true]:bg-subtle data-[selected=true]:text-fg-primary"
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Video className="h-4 w-4 shrink-0 text-fg-tertiary" strokeWidth={1.5} />
                        <span className="truncate">{mtg.title}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-fg-tertiary tabular-nums">
                        {mtg.startTimeLabel}
                      </span>
                    </Command.Item>
                  ))}
                  {TEAM_MEMBERS.slice(0, 3).map((person) => (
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
              </Command.List>

              <div className="flex items-center justify-between border-t border-border-subtle px-4 py-2 text-[11px] text-fg-tertiary">
                <span>Navigate with ↑ ↓ · Enter to jump</span>
                <span className="font-mono">DemandFlow Connect</span>
              </div>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
