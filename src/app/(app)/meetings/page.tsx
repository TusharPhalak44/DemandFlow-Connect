"use client";

import * as React from "react";
import { Mic, MicOff, MonitorUp, PhoneOff, Radio, Sparkles, Video, VideoOff } from "lucide-react";
import { PageTransition, LivePulseDot, StreamingText } from "@/components/motion/primitives";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

export default function MeetingsPage() {
  const { toast } = useToast();
  const [panelTab, setPanelTab] = React.useState("ai");
  const [muted, setMuted] = React.useState(false);
  const [camOff, setCamOff] = React.useState(false);

  return (
    <PageTransition className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <StatusPill status="live" label="Live room · df-1010-kinetix" />
            <StatusPill status="recording" label="REC 13:24" />
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-fg-primary">
            Meeting Room &amp; AI Side Panel Preview
          </h1>
        </div>
        <Button
          size="sm"
          variant="live"
          onClick={() =>
            toast({
              tone: "live",
              title: "Lobby request · Maya Lin",
              description: "VP Engineering · Kinetix Robotics is waiting in the lobby.",
              actions: [
                { label: "Admit", variant: "primary", onClick: () => toast({ tone: "success", title: "Maya Lin admitted" }) },
                { label: "Deny", variant: "destructive", onClick: () => toast({ tone: "warning", title: "Guest denied" }) },
              ],
            })
          }
        >
          Simulate Lobby Toast
        </Button>
      </div>

      {/* Edge-to-edge video room + floating glass control dock + tabbed right panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="relative overflow-hidden p-4 lg:col-span-8">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Active Speaker Tile with Cyan Glow */}
            <div className="relative flex aspect-video flex-col items-center justify-center rounded-card border border-live-border bg-muted/60 shadow-[0_0_28px_-8px_var(--live-glow)]">
              <Avatar name="Maya Lin" colorId={2} size="lg" />
              <div className="mt-2.5 text-sm font-medium text-fg-primary">Maya Lin</div>
              <div className="text-xs text-fg-tertiary">VP Engineering · Kinetix Robotics</div>
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-pill bg-canvas/80 px-2.5 py-1 text-[11px] font-medium text-live backdrop-blur-sm">
                <LivePulseDot tone="live" />
                Speaking
              </span>
            </div>

            <div className="relative flex aspect-video flex-col items-center justify-center rounded-card border border-border-subtle bg-muted/40">
              <Avatar name="Arjun Mehta" colorId={1} size="lg" />
              <div className="mt-2.5 text-sm font-medium text-fg-primary">Arjun Mehta (Host)</div>
              <div className="text-xs text-fg-tertiary">Principal Solutions Consultant</div>
              <span className="absolute bottom-3 left-3 rounded-pill bg-canvas/80 px-2.5 py-1 text-[11px] text-fg-secondary backdrop-blur-sm">
                Host · 1010-02
              </span>
            </div>
          </div>

          {/* Floating Glass Control Dock */}
          <div className="mt-5 flex justify-center">
            <div className="surface-glass inline-flex items-center gap-2 rounded-pill border border-border-default px-3 py-2">
              <Button
                size="icon-sm"
                variant={muted ? "destructive" : "secondary"}
                aria-label="Toggle microphone"
                onClick={() => setMuted((m) => !m)}
              >
                {muted ? <MicOff className="h-4 w-4" strokeWidth={1.5} /> : <Mic className="h-4 w-4" strokeWidth={1.5} />}
              </Button>
              <Button
                size="icon-sm"
                variant={camOff ? "destructive" : "secondary"}
                aria-label="Toggle camera"
                onClick={() => setCamOff((c) => !c)}
              >
                {camOff ? <VideoOff className="h-4 w-4" strokeWidth={1.5} /> : <Video className="h-4 w-4" strokeWidth={1.5} />}
              </Button>
              <Button size="icon-sm" variant="secondary" aria-label="Share screen">
                <MonitorUp className="h-4 w-4" strokeWidth={1.5} />
              </Button>
              <Button size="sm" variant="live" className="h-8 gap-1.5 rounded-pill px-3 text-xs">
                <Radio className="h-3.5 w-3.5" strokeWidth={1.75} />
                Recording
              </Button>
              <Button size="icon-sm" variant="destructive" aria-label="Leave call">
                <PhoneOff className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>
          </div>
        </Card>

        {/* Right Side Panel */}
        <Card className="flex flex-col lg:col-span-4">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="h-4 w-4 text-live" strokeWidth={1.75} />
              Meeting Co-Pilot
            </CardTitle>
          </CardHeader>
          <div className="px-5 pt-2">
            <AnimatedTabs
              layoutGroupId="meeting-panel"
              value={panelTab}
              onChange={setPanelTab}
              items={[
                { value: "ai", label: "AI" },
                { value: "transcript", label: "Transcript" },
                { value: "prospect", label: "Prospect" },
                { value: "chat", label: "Chat", count: 2 },
              ]}
            />
          </div>
          <CardContent className="flex-1 pt-4 text-xs">
            {panelTab === "ai" && (
              <div className="space-y-3">
                <Badge variant="live">Live objection detected</Badge>
                <StreamingText
                  text="Maya asked about calendar webhook latency when 10+ reps are assigned. Suggest highlighting the 5-minute atomic SlotHold lock plus re-verification at confirm time."
                />
              </div>
            )}
            {panelTab === "transcript" && (
              <div className="space-y-2.5 text-fg-secondary">
                <p>
                  <span className="font-mono text-fg-tertiary">13:08</span>{" "}
                  <strong className="text-fg-primary">Maya:</strong> How do you prevent two SDRs from grabbing the same slot?
                </p>
                <p>
                  <span className="font-mono text-fg-tertiary">13:15</span>{" "}
                  <strong className="text-fg-primary">Arjun:</strong> Selecting a slot places a 5-minute database hold backed by a Postgres exclusion constraint.
                </p>
              </div>
            )}
            {panelTab === "prospect" && (
              <div className="space-y-2 text-fg-secondary">
                <div className="font-medium text-fg-primary">Kinetix Robotics · 1010-02</div>
                <div>Seats: 140 engineers · Target go-live: Q1 2027</div>
                <div>Booked by: Rohan Verma (SDR)</div>
              </div>
            )}
            {panelTab === "chat" && (
              <div className="space-y-2 text-fg-secondary">
                <div className="rounded-control bg-muted p-2.5">
                  <strong className="text-fg-primary">Arjun:</strong> Dropping the architecture deck link here.
                </div>
                <div className="rounded-control bg-muted p-2.5">
                  <strong className="text-fg-primary">Maya:</strong> Received, thanks!
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  );
}
