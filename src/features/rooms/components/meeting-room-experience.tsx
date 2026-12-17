"use client";

import * as React from "react";
import Link from "next/link";
import {
  ConnectionQuality,
  Room,
  RoomEvent,
  Track,
  type LocalVideoTrack,
  type Participant,
  type RemoteTrack,
} from "livekit-client";
import { formatInTimeZone } from "date-fns-tz";
import {
  AlertCircle,
  Bot,
  Captions,
  Check,
  Clock,
  Copy,
  Disc,
  ExternalLink,
  Film,
  Hand,
  LayoutGrid,
  Link2,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  UserMinus,
  Users,
  Video,
  VideoOff,
  VolumeX,
  Wifi,
  X,
} from "lucide-react";
import { BrandMark, BrandWordmark } from "@/components/shell/brand-mark";
import { Avatar } from "@/components/ui/avatar";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LivePulseDot, PageTransition } from "@/components/motion/primitives";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type { CampaignColorId } from "@/lib/tokens";
import type { RoomWindowEvaluation } from "../lib/room-window";

const REACTIONS = ["👏", "👍", "🎉", "❤️", "🔥"] as const;

export interface RoomBootstrapClientData {
  booking: {
    id: string;
    title: string;
    subtitle: string;
    colorId: number;
    status: string;
    startAt: string;
    endAt: string;
    roomStartedAt: string | null;
    roomEndedAt: string | null;
    hostName: string;
    hostTitle: string | null;
    hostAvatarColor: number;
    prospectName: string;
    prospectCompany: string | null;
    prospectTimezone: string;
    aiConsentGranted?: boolean;
  };
  caller: {
    role: "HOST" | "GUEST";
    displayName: string;
    email: string;
  };
  guestJoinUrl: string | null;
  livekitConfigured: boolean;
  window: RoomWindowEvaluation;
  activeRecording: {
    id: string;
    status: string;
    startedAt: string;
    storageProvider: string;
  } | null;
  recordings: Array<{
    id: string;
    status: string;
    storageProvider: string;
    durationSec: number | null;
    startedAt: string;
    endedAt: string | null;
    transcriptStatus: string;
    downloadUrl: string;
  }>;
  messages: Array<{
    id: string;
    senderRole: string;
    senderName: string;
    body: string;
    attachmentUrl: string | null;
    attachmentName: string | null;
    createdAt: string;
  }>;
}

interface LobbyItem {
  id: string;
  guestSessionId: string;
  guestName: string;
  guestEmail: string;
  status: "WAITING" | "ADMITTED" | "DENIED" | "LEFT";
  requestedAt: string;
}

interface ParticipantTileData {
  identity: string;
  name: string;
  isLocal: boolean;
  isHost: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  videoTrack?: Track | null;
  screenTrack?: Track | null;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  senderName: string;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, "0");
  return `${String(m).padStart(2, "0")}:${s}`;
}

function VideoTrackRenderer({
  track,
  muted,
  blurCss,
}: {
  track?: Track | null;
  muted?: boolean;
  blurCss?: boolean;
}) {
  const ref = React.useRef<HTMLVideoElement | null>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || !track) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={cn(
        "h-full w-full object-cover",
        blurCss && "scale-[1.03] blur-[2px]",
      )}
    />
  );
}

function RemoteAudioRenderer({ tracks }: { tracks: RemoteTrack[] }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const attached: HTMLMediaElement[] = [];
    for (const track of tracks) {
      if (track.kind === Track.Kind.Audio) {
        const audioEl = track.attach();
        audioEl.autoplay = true;
        audioEl.setAttribute("playsinline", "true");
        el.appendChild(audioEl);
        attached.push(audioEl);
      }
    }
    return () => {
      for (const track of tracks) {
        if (track.kind === Track.Kind.Audio) {
          track.detach();
        }
      }
      for (const node of attached) {
        node.remove();
      }
    };
  }, [tracks]);

  return <div ref={containerRef} className="hidden" aria-hidden="true" />;
}

export function MeetingRoomExperience({
  initialData,
  guestToken,
}: {
  initialData: RoomBootstrapClientData;
  guestToken?: string;
}) {
  const { toast } = useToast();
  const isHost = initialData.caller.role === "HOST";

  // Room phase state machine
  const [phase, setPhase] = React.useState<
    "too_early" | "closed" | "prejoin" | "waiting" | "denied" | "incall" | "ended"
  >(() => {
    if (!initialData.window.allowed) {
      if (initialData.window.state === "too_early") return "too_early";
      return "closed";
    }
    return "prejoin";
  });

  const [hostEarlyOverride, setHostEarlyOverride] = React.useState(false);
  const [countdownSec, setCountdownSec] = React.useState<number>(
    !initialData.window.allowed && initialData.window.state === "too_early"
      ? initialData.window.opensInSec
      : 0,
  );

  // Pre-join media & device state
  const [displayName, setDisplayName] = React.useState(initialData.caller.displayName);
  const [micEnabled, setMicEnabled] = React.useState(true);
  const [camEnabled, setCamEnabled] = React.useState(true);
  const [blurEnabled, setBlurEnabled] = React.useState(false);
  const [audioInputs, setAudioInputs] = React.useState<MediaDeviceInfo[]>([]);
  const [videoInputs, setVideoInputs] = React.useState<MediaDeviceInfo[]>([]);
  const [audioOutputs, setAudioOutputs] = React.useState<MediaDeviceInfo[]>([]);
  const [selectedMic, setSelectedMic] = React.useState("");
  const [selectedCam, setSelectedCam] = React.useState("");
  const [selectedSpeaker, setSelectedSpeaker] = React.useState("");
  const [mediaPermissionNote, setMediaPermissionNote] = React.useState<string | null>(null);
  const previewVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = React.useRef<MediaStream | null>(null);

  // Guest lobby session ID
  const guestSessionIdRef = React.useRef<string>("");
  const [joining, setJoining] = React.useState(false);
  const [roomError, setRoomError] = React.useState<string | null>(null);

  // LiveKit in-call state
  const roomRef = React.useRef<Room | null>(null);
  const [connectionMode, setConnectionMode] = React.useState<"livekit" | "local_preview">(
    "livekit",
  );
  const [localIdentity, setLocalIdentity] = React.useState<string>("");
  const [connQuality, setConnQuality] = React.useState<
    "excellent" | "good" | "poor" | "reconnecting"
  >("excellent");
  const [tiles, setTiles] = React.useState<ParticipantTileData[]>([]);
  const [remoteAudioTracks, setRemoteAudioTracks] = React.useState<RemoteTrack[]>([]);
  const [viewMode, setViewMode] = React.useState<"grid" | "speaker">("grid");
  const [screenSharing, setScreenSharing] = React.useState(false);
  const [handRaised, setHandRaised] = React.useState(false);
  const [raisedHands, setRaisedHands] = React.useState<Record<string, string>>({});
  const [reactions, setReactions] = React.useState<FloatingReaction[]>([]);
  const [reactionPickerOpen, setReactionPickerOpen] = React.useState(false);
  const [callElapsedSec, setCallElapsedSec] = React.useState(0);

  // Side panel (chat / participants & lobby / host-only AI assist)
  const [sidePanel, setSidePanel] = React.useState<"none" | "chat" | "people" | "ai">("none");
  const [aiConsentGranted, setAiConsentGranted] = React.useState(
    Boolean(initialData.booking.aiConsentGranted),
  );
  const [consentBusy, setConsentBusy] = React.useState(false);
  const [captionsEnabled, setCaptionsEnabled] = React.useState(false);
  const [captionLines, setCaptionLines] = React.useState<
    Array<{ id: string; speaker: string; text: string }>
  >([]);
  const [manualCaptionText, setManualCaptionText] = React.useState("");
  const speechRecRef = React.useRef<{ stop: () => void } | null>(null);
  const [aiAssistLoading, setAiAssistLoading] = React.useState(false);
  const [aiAssistData, setAiAssistData] = React.useState<{
    rollingNotes: string[];
    suggestedQuestions: string[];
    sentiment: string;
  } | null>(null);
  const [aiAssistError, setAiAssistError] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState(initialData.messages);
  const [unreadChat, setUnreadChat] = React.useState(0);
  const [chatText, setChatText] = React.useState("");
  const [attachUrl, setAttachUrl] = React.useState("");
  const [attachName, setAttachName] = React.useState("");
  const [showAttachFields, setShowAttachFields] = React.useState(false);
  const [sendingChat, setSendingChat] = React.useState(false);

  // Host lobby queue
  const [lobbyEntries, setLobbyEntries] = React.useState<LobbyItem[]>([]);
  const seenLobbyIdsRef = React.useRef<Set<string>>(new Set());

  // Recording state + consent banner
  const [recordingActive, setRecordingActive] = React.useState(
    Boolean(initialData.activeRecording),
  );
  const [activeRecordingId, setActiveRecordingId] = React.useState<string | null>(
    initialData.activeRecording?.id ?? null,
  );
  const [recElapsedSec, setRecElapsedSec] = React.useState(0);
  const [recBusy, setRecBusy] = React.useState(false);

  React.useEffect(() => {
    if (initialData.activeRecording?.startedAt) {
      const elapsed = Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(initialData.activeRecording.startedAt).getTime()) /
            1000,
        ),
      );
      setRecElapsedSec(elapsed);
    }
  }, [initialData.activeRecording?.startedAt]);
  const [savedRecordings, setSavedRecordings] = React.useState(initialData.recordings);
  const [copiedGuestLink, setCopiedGuestLink] = React.useState(false);

  // Stable guest session id (persisted per booking in sessionStorage so reconnect/reload keeps admission)
  React.useEffect(() => {
    const storageKey = `df_guest_session_${initialData.booking.id}`;
    try {
      const existing = window.sessionStorage.getItem(storageKey);
      if (existing && existing.length >= 6) {
        guestSessionIdRef.current = existing;
        return;
      }
    } catch {
      // sessionStorage unavailable (e.g. restricted private frame)
    }

    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `gst-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    guestSessionIdRef.current = generated;
    try {
      window.sessionStorage.setItem(storageKey, generated);
    } catch {
      // ignore storage quota errors
    }
  }, [initialData.booking.id]);

  // Countdown when too_early
  React.useEffect(() => {
    if (phase !== "too_early" || countdownSec <= 0) return;
    const id = window.setInterval(() => {
      setCountdownSec((prev) => {
        if (prev <= 1) {
          setPhase("prejoin");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, countdownSec]);

  // Pre-join camera/mic preview & device enumeration (with graceful permission denial handling)
  const stopPreviewStream = React.useCallback(() => {
    if (previewStreamRef.current) {
      for (const t of previewStreamRef.current.getTracks()) {
        t.stop();
      }
      previewStreamRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (phase !== "prejoin" && phase !== "waiting") {
      stopPreviewStream();
      return;
    }
    let cancelled = false;

    async function initMedia() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setMediaPermissionNote(
          "Camera/microphone preview is unavailable in this browser. You can still join in listen-only mode.",
        );
        setCamEnabled(false);
        setMicEnabled(false);
        return;
      }

      try {
        stopPreviewStream();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: camEnabled
            ? selectedCam
              ? { deviceId: { ideal: selectedCam } }
              : true
            : false,
          audio: micEnabled
            ? selectedMic
              ? { deviceId: { ideal: selectedMic } }
              : true
            : false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewStreamRef.current = stream;
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
        }
        setMediaPermissionNote(null);

        const devices = await navigator.mediaDevices.enumerateDevices();
        setAudioInputs(devices.filter((d) => d.kind === "audioinput"));
        setVideoInputs(devices.filter((d) => d.kind === "videoinput"));
        setAudioOutputs(devices.filter((d) => d.kind === "audiooutput"));
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setMediaPermissionNote(
            "Camera/mic permission was denied. Allow access in your browser bar or continue in listen-only mode.",
          );
        } else {
          setMediaPermissionNote(
            "No camera or microphone detected. You can still join the room in listen-only mode.",
          );
        }
        setCamEnabled(false);
        setMicEnabled(false);
      }
    }

    initMedia();
    return () => {
      cancelled = true;
    };
  }, [phase, camEnabled, micEnabled, selectedCam, selectedMic, stopPreviewStream]);

  // Clean up LiveKit room on unmount
  React.useEffect(() => {
    return () => {
      stopPreviewStream();
      roomRef.current?.disconnect();
    };
  }, [stopPreviewStream]);

  // Call elapsed timer & recording timer
  React.useEffect(() => {
    if (phase !== "incall") return;
    const id = window.setInterval(() => {
      setCallElapsedSec((s) => s + 1);
      if (recordingActive) {
        setRecElapsedSec((r) => r + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, recordingActive]);

  // Sync participant tiles from LiveKit Room instance
  const syncTilesFromLiveKit = React.useCallback((room: Room) => {
    const allParticipants: Participant[] = [
      room.localParticipant,
      ...Array.from(room.remoteParticipants.values()),
    ];

    const nextTiles: ParticipantTileData[] = allParticipants.map((p) => {
      const camPub = p.getTrackPublication(Track.Source.Camera);
      const screenPub = p.getTrackPublication(Track.Source.ScreenShare);
      const micPub = p.getTrackPublication(Track.Source.Microphone);
      let roleIsHost = false;
      try {
        const meta = p.metadata ? (JSON.parse(p.metadata) as { role?: string }) : {};
        roleIsHost = meta.role === "HOST";
      } catch {
        // ignore
      }
      return {
        identity: p.identity,
        name: p.name || p.identity,
        isLocal: p.identity === room.localParticipant.identity,
        isHost: roleIsHost,
        isSpeaking: p.isSpeaking,
        isMuted: micPub ? micPub.isMuted : true,
        videoTrack: camPub && !camPub.isMuted ? (camPub.track ?? null) : null,
        screenTrack: screenPub ? (screenPub.track ?? null) : null,
      };
    });

    const audioTracks: RemoteTrack[] = [];
    for (const remote of room.remoteParticipants.values()) {
      for (const pub of remote.trackPublications.values()) {
        if (pub.track && pub.track.kind === Track.Kind.Audio) {
          audioTracks.push(pub.track);
        }
      }
    }

    setTiles(nextTiles);
    setRemoteAudioTracks(audioTracks);
  }, []);

  // Refresh persistent chat messages from Postgres
  const refreshMessages = React.useCallback(async () => {
    const qs = guestToken ? `?guestToken=${encodeURIComponent(guestToken)}` : "";
    const res = await fetch(
      `/api/rooms/${encodeURIComponent(initialData.booking.id)}/messages${qs}`,
    );
    if (!res.ok) return;
    const data = (await res.json()) as { messages?: RoomBootstrapClientData["messages"] };
    if (data.messages) {
      setMessages((prev) => {
        if (data.messages!.length > prev.length && sidePanel !== "chat") {
          setUnreadChat((u) => u + (data.messages!.length - prev.length));
        }
        return data.messages!;
      });
    }
  }, [initialData.booking.id, guestToken, sidePanel]);

  // Helper to broadcast reliable JSON events over LiveKit DataChannel
  const broadcastRoomEvent = React.useCallback((payload: Record<string, unknown>) => {
    const room = roomRef.current;
    if (!room) return;
    try {
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      room.localParticipant.publishData(bytes, { reliable: true });
    } catch {
      // ignore data publish errors in fallback mode
    }
  }, []);

  // Connect to LiveKit (or graceful local preview fallback if LiveKit creds aren't configured)
  const connectIntoCall = React.useCallback(
    async (tokenResponse: {
      mode: "livekit" | "local_preview";
      token: string | null;
      wsUrl: string | null;
      identity: string;
    }) => {
      stopPreviewStream();
      setLocalIdentity(tokenResponse.identity);
      setConnectionMode(tokenResponse.mode);

      const hasWebRtc =
        typeof window !== "undefined" && typeof window.RTCPeerConnection === "function";

      if (
        !hasWebRtc ||
        tokenResponse.mode === "local_preview" ||
        !tokenResponse.token ||
        !tokenResponse.wsUrl
      ) {
        if (!hasWebRtc) {
          setConnectionMode("local_preview");
          toast({
            tone: "warning",
            title: "Joined in browser compatibility mode",
            description:
              "LiveKit WebRTC audio/video is unavailable in this browser; chat, lobby, and room controls remain active.",
          });
        }
        setTiles([
          {
            identity: tokenResponse.identity,
            name: displayName || initialData.caller.displayName,
            isLocal: true,
            isHost,
            isSpeaking: false,
            isMuted: !micEnabled,
            videoTrack: null,
            screenTrack: null,
          },
        ]);
        setPhase("incall");
        return;
      }

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });
      roomRef.current = room;

      const onUpdate = () => syncTilesFromLiveKit(room);

      room.on(RoomEvent.ParticipantConnected, onUpdate);
      room.on(RoomEvent.ParticipantDisconnected, onUpdate);
      room.on(RoomEvent.TrackSubscribed, onUpdate);
      room.on(RoomEvent.TrackUnsubscribed, onUpdate);
      room.on(RoomEvent.LocalTrackPublished, onUpdate);
      room.on(RoomEvent.LocalTrackUnpublished, onUpdate);
      room.on(RoomEvent.TrackMuted, onUpdate);
      room.on(RoomEvent.TrackUnmuted, onUpdate);
      room.on(RoomEvent.ActiveSpeakersChanged, onUpdate);

      room.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
        if (participant.identity !== room.localParticipant.identity) return;
        if (quality === ConnectionQuality.Excellent) setConnQuality("excellent");
        else if (quality === ConnectionQuality.Good) setConnQuality("good");
        else setConnQuality("poor");
      });

      room.on(RoomEvent.Reconnecting, () => {
        setConnQuality("reconnecting");
        toast({ tone: "warning", title: "Connection interrupted — reconnecting…" });
      });

      room.on(RoomEvent.Reconnected, () => {
        setConnQuality("good");
        toast({ tone: "success", title: "Reconnected to meeting room" });
        refreshMessages();
        onUpdate();
      });

      room.on(RoomEvent.Disconnected, () => {
        setPhase("ended");
      });

      room.on(RoomEvent.DataReceived, (payload, participant) => {
        try {
          const msg = JSON.parse(new TextDecoder().decode(payload)) as {
            type?: string;
            emoji?: string;
            raised?: boolean;
            senderName?: string;
            active?: boolean;
            text?: string;
            speaker?: string;
            granted?: boolean;
          };
          const sender = msg.senderName || participant?.name || "Participant";
          if (msg.type === "reaction" && msg.emoji) {
            const id = `${Date.now()}-${Math.random()}`;
            setReactions((prev) => [...prev, { id, emoji: msg.emoji!, senderName: sender }]);
            setTimeout(() => {
              setReactions((prev) => prev.filter((r) => r.id !== id));
            }, 3200);
          } else if (msg.type === "raise_hand" && participant) {
            setRaisedHands((prev) => {
              const next = { ...prev };
              if (msg.raised) next[participant.identity] = sender;
              else delete next[participant.identity];
              return next;
            });
          } else if (msg.type === "recording_state") {
            setRecordingActive(Boolean(msg.active));
            if (msg.active) {
              toast({
                tone: "warning",
                title: "Recording started",
                description: "The host started recording this meeting.",
              });
            }
          } else if (msg.type === "chat_ping") {
            refreshMessages();
          } else if (msg.type === "caption" && typeof msg.text === "string") {
            const capId = `cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const capSpeaker =
              typeof msg.speaker === "string" ? msg.speaker : sender;
            setCaptionLines((prev) => [
              ...prev.slice(-14),
              { id: capId, speaker: capSpeaker, text: msg.text as string },
            ]);
          } else if (msg.type === "ai_consent") {
            setAiConsentGranted(Boolean(msg.granted));
          }
        } catch {
          // ignore malformed data messages
        }
      });

      try {
        await room.connect(tokenResponse.wsUrl, tokenResponse.token);
        // Unlock WebAudio on Mobile Safari right inside user gesture chain
        void room.startAudio().catch(() => {});

        // Enter the in-call UI immediately once connected so pending browser
        // camera/mic permission prompts never trap the user on the Pre-Join screen.
        syncTilesFromLiveKit(room);
        setPhase("incall");

        void (async () => {
          if (micEnabled) {
            await room.localParticipant
              .setMicrophoneEnabled(true, selectedMic ? { deviceId: selectedMic } : undefined)
              .catch(() => setMicEnabled(false));
          }
          if (camEnabled) {
            await room.localParticipant
              .setCameraEnabled(true, selectedCam ? { deviceId: selectedCam } : undefined)
              .catch(() => setCamEnabled(false));
          }
          if (selectedSpeaker && typeof room.switchActiveDevice === "function") {
            await room.switchActiveDevice("audiooutput", selectedSpeaker).catch(() => {});
          }

          // Apply LiveKit BackgroundBlur track processor if toggled on in Pre-Join
          if (blurEnabled) {
            const camTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)
              ?.track as LocalVideoTrack | undefined;
            if (camTrack) {
              import("@livekit/track-processors")
                .then(({ BackgroundBlur }) => camTrack.setProcessor(BackgroundBlur(10)))
                .catch(() => {});
            }
          }

          syncTilesFromLiveKit(room);
        })();
      } catch (err) {
        room.disconnect();
        roomRef.current = null;
        setRoomError(
          err instanceof Error
            ? `Could not connect to LiveKit media server: ${err.message}`
            : "Could not connect to LiveKit media server.",
        );
      }
    },
    [
      stopPreviewStream,
      displayName,
      initialData.caller.displayName,
      isHost,
      micEnabled,
      camEnabled,
      selectedMic,
      selectedCam,
      selectedSpeaker,
      blurEnabled,
      syncTilesFromLiveKit,
      toast,
      refreshMessages,
    ],
  );

  // Request token & join (Host joins immediately; Guest requests lobby admission first)
  const handleJoinClick = async () => {
    setJoining(true);
    setRoomError(null);
    try {
      if (!isHost) {
        // Guest enters waiting room / lobby first
        const lobbyRes = await fetch(
          `/api/rooms/${encodeURIComponent(initialData.booking.id)}/lobby`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              guestToken,
              guestSessionId: guestSessionIdRef.current,
              displayName: displayName.trim() || initialData.caller.displayName,
            }),
          },
        );
        const lobbyData = (await lobbyRes.json()) as {
          error?: string;
          entry?: { status: string };
        };
        if (!lobbyRes.ok) {
          setRoomError(lobbyData.error ?? "Could not join waiting room.");
          return;
        }
        if (lobbyData.entry?.status === "DENIED") {
          setPhase("denied");
          return;
        }
        if (lobbyData.entry?.status !== "ADMITTED") {
          setPhase("waiting");
          return;
        }
      }

      // Mint 15-minute LiveKit token
      const tokenRes = await fetch(
        `/api/rooms/${encodeURIComponent(initialData.booking.id)}/token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guestToken,
            guestSessionId: guestSessionIdRef.current,
            displayName: displayName.trim() || initialData.caller.displayName,
            hostOverrideEarly: hostEarlyOverride,
          }),
        },
      );
      const tokenData = (await tokenRes.json()) as {
        admitted?: boolean;
        lobbyStatus?: string;
        mode?: "livekit" | "local_preview";
        token?: string | null;
        wsUrl?: string | null;
        identity?: string;
        error?: string;
      };
      if (!tokenRes.ok) {
        setRoomError(tokenData.error ?? "Could not join room.");
        return;
      }
      if (!tokenData.admitted) {
        setPhase(tokenData.lobbyStatus === "DENIED" ? "denied" : "waiting");
        return;
      }

      await connectIntoCall({
        mode: tokenData.mode ?? "local_preview",
        token: tokenData.token ?? null,
        wsUrl: tokenData.wsUrl ?? null,
        identity: tokenData.identity ?? "local",
      });
    } finally {
      setJoining(false);
    }
  };

  // Guest waiting room poller (auto-enters call once Host clicks Admit!)
  React.useEffect(() => {
    if (phase !== "waiting") return;
    let active = true;

    const poll = async () => {
      if (!active) return;
      const qs = new URLSearchParams({
        guestSessionId: guestSessionIdRef.current,
        ...(guestToken ? { guestToken } : {}),
      });
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(initialData.booking.id)}/lobby?${qs.toString()}`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as { status?: string; bookingStatus?: string };
      if (data.bookingStatus === "COMPLETED" || data.bookingStatus === "CANCELLED") {
        setPhase("ended");
        return;
      }
      if (data.status === "DENIED") {
        setPhase("denied");
        return;
      }
      if (data.status === "ADMITTED") {
        const tokenRes = await fetch(
          `/api/rooms/${encodeURIComponent(initialData.booking.id)}/token`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              guestToken,
              guestSessionId: guestSessionIdRef.current,
              displayName: displayName.trim() || initialData.caller.displayName,
            }),
          },
        );
        const tokenData = (await tokenRes.json()) as {
          admitted?: boolean;
          mode?: "livekit" | "local_preview";
          token?: string | null;
          wsUrl?: string | null;
          identity?: string;
        };
        if (tokenRes.ok && tokenData.admitted) {
          await connectIntoCall({
            mode: tokenData.mode ?? "local_preview",
            token: tokenData.token ?? null,
            wsUrl: tokenData.wsUrl ?? null,
            identity: tokenData.identity ?? `guest-${guestSessionIdRef.current}`,
          });
        }
      }
    };

    const id = window.setInterval(poll, 2000);
    poll();
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [phase, guestToken, initialData.booking.id, displayName, initialData.caller.displayName, connectIntoCall]);

  // Host lobby queue poller + chat sync poller while in-call
  React.useEffect(() => {
    if (phase !== "incall") return;
    let active = true;

    const pollRoom = async () => {
      if (!active) return;
      await refreshMessages();

      if (isHost) {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(initialData.booking.id)}/lobby`,
        );
        if (res.ok) {
          const data = (await res.json()) as { entries?: LobbyItem[] };
          const entries = data.entries ?? [];
          setLobbyEntries(entries);
          for (const item of entries) {
            if (item.status === "WAITING" && !seenLobbyIdsRef.current.has(item.id)) {
              seenLobbyIdsRef.current.add(item.id);
              toast({
                tone: "live",
                title: `${item.guestName} is waiting in the lobby`,
                description: item.guestEmail,
                actions: [
                  {
                    label: "Admit",
                    variant: "primary",
                    onClick: () => handleLobbyDecision(item.id, "ADMIT"),
                  },
                  {
                    label: "Deny",
                    variant: "destructive",
                    onClick: () => handleLobbyDecision(item.id, "DENY"),
                  },
                ],
              });
            }
          }
        }
      }
    };

    const id = window.setInterval(pollRoom, 2500);
    pollRoom();
    return () => {
      active = false;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isHost, initialData.booking.id]);

  const handleLobbyDecision = async (entryId: string, decision: "ADMIT" | "DENY") => {
    const res = await fetch(
      `/api/rooms/${encodeURIComponent(initialData.booking.id)}/lobby/${encodeURIComponent(entryId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      },
    );
    if (res.ok) {
      setLobbyEntries((prev) =>
        prev.map((e) =>
          e.id === entryId
            ? { ...e, status: decision === "ADMIT" ? "ADMITTED" : "DENIED" }
            : e,
        ),
      );
      toast({
        tone: decision === "ADMIT" ? "success" : "warning",
        title: decision === "ADMIT" ? "Guest admitted to room" : "Guest declined",
      });
    } else {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      toast({
        tone: "danger",
        title: "Lobby action failed",
        description: errData.error ?? "Could not update lobby guest status.",
      });
    }
  };

  // In-call controls
  const toggleMic = async () => {
    const next = !micEnabled;
    setMicEnabled(next);
    if (roomRef.current) {
      await roomRef.current.localParticipant
        .setMicrophoneEnabled(next)
        .catch(() => setMicEnabled(!next));
      syncTilesFromLiveKit(roomRef.current);
    } else {
      setTiles((prev) =>
        prev.map((t) => (t.isLocal ? { ...t, isMuted: !next } : t)),
      );
    }
  };

  const toggleCam = async () => {
    const next = !camEnabled;
    setCamEnabled(next);
    if (roomRef.current) {
      await roomRef.current.localParticipant
        .setCameraEnabled(next)
        .catch(() => setCamEnabled(!next));
      syncTilesFromLiveKit(roomRef.current);
    }
  };

  const toggleBlur = async () => {
    const next = !blurEnabled;
    setBlurEnabled(next);
    const camTrack = roomRef.current?.localParticipant.getTrackPublication(
      Track.Source.Camera,
    )?.track as LocalVideoTrack | undefined;
    if (camTrack) {
      try {
        if (next) {
          const { BackgroundBlur } = await import("@livekit/track-processors");
          await camTrack.setProcessor(BackgroundBlur(10));
        } else {
          await camTrack.stopProcessor();
        }
      } catch {
        // Fallback CSS blur stays active gracefully
      }
    }
  };

  const toggleScreenShare = async () => {
    const next = !screenSharing;
    if (roomRef.current) {
      try {
        await roomRef.current.localParticipant.setScreenShareEnabled(next);
        setScreenSharing(next);
        if (next) setViewMode("speaker");
        syncTilesFromLiveKit(roomRef.current);
      } catch {
        toast({
          tone: "warning",
          title: "Screen share cancelled or unsupported",
        });
      }
    } else {
      setScreenSharing(next);
      toast({
        tone: "default",
        title: next ? "Screen share preview enabled" : "Screen share stopped",
      });
    }
  };

  const toggleRaiseHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    setRaisedHands((prev) => {
      const copy = { ...prev };
      if (next) copy[localIdentity || "local"] = displayName;
      else delete copy[localIdentity || "local"];
      return copy;
    });
    broadcastRoomEvent({
      type: "raise_hand",
      raised: next,
      senderName: displayName,
    });
  };

  const sendReaction = (emoji: string) => {
    setReactionPickerOpen(false);
    const id = `${Date.now()}-${Math.random()}`;
    setReactions((prev) => [...prev, { id, emoji, senderName: displayName }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 3200);
    broadcastRoomEvent({
      type: "reaction",
      emoji,
      senderName: displayName,
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() && !attachUrl.trim()) return;
    setSendingChat(true);
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(initialData.booking.id)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guestToken,
            senderName: displayName,
            body: chatText.trim(),
            attachmentUrl: attachUrl.trim() || undefined,
            attachmentName: attachName.trim() || undefined,
          }),
        },
      );
      const data = (await res.json()) as {
        message?: RoomBootstrapClientData["messages"][number];
        error?: string;
      };
      if (!res.ok || !data.message) {
        toast({ tone: "danger", title: data.error ?? "Failed to send message" });
        return;
      }
      setMessages((prev) => [...prev, data.message!]);
      setChatText("");
      setAttachUrl("");
      setAttachName("");
      setShowAttachFields(false);
      broadcastRoomEvent({ type: "chat_ping" });
    } finally {
      setSendingChat(false);
    }
  };

  const handleModerate = async (
    participantIdentity: string,
    action: "mute" | "remove",
  ) => {
    const res = await fetch(
      `/api/rooms/${encodeURIComponent(initialData.booking.id)}/participants`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantIdentity, action }),
      },
    );
    if (res.ok) {
      toast({
        tone: action === "mute" ? "default" : "warning",
        title: action === "mute" ? "Participant muted" : "Participant removed",
      });
    } else {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      toast({
        tone: "danger",
        title: action === "mute" ? "Could not mute participant" : "Could not remove participant",
        description: errData.error ?? "Participant may have already disconnected.",
      });
    }
  };

  // Toggle AI consent (Host only) + sync over LiveKit DataChannel
  const handleToggleAiConsent = async (granted: boolean) => {
    if (!isHost) return;
    setConsentBusy(true);
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(initialData.booking.id)}/consent`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ granted }),
        },
      );
      if (!res.ok) {
        toast({ tone: "danger", title: "Could not update AI consent" });
        return;
      }
      setAiConsentGranted(granted);
      if (!granted) {
        setCaptionsEnabled(false);
        speechRecRef.current?.stop();
        speechRecRef.current = null;
      }
      broadcastRoomEvent({ type: "ai_consent", granted });
      toast({
        tone: granted ? "success" : "default",
        title: granted
          ? "AI captions & notes consent active"
          : "AI consent paused",
      });
    } finally {
      setConsentBusy(false);
    }
  };

  // Toggle live captions (strictly gated on AI consent)
  const handleToggleCaptions = () => {
    if (!aiConsentGranted) {
      toast({
        tone: "warning",
        title: "AI consent required",
        description: isHost
          ? "Enable AI Consent in the AI Assist panel before starting live captions."
          : "The host must enable AI consent before live captions can run.",
      });
      if (isHost) setSidePanel("ai");
      return;
    }

    if (captionsEnabled) {
      setCaptionsEnabled(false);
      speechRecRef.current?.stop();
      speechRecRef.current = null;
      return;
    }

    setCaptionsEnabled(true);
    if (typeof window !== "undefined") {
      const SpeechRecCtor =
        (
          window as unknown as {
            SpeechRecognition?: new () => unknown;
            webkitSpeechRecognition?: new () => unknown;
          }
        ).SpeechRecognition ||
        (
          window as unknown as {
            webkitSpeechRecognition?: new () => unknown;
          }
        ).webkitSpeechRecognition;

      if (SpeechRecCtor) {
        try {
          const rec = new SpeechRecCtor() as {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult:
              | ((ev: {
                  results: ArrayLike<{
                    isFinal: boolean;
                    0: { transcript: string };
                  }>;
                }) => void)
              | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
          rec.continuous = true;
          rec.interimResults = false;
          rec.lang = "en-IN";
          rec.onresult = (ev) => {
            const last = ev.results[ev.results.length - 1];
            const transcript = last?.[0]?.transcript?.trim();
            if (transcript) {
              const speakerName = displayName || initialData.caller.displayName;
              const capId = `cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              setCaptionLines((prev) => [
                ...prev.slice(-14),
                { id: capId, speaker: speakerName, text: transcript },
              ]);
              broadcastRoomEvent({
                type: "caption",
                speaker: speakerName,
                text: transcript,
              });
            }
          };
          rec.onerror = () => {
            // SpeechRecognition may be unavailable in headless or unsupported browsers
          };
          rec.start();
          speechRecRef.current = rec;
        } catch {
          toast({
            tone: "default",
            title: "Browser speech captions unavailable",
            description: "Use the manual caption bar below to share live caption notes.",
          });
        }
      } else {
        toast({
          tone: "default",
          title: "Live speech recognition not supported in this browser",
          description: "Chrome/Edge support automatic captions; you can still type captions manually below.",
        });
      }
    }
  };

  const handleBroadcastManualCaption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiConsentGranted || !manualCaptionText.trim()) return;
    const text = manualCaptionText.trim();
    const speakerName = displayName || initialData.caller.displayName;
    const capId = `cap-${Date.now()}`;
    setCaptionLines((prev) => [
      ...prev.slice(-14),
      { id: capId, speaker: speakerName, text },
    ]);
    broadcastRoomEvent({ type: "caption", speaker: speakerName, text });
    setManualCaptionText("");
  };

  // Host-only Live AI Assist fetch (never rendered or callable by Guests)
  const handleRefreshAiAssist = async () => {
    if (!isHost) return;
    setAiAssistLoading(true);
    setAiAssistError(null);
    try {
      const recentLines = [
        ...captionLines.map((c) => `${c.speaker}: ${c.text}`),
        ...messages.slice(-10).map((m) => `${m.senderName}: ${m.body}`),
      ];
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(initialData.booking.id)}/ai-assist`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recentLines }),
        },
      );
      const data = (await res.json()) as {
        assist?: {
          rollingNotes: string[];
          suggestedQuestions: string[];
          sentiment: string;
        };
        error?: string;
      };
      if (!res.ok || !data.assist) {
        setAiAssistError(data.error ?? "Unable to refresh Live AI Assist.");
        return;
      }
      setAiAssistData(data.assist);
    } finally {
      setAiAssistLoading(false);
    }
  };

  const handleToggleRecording = async () => {
    if (!isHost) return;
    setRecBusy(true);
    try {
      if (!recordingActive) {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(initialData.booking.id)}/recording/start`,
          { method: "POST" },
        );
        const data = (await res.json()) as {
          recording?: { id: string };
          warning?: string | null;
          error?: string;
        };
        if (!res.ok || !data.recording) {
          toast({ tone: "danger", title: data.error ?? "Failed to start recording" });
          return;
        }
        setActiveRecordingId(data.recording.id);
        setRecordingActive(true);
        setRecElapsedSec(0);
        broadcastRoomEvent({ type: "recording_state", active: true });
        toast({
          tone: "warning",
          title: "Recording started",
          description:
            data.warning ?? "Consent notice displayed to all participants.",
        });
      } else {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(initialData.booking.id)}/recording/stop`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              recordingId: activeRecordingId ?? undefined,
              durationSec: recElapsedSec || 1,
            }),
          },
        );
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          storagePending?: boolean;
          notice?: string | null;
          recording?: {
            id: string;
            status: string;
            storageProvider: string;
            durationSec: number | null;
            startedAt: string;
            endedAt: string | null;
            transcriptStatus: string;
          };
        };
        if (!res.ok) {
          toast({
            tone: "danger",
            title: "Could not stop recording",
            description: data.error ?? "Please retry stopping the recording.",
          });
          return;
        }
        setRecordingActive(false);
        setActiveRecordingId(null);
        broadcastRoomEvent({ type: "recording_state", active: false });
        if (data.recording) {
          setSavedRecordings((prev) => [
            {
              ...data.recording!,
              downloadUrl: data.storagePending
                ? ""
                : `/api/recordings/${data.recording!.id}/download`,
            },
            ...prev,
          ]);
        }
        if (data.storagePending) {
          toast({
            tone: "warning",
            title: "Recording logged · cloud storage pending",
            description:
              data.notice ??
              "Cloud recording storage (S3) is pending setup. Session metadata was saved cleanly.",
          });
        } else {
          toast({
            tone: "success",
            title: "Recording saved to booking",
            description: "Linked on the booking Notes & AI MoM sheet.",
          });
        }
      }
    } finally {
      setRecBusy(false);
    }
  };

  const handleLeaveOrEnd = async (endForAll: boolean) => {
    roomRef.current?.disconnect();
    roomRef.current = null;
    await fetch(
      `/api/rooms/${encodeURIComponent(initialData.booking.id)}/session`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: endForAll ? "meeting_ended" : "participant_left",
          guestToken,
        }),
      },
    ).catch(() => {});
    setPhase("ended");
  };

  const handleCopyGuestLink = async () => {
    if (!initialData.guestJoinUrl) return;
    try {
      await navigator.clipboard.writeText(initialData.guestJoinUrl);
      setCopiedGuestLink(true);
      toast({ tone: "success", title: "Copied signed guest join link" });
      setTimeout(() => setCopiedGuestLink(false), 1800);
    } catch {
      toast({ tone: "warning", title: "Could not access clipboard" });
    }
  };

  const waitingLobby = lobbyEntries.filter((e) => e.status === "WAITING");
  const pinnedScreenTile = tiles.find((t) => Boolean(t.screenTrack));
  const activeSpeakerTile =
    pinnedScreenTile ?? tiles.find((t) => t.isSpeaking) ?? tiles[0];

  // ─── TOO EARLY / CANCELLED / ENDED SCREENS ─────────────────────────────────
  if (phase === "too_early" || phase === "closed" || phase === "denied" || phase === "ended") {
    return (
      <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
        <header className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandWordmark iconSize={24} />
          <Badge variant="code">{initialData.booking.subtitle}</Badge>
        </header>

        <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-10">
          <PageTransition className="w-full">
            <div className="surface-glass rounded-card border border-border-default p-6 text-center space-y-4">
              <span
                data-campaign={initialData.booking.colorId}
                className="camp-pill inline-flex rounded-pill px-2.5 py-0.5 text-[11px] font-medium"
              >
                {initialData.booking.title}
              </span>

              {phase === "too_early" && (
                <>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <Clock className="h-6 w-6" strokeWidth={1.5} />
                  </div>
                  <h1 className="text-xl font-semibold text-fg-primary">
                    Room opens 10 minutes before start
                  </h1>
                  <p className="text-xs text-fg-secondary">
                    Scheduled for{" "}
                    {formatInTimeZone(
                      new Date(initialData.booking.startAt),
                      initialData.booking.prospectTimezone,
                      "EEE, MMM d · h:mm a",
                    )}{" "}
                    ({initialData.booking.prospectTimezone})
                  </p>
                  <div className="font-mono text-2xl font-semibold text-accent tabular-nums">
                    {formatDuration(countdownSec)}
                  </div>
                  {isHost && (
                    <div className="pt-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          setHostEarlyOverride(true);
                          setPhase("prejoin");
                        }}
                      >
                        Open room early (Host)
                      </Button>
                    </div>
                  )}
                </>
              )}

              {phase === "denied" && (
                <>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
                    <ShieldAlert className="h-6 w-6" strokeWidth={1.5} />
                  </div>
                  <h1 className="text-xl font-semibold text-fg-primary">
                    Entry declined by host
                  </h1>
                  <p className="text-xs text-fg-secondary">
                    The host declined entry for this session. Contact {initialData.booking.hostName} if you think this was a mistake.
                  </p>
                </>
              )}

              {(phase === "closed" || phase === "ended") && (
                <>
                  <h1 className="text-xl font-semibold text-fg-primary">
                    {phase === "ended"
                      ? "You left the meeting"
                      : initialData.booking.status === "COMPLETED"
                        ? "This meeting has ended"
                        : "Meeting room closed"}
                  </h1>
                  <p className="text-xs text-fg-secondary">
                    {initialData.booking.hostName} &amp; {initialData.booking.prospectName}
                  </p>

                  {savedRecordings.length > 0 && isHost && (
                    <div className="space-y-2 rounded-control border border-border-subtle bg-surface/70 p-3 text-left">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-fg-secondary">
                        <Film className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                        Saved Recordings ({savedRecordings.length})
                      </div>
                      {savedRecordings.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-fg-secondary tabular-nums">
                            {r.durationSec ? `${r.durationSec}s` : r.status} · {r.storageProvider}
                          </span>
                          <a
                            href={r.downloadUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                          >
                            Open <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {isHost && (
                      <Button asChild size="sm" variant="secondary">
                        <Link href="/calendar">Back to Calendar</Link>
                      </Button>
                    )}
                    {isHost && (
                      <Button asChild size="sm" variant="ghost">
                        <Link href="/meetings">Meetings Hub</Link>
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </PageTransition>
        </main>

        <footer className="py-5 text-center text-[11px] text-fg-tertiary">
          DemandFlow Connect · One Platform. Every Meeting. Every Opportunity.
        </footer>
      </div>
    );
  }

  // ─── PRE-JOIN & WAITING ROOM SCREEN ────────────────────────────────────────
  if (phase === "prejoin" || phase === "waiting") {
    return (
      <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
        <header className="surface-glass-chrome sticky top-0 z-20 border-b border-border-default">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
            <BrandWordmark iconSize={24} />
            <div className="flex items-center gap-2">
              <Badge variant={isHost ? "accent" : "neutral"}>
                {isHost ? "Host" : "Guest"}
              </Badge>
              {isHost && initialData.guestJoinUrl && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 gap-1.5 text-xs"
                  onClick={handleCopyGuestLink}
                >
                  {copiedGuestLink ? (
                    <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.75} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  <span className="hidden sm:inline">Copy guest link</span>
                </Button>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-6 sm:px-6">
          <PageTransition className="w-full min-w-0">
            <div className="surface-card grid grid-cols-1 gap-6 rounded-card border border-border-subtle p-5 sm:p-6 lg:grid-cols-[1.25fr_1fr]">
              {/* Left: Camera Preview */}
              <div className="min-w-0 space-y-3">
                <div className="surface-neu-inset relative flex aspect-video items-center justify-center overflow-hidden rounded-card border border-border-subtle">
                  {camEnabled ? (
                    <video
                      ref={previewVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 pb-12 text-center">
                      <Avatar
                        name={displayName || initialData.caller.displayName}
                        colorId={((initialData.booking.hostAvatarColor % 12) || 1) as CampaignColorId}
                        size="lg"
                      />
                      <span className="text-xs text-fg-tertiary">Camera is off</span>
                    </div>
                  )}

                  {/* Quick preview controls */}
                  <div className="surface-glass absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-pill border border-border-default px-2.5 py-1.5">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant={micEnabled ? "secondary" : "destructive"}
                      aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}
                      onClick={() => setMicEnabled((m) => !m)}
                    >
                      {micEnabled ? (
                        <Mic className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <MicOff className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant={camEnabled ? "secondary" : "destructive"}
                      aria-label={camEnabled ? "Turn off camera" : "Turn on camera"}
                      onClick={() => setCamEnabled((c) => !c)}
                    >
                      {camEnabled ? (
                        <Video className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <VideoOff className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={blurEnabled ? "primary" : "secondary"}
                      className="h-8 gap-1 rounded-pill px-2.5 text-xs"
                      onClick={() => setBlurEnabled((b) => !b)}
                    >
                      <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Blur
                    </Button>
                  </div>
                </div>

                {mediaPermissionNote && (
                  <div className="flex items-start gap-2 rounded-control border border-warning-border bg-warning-soft px-3 py-2 text-xs text-warning">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{mediaPermissionNote}</span>
                  </div>
                )}

                {/* Device pickers */}
                <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
                  <select
                    aria-label="Microphone device"
                    value={selectedMic}
                    onChange={(e) => setSelectedMic(e.target.value)}
                    className="h-8 w-full min-w-0 max-w-full truncate rounded-control border border-border-default bg-surface px-2 text-xs text-fg-primary"
                  >
                    <option value="">Default microphone</option>
                    {audioInputs.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Microphone ${i + 1}`}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Camera device"
                    value={selectedCam}
                    onChange={(e) => setSelectedCam(e.target.value)}
                    className="h-8 w-full min-w-0 max-w-full truncate rounded-control border border-border-default bg-surface px-2 text-xs text-fg-primary"
                  >
                    <option value="">Default camera</option>
                    {videoInputs.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Camera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Speaker device"
                    value={selectedSpeaker}
                    onChange={(e) => setSelectedSpeaker(e.target.value)}
                    className="h-8 w-full min-w-0 max-w-full truncate rounded-control border border-border-default bg-surface px-2 text-xs text-fg-primary"
                  >
                    <option value="">Default speaker</option>
                    {audioOutputs.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Speaker ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Right: Join Form or Waiting Room */}
              <div className="flex min-w-0 flex-col justify-center space-y-4">
                <div>
                  <span
                    data-campaign={initialData.booking.colorId}
                    className="camp-pill inline-flex rounded-pill px-2.5 py-0.5 text-[11px] font-medium"
                  >
                    {initialData.booking.subtitle}
                  </span>
                  <h1 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-fg-primary">
                    {initialData.booking.title}
                  </h1>
                  <p className="mt-1 text-xs text-fg-secondary">
                    Host: {initialData.booking.hostName} · Guest: {initialData.booking.prospectName}
                  </p>
                </div>

                {roomError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-control border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{roomError}</span>
                  </div>
                )}

                {phase === "waiting" ? (
                  <div className="space-y-3 rounded-card border border-live-border/60 bg-live-soft/30 p-5 text-center">
                    <div className="mx-auto flex items-center justify-center gap-2 text-xs font-semibold text-live">
                      <LivePulseDot tone="live" />
                      Waiting room active
                    </div>
                    <h2 className="text-base font-semibold text-fg-primary">
                      Waiting for {initialData.booking.hostName} to admit you…
                    </h2>
                    <p className="text-xs text-fg-secondary">
                      You&apos;ll enter the video room automatically the moment the host clicks Admit.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-fg-secondary">
                        Your display name
                      </label>
                      <Input
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Enter your name"
                      />
                    </div>

                    {!initialData.livekitConfigured && isHost && (
                      <div className="rounded-control border border-border-subtle bg-subtle/50 px-3 py-2 text-[11px] text-fg-secondary">
                        LiveKit media credentials are pending setup — room controls, lobby, and chat are running in local preview mode.
                      </div>
                    )}

                    <Button
                      size="lg"
                      variant={isHost ? "primary" : "live"}
                      className="w-full gap-2"
                      loading={joining}
                      onClick={handleJoinClick}
                    >
                      <Video className="h-4 w-4" strokeWidth={1.75} />
                      {isHost ? "Join as Host" : "Request to join"}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </PageTransition>
        </main>
      </div>
    );
  }

  // ─── IN-CALL STAGE ─────────────────────────────────────────────────────────
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-canvas text-fg-primary">
      <RemoteAudioRenderer tracks={remoteAudioTracks} />

      {/* Top Telemetry Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface/90 px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark size={26} />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-fg-primary sm:text-sm">
              {initialData.booking.title}
            </div>
            <div className="hidden text-[11px] text-fg-tertiary sm:block">
              {initialData.booking.subtitle} · {formatDuration(callElapsedSec)}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Cyan Live Connection Quality Telemetry Pill */}
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-live-border bg-live-soft px-2.5 py-1 text-[11px] font-medium text-live">
            <LivePulseDot tone="live" />
            <Wifi className="h-3 w-3" strokeWidth={1.75} />
            <span className="hidden sm:inline capitalize">
              {connectionMode === "local_preview" ? "Local preview" : connQuality}
            </span>
          </span>

          {/* Pulsing Crimson REC indicator */}
          {recordingActive && (
            <StatusPill status="recording" label={`REC ${formatDuration(recElapsedSec)}`} />
          )}

          {/* Host Lobby Waiting Chip */}
          {isHost && waitingLobby.length > 0 && (
            <Button
              size="sm"
              variant="live"
              className="h-7 gap-1.5 px-2.5 text-xs"
              onClick={() => setSidePanel("people")}
            >
              <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{waitingLobby.length} waiting</span>
            </Button>
          )}

          {/* Grid / Speaker Switcher */}
          <Button
            size="sm"
            variant="secondary"
            className="hidden h-7 gap-1 px-2 text-xs sm:inline-flex"
            onClick={() => setViewMode((v) => (v === "grid" ? "speaker" : "grid"))}
          >
            <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.5} />
            {viewMode === "grid" ? "Speaker" : "Grid"}
          </Button>

          {isHost && initialData.guestJoinUrl && (
            <Button
              size="sm"
              variant="ghost"
              className="hidden h-7 gap-1 px-2 text-xs md:inline-flex"
              onClick={handleCopyGuestLink}
            >
              {copiedGuestLink ? (
                <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.75} />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              Guest link
            </Button>
          )}
        </div>
      </header>

      {/* Recording Consent Notice (visible to ALL participants whenever recording is active) */}
      {recordingActive && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-danger-border bg-danger-soft px-4 py-2 text-xs text-danger"
        >
          <div className="flex items-center gap-2">
            <Disc className="h-4 w-4 shrink-0 animate-pulse" strokeWidth={2} />
            <span>
              <strong>Recording in progress:</strong> This meeting is being recorded by the host. By remaining in this call, you consent to recording.
            </span>
          </div>
          {!isHost && (
            <Button
              size="sm"
              variant="destructive"
              className="h-7 text-xs"
              onClick={() => handleLeaveOrEnd(false)}
            >
              Leave call
            </Button>
          )}
        </div>
      )}

      {/* Main Stage + Optional Side Panel */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Video Stage */}
        <div className="relative flex min-w-0 flex-1 flex-col p-3 sm:p-4">
          {/* Floating Animated Reactions Overlay */}
          {reactions.length > 0 && (
            <div className="pointer-events-none absolute right-4 bottom-24 z-30 flex flex-col items-end gap-1.5">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  className="surface-glass inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-sm"
                >
                  <span>{r.emoji}</span>
                  <span className="text-[11px] text-fg-secondary">{r.senderName}</span>
                </div>
              ))}
            </div>
          )}

          {/* Grid vs Speaker Layout */}
          {viewMode === "speaker" && activeSpeakerTile ? (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-card border border-live-border bg-muted/60">
                {activeSpeakerTile.screenTrack ? (
                  <VideoTrackRenderer track={activeSpeakerTile.screenTrack} muted />
                ) : activeSpeakerTile.videoTrack ? (
                  <VideoTrackRenderer
                    track={activeSpeakerTile.videoTrack}
                    muted={activeSpeakerTile.isLocal}
                    blurCss={activeSpeakerTile.isLocal && blurEnabled}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Avatar name={activeSpeakerTile.name} colorId={1} size="lg" />
                    <span className="text-sm font-medium">{activeSpeakerTile.name}</span>
                  </div>
                )}
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-pill bg-canvas/80 px-2.5 py-1 text-xs text-fg-primary backdrop-blur-sm">
                  {activeSpeakerTile.isSpeaking && <LivePulseDot tone="live" />}
                  {activeSpeakerTile.name}
                  {activeSpeakerTile.isHost ? " (Host)" : ""}
                </span>
              </div>

              {tiles.length > 1 && (
                <div className="flex h-28 shrink-0 gap-2 overflow-x-auto">
                  {tiles
                    .filter((t) => t.identity !== activeSpeakerTile.identity)
                    .map((tile) => (
                      <div
                        key={tile.identity}
                        className="relative flex w-44 shrink-0 items-center justify-center overflow-hidden rounded-control border border-border-subtle bg-muted/50"
                      >
                        {tile.videoTrack ? (
                          <VideoTrackRenderer
                            track={tile.videoTrack}
                            muted={tile.isLocal}
                          />
                        ) : (
                          <Avatar name={tile.name} colorId={2} size="sm" />
                        )}
                        <span className="absolute bottom-1.5 left-1.5 rounded-pill bg-canvas/80 px-2 py-0.5 text-[10px] text-fg-primary">
                          {tile.name}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <div
              className={cn(
                "grid min-h-0 flex-1 gap-3",
                tiles.length <= 1
                  ? "grid-cols-1"
                  : "grid-cols-1 sm:grid-cols-2",
              )}
            >
              {tiles.map((tile) => {
                const isRaised = Boolean(raisedHands[tile.identity]);
                return (
                  <div
                    key={tile.identity}
                    className={cn(
                      "relative flex min-h-[200px] items-center justify-center overflow-hidden rounded-card border bg-muted/55 transition-shadow",
                      tile.isSpeaking
                        ? "border-accent ring-2 ring-accent/35"
                        : "border-border-subtle",
                    )}
                  >
                    {tile.videoTrack ? (
                      <VideoTrackRenderer
                        track={tile.videoTrack}
                        muted={tile.isLocal}
                        blurCss={false}
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 pb-12 text-center">
                        <Avatar
                          name={tile.name}
                          colorId={tile.isHost ? 1 : 3}
                          size="lg"
                        />
                        <div className="text-sm font-medium text-fg-primary">
                          {tile.name}
                        </div>
                        <div className="text-xs text-fg-tertiary">
                          {tile.isHost ? "Host" : "Guest"}
                        </div>
                      </div>
                    )}

                    {isRaised && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-pill bg-warning-soft px-2.5 py-1 text-xs font-medium text-warning">
                        <Hand className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Hand raised
                      </span>
                    )}

                    <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-pill bg-canvas/80 px-2.5 py-1 text-xs text-fg-primary backdrop-blur-sm">
                      {tile.isSpeaking && <LivePulseDot tone="live" />}
                      {tile.isMuted && (
                        <MicOff className="h-3 w-3 text-danger" strokeWidth={1.75} />
                      )}
                      <span>
                        {tile.name}
                        {tile.isLocal ? " (You)" : ""}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Live Captions Bar (consent-gated) */}
          {(captionsEnabled || captionLines.length > 0) && aiConsentGranted && (
            <div className="mx-auto mt-2 w-full max-w-2xl rounded-control border border-border-default bg-canvas/85 px-3.5 py-2 text-xs backdrop-blur-md">
              <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-fg-tertiary">
                <span className="flex items-center gap-1.5">
                  <Captions className="h-3 w-3 text-live" />
                  Live Captions (EN + HI/Hinglish)
                </span>
                <span>{captionsEnabled ? "Listening" : "Paused"}</span>
              </div>
              <div className="mt-1 text-fg-primary">
                {captionLines.length > 0 ? (
                  <>
                    <span className="font-semibold text-accent">
                      {captionLines[captionLines.length - 1]?.speaker}:
                    </span>{" "}
                    <span>{captionLines[captionLines.length - 1]?.text}</span>
                  </>
                ) : (
                  <span className="text-fg-tertiary">
                    Listening for speech — captions stream live to participants…
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Floating Glass Control Dock */}
          <div className="mt-3 flex shrink-0 justify-center">
            <div className="surface-glass relative flex flex-wrap items-center justify-center gap-1.5 rounded-pill border border-border-default px-3 py-2 sm:gap-2">
              <Button
                type="button"
                size="icon-sm"
                variant={micEnabled ? "secondary" : "destructive"}
                aria-label={micEnabled ? "Mute mic" : "Unmute mic"}
                onClick={toggleMic}
              >
                {micEnabled ? (
                  <Mic className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <MicOff className="h-4 w-4" strokeWidth={1.5} />
                )}
              </Button>

              <Button
                type="button"
                size="icon-sm"
                variant={camEnabled ? "secondary" : "destructive"}
                aria-label={camEnabled ? "Turn off camera" : "Turn on camera"}
                onClick={toggleCam}
              >
                {camEnabled ? (
                  <Video className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <VideoOff className="h-4 w-4" strokeWidth={1.5} />
                )}
              </Button>

              <Button
                type="button"
                size="icon-sm"
                variant={blurEnabled ? "primary" : "secondary"}
                aria-label="Toggle background blur"
                onClick={toggleBlur}
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.5} />
              </Button>

              <Button
                type="button"
                size="icon-sm"
                variant={screenSharing ? "live" : "secondary"}
                aria-label="Toggle screen share"
                onClick={toggleScreenShare}
              >
                <MonitorUp className="h-4 w-4" strokeWidth={1.5} />
              </Button>

              <Button
                type="button"
                size="icon-sm"
                variant={handRaised ? "primary" : "secondary"}
                aria-label="Raise hand"
                onClick={toggleRaiseHand}
              >
                <Hand className="h-4 w-4" strokeWidth={1.5} />
              </Button>

              {/* Reactions Popover Trigger */}
              <div className="relative">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="secondary"
                  aria-label="Send reaction"
                  onClick={() => setReactionPickerOpen((o) => !o)}
                >
                  <Smile className="h-4 w-4" strokeWidth={1.5} />
                </Button>
                {reactionPickerOpen && (
                  <div className="surface-glass absolute bottom-12 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-pill px-2 py-1">
                    {REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => sendReaction(emoji)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-base transition-transform hover:scale-125 hover:bg-subtle cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <Button
                type="button"
                size="icon-sm"
                variant={sidePanel === "chat" ? "primary" : "secondary"}
                aria-label="Toggle chat"
                className="relative"
                onClick={() => {
                  setSidePanel((p) => (p === "chat" ? "none" : "chat"));
                  setUnreadChat(0);
                }}
              >
                <MessageSquare className="h-4 w-4" strokeWidth={1.5} />
                {unreadChat > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground">
                    {unreadChat}
                  </span>
                )}
              </Button>

              <Button
                type="button"
                size="icon-sm"
                variant={sidePanel === "people" ? "primary" : "secondary"}
                aria-label="Participants and lobby"
                className="relative"
                onClick={() =>
                  setSidePanel((p) => (p === "people" ? "none" : "people"))
                }
              >
                <Users className="h-4 w-4" strokeWidth={1.5} />
                {isHost && waitingLobby.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-live px-1 text-[9px] font-bold text-canvas">
                    {waitingLobby.length}
                  </span>
                )}
              </Button>

              <Button
                type="button"
                size="icon-sm"
                variant={captionsEnabled ? "live" : "secondary"}
                aria-label="Toggle live captions"
                onClick={handleToggleCaptions}
              >
                <Captions className="h-4 w-4" strokeWidth={1.5} />
              </Button>

              {/* Host-only Live AI Assist Trigger — NEVER shown to Guests */}
              {isHost && (
                <Button
                  type="button"
                  size="sm"
                  variant={sidePanel === "ai" ? "primary" : "secondary"}
                  aria-label="Toggle Host AI Assist"
                  className="h-8 gap-1.5 rounded-pill px-3 text-xs"
                  onClick={() =>
                    setSidePanel((p) => (p === "ai" ? "none" : "ai"))
                  }
                >
                  <Bot className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>AI Assist</span>
                </Button>
              )}

              {/* Host-only Record Button */}
              {isHost && (
                <Button
                  type="button"
                  size="sm"
                  variant={recordingActive ? "destructive" : "secondary"}
                  loading={recBusy}
                  className="h-8 gap-1.5 rounded-pill px-3 text-xs"
                  onClick={handleToggleRecording}
                >
                  {recordingActive ? (
                    <>
                      <Square className="h-3 w-3 fill-current" />
                      Stop REC
                    </>
                  ) : (
                    <>
                      <Disc className="h-3.5 w-3.5 text-danger" strokeWidth={2} />
                      Record
                    </>
                  )}
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="h-8 gap-1.5 rounded-pill px-3 text-xs"
                onClick={() => handleLeaveOrEnd(isHost)}
              >
                <PhoneOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{isHost ? "End" : "Leave"}</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Right Side Panel: Persistent Chat or Participants / Lobby */}
        {sidePanel !== "none" && (
          <aside className="fixed inset-y-14 right-0 z-40 flex w-full flex-col border-l border-border-subtle bg-surface sm:static sm:inset-auto sm:w-80 lg:w-96">
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSidePanel("chat");
                    setUnreadChat(0);
                  }}
                  className={cn(
                    "rounded-control px-2.5 py-1 text-xs font-medium cursor-pointer",
                    sidePanel === "chat"
                      ? "bg-accent-soft text-fg-primary"
                      : "text-fg-tertiary hover:text-fg-primary",
                  )}
                >
                  Chat ({messages.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSidePanel("people")}
                  className={cn(
                    "rounded-control px-2.5 py-1 text-xs font-medium cursor-pointer",
                    sidePanel === "people"
                      ? "bg-accent-soft text-fg-primary"
                      : "text-fg-tertiary hover:text-fg-primary",
                  )}
                >
                  People ({tiles.length})
                  {isHost && waitingLobby.length > 0 ? ` · ${waitingLobby.length}` : ""}
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => setSidePanel("ai")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-control px-2.5 py-1 text-xs font-medium cursor-pointer",
                      sidePanel === "ai"
                        ? "bg-accent-soft text-fg-primary"
                        : "text-fg-tertiary hover:text-fg-primary",
                    )}
                  >
                    <Bot className="h-3 w-3" />
                    AI
                  </button>
                )}
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Close side panel"
                onClick={() => setSidePanel("none")}
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>

            {sidePanel === "ai" && isHost ? (
              <div className="flex flex-1 flex-col overflow-y-auto p-4 space-y-4">
                <div className="rounded-control border border-accent/35 bg-accent-soft/25 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg-primary">
                      <Bot className="h-3.5 w-3.5 text-accent" />
                      Live AI Sales Copilot
                    </span>
                    <Badge variant="accent" className="text-[10px]">
                      Host-only
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-fg-secondary">
                    Private rolling notes &amp; suggested questions. Never visible
                    to guests.
                  </p>
                </div>

                {/* Consent Toggle */}
                <div
                  className={cn(
                    "rounded-control border p-3 text-xs",
                    aiConsentGranted
                      ? "border-success/35 bg-success-soft/20"
                      : "border-warning/40 bg-warning-soft/25",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-fg-primary">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {aiConsentGranted ? "AI Consent Active" : "Consent Required"}
                    </span>
                    <Button
                      size="sm"
                      variant={aiConsentGranted ? "ghost" : "primary"}
                      disabled={consentBusy}
                      className="h-7 text-[11px]"
                      onClick={() => handleToggleAiConsent(!aiConsentGranted)}
                    >
                      {aiConsentGranted ? "Disable" : "Grant Consent"}
                    </Button>
                  </div>
                  <p className="mt-1 text-[11px] text-fg-secondary">
                    Required before live captions, transcription, or AI Assist
                    process call context.
                  </p>
                </div>

                {aiConsentGranted && (
                  <>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        className="flex-1"
                        disabled={aiAssistLoading}
                        onClick={handleRefreshAiAssist}
                      >
                        {aiAssistLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        Refresh Live Notes &amp; Questions
                      </Button>
                    </div>

                    {aiAssistError && (
                      <div className="rounded-control border border-danger/40 bg-danger-soft/50 p-2.5 text-xs text-danger">
                        {aiAssistError}
                      </div>
                    )}

                    {aiAssistData ? (
                      <div className="space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-tertiary">
                            Rolling Notes
                          </span>
                          <Badge variant="success" className="text-[10px]">
                            {aiAssistData.sentiment}
                          </Badge>
                        </div>
                        <ul className="list-disc space-y-1.5 pl-4 text-fg-secondary">
                          {aiAssistData.rollingNotes.map((note, idx) => (
                            <li key={`rn-${idx}`}>{note}</li>
                          ))}
                        </ul>

                        <div className="border-t border-border-subtle pt-3">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-tertiary">
                            Suggested Next Questions
                          </div>
                          <div className="mt-2 space-y-2">
                            {aiAssistData.suggestedQuestions.map((q, idx) => (
                              <div
                                key={`sq-${idx}`}
                                className="rounded-control border border-border-subtle bg-canvas/70 p-2.5 text-xs text-fg-primary"
                              >
                                {q}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-fg-tertiary">
                        Click &ldquo;Refresh Live Notes &amp; Questions&rdquo; to
                        analyze live captions and chat for real-time coaching.
                      </p>
                    )}

                    {/* Quick Caption Note Broadcast */}
                    <form
                      onSubmit={handleBroadcastManualCaption}
                      className="space-y-1.5 border-t border-border-subtle pt-3"
                    >
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-fg-tertiary">
                        Capture / Stream Caption Line
                      </label>
                      <div className="flex gap-1.5">
                        <Input
                          value={manualCaptionText}
                          onChange={(e) => setManualCaptionText(e.target.value)}
                          placeholder="Add live caption note..."
                          className="h-8 flex-1 text-xs"
                        />
                        <Button
                          type="submit"
                          size="icon-sm"
                          variant="secondary"
                          aria-label="Broadcast caption"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            ) : sidePanel === "chat" ? (
              <>
                <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
                  {messages.length === 0 ? (
                    <p className="py-8 text-center text-xs text-fg-tertiary">
                      Messages and file links are saved to this booking&apos;s permanent history.
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-control border border-border-subtle bg-canvas/60 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-fg-primary">
                            {m.senderName}
                            {m.senderRole === "HOST" ? " (Host)" : ""}
                          </span>
                          <span className="font-mono text-[10px] text-fg-tertiary tabular-nums">
                            {formatInTimeZone(
                              new Date(m.createdAt),
                              initialData.booking.prospectTimezone,
                              "HH:mm",
                            )}
                          </span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-fg-secondary">
                          {m.body}
                        </p>
                        {m.attachmentUrl && (
                          <a
                            href={m.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-surface px-2 py-0.5 text-[11px] font-medium text-accent hover:underline"
                          >
                            <Link2 className="h-3 w-3" strokeWidth={1.5} />
                            {m.attachmentName || "Shared link"}
                          </a>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleSendMessage}
                  className="space-y-2 border-t border-border-subtle p-3"
                >
                  {showAttachFields && (
                    <div className="space-y-1.5 rounded-control border border-border-subtle bg-canvas/60 p-2">
                      <Input
                        type="url"
                        value={attachUrl}
                        onChange={(e) => setAttachUrl(e.target.value)}
                        placeholder="https://example.com/proposal.pdf"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={attachName}
                        onChange={(e) => setAttachName(e.target.value)}
                        placeholder="Link label (optional)"
                        className="h-8 text-xs"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant={showAttachFields ? "primary" : "ghost"}
                      aria-label="Attach file link"
                      onClick={() => setShowAttachFields((s) => !s)}
                    >
                      <Link2 className="h-4 w-4" strokeWidth={1.5} />
                    </Button>
                    <Input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Write a message…"
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="submit"
                      size="icon-sm"
                      loading={sendingChat}
                      aria-label="Send message"
                    >
                      <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {/* Waiting Room Queue (Host only) */}
                {isHost && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                      Waiting Room ({waitingLobby.length})
                    </div>
                    {waitingLobby.length === 0 ? (
                      <p className="text-xs text-fg-tertiary">
                        No guests currently waiting.
                      </p>
                    ) : (
                      waitingLobby.map((entry) => (
                        <div
                          key={entry.id}
                          className="space-y-2 rounded-control border border-live-border/60 bg-live-soft/30 p-3 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-fg-primary">
                              {entry.guestName}
                            </div>
                            <div className="text-[11px] text-fg-tertiary">
                              {entry.guestEmail}
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              className="h-7 flex-1 text-xs"
                              onClick={() => handleLobbyDecision(entry.id, "ADMIT")}
                            >
                              Admit
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              className="h-7 flex-1 text-xs"
                              onClick={() => handleLobbyDecision(entry.id, "DENY")}
                            >
                              Deny
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Active Participants with Host Moderation Controls */}
                <div className="space-y-2">
                  <div className="text-[10px] font-semibold tracking-wider text-fg-tertiary uppercase">
                    In Call ({tiles.length})
                  </div>
                  {tiles.map((tile) => (
                    <div
                      key={tile.identity}
                      className="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-canvas/60 px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Avatar name={tile.name} colorId={tile.isHost ? 1 : 3} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-fg-primary">
                            {tile.name}
                            {tile.isLocal ? " (You)" : ""}
                          </div>
                          <div className="text-[10px] text-fg-tertiary">
                            {tile.isHost ? "Host" : "Guest"}
                          </div>
                        </div>
                      </div>

                      {isHost && !tile.isLocal && (
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Mute ${tile.name}`}
                            onClick={() => handleModerate(tile.identity, "mute")}
                          >
                            <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Remove ${tile.name}`}
                            onClick={() => handleModerate(tile.identity, "remove")}
                          >
                            <UserMinus className="h-3.5 w-3.5 text-danger" strokeWidth={1.5} />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
