import { useEffect, useMemo, useRef, useState } from "react";
import { useDarkMode } from "../contexts/DarkModeContext";
import { useVideoRoom } from "../hooks/useVideoRoom";

const REACTIONS = ["👏", "🔥", "🎉", "👍", "😂", "❤️"];

const createInitialMessages = (displayName) => [
  {
    id: "welcome",
    author: "System",
    text: `${displayName || "Guest"} joined the room`,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  },
];

export default function ModernVideoRoom({ roomId, displayName, onStatusChange }) {
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const {
    connectionStatus,
    diagnostics,
    iceTransportMode,
    mediaError,
    localVideoRef,
    remotePeers,
    muted,
    cameraOff,
    recording,
    toggleMute,
    toggleCamera,
    shareScreen,
    startRecording,
    stopRecording,
    leave,
  } = useVideoRoom({
    roomId,
    displayName,
    onStatusChange,
  });

  const [messages, setMessages] = useState(() => createInitialMessages(displayName));
  const [messageDraft, setMessageDraft] = useState("");
  const [showChat, setShowChat] = useState(true);
  const [showParticipants, setShowParticipants] = useState(true);
  const [reactionToasts, setReactionToasts] = useState([]);
  const [joinLeaveNotices, setJoinLeaveNotices] = useState([]);
  const [copied, setCopied] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const chatScrollRef = useRef(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const currentStream = localVideoRef.current?.srcObject || null;
      setLocalStream(currentStream);
    }, 500);

    return () => window.clearInterval(timer);
  }, [localVideoRef]);

  useEffect(() => {
    setMessages((current) => {
      if (current.some((entry) => entry.id === `room-${roomId}`)) return current;
      return [
        ...current,
        {
          id: `room-${roomId}`,
          author: "System",
          text: `Invite others with room ID ${roomId}`,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ];
    });
  }, [roomId]);

  useEffect(() => {
    if (!chatScrollRef.current) return;
    chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
  }, [messages]);

  const previousPeerIdsRef = useRef([]);
  useEffect(() => {
    const previous = previousPeerIdsRef.current;
    const current = remotePeers.map((peer) => peer.socketId);

    const joinedPeers = remotePeers.filter((peer) => !previous.includes(peer.socketId));
    const leftPeerIds = previous.filter((peerId) => !current.includes(peerId));

    if (joinedPeers.length > 0) {
      setJoinLeaveNotices((items) => [
        ...items,
        ...joinedPeers.map((peer) => ({
          id: `join-${peer.socketId}-${Date.now()}`,
          text: `${peer.label || "Participant"} joined`,
        })),
      ]);
    }

    if (leftPeerIds.length > 0) {
      setJoinLeaveNotices((items) => [
        ...items,
        ...leftPeerIds.map((peerId) => ({
          id: `left-${peerId}-${Date.now()}`,
          text: `${peerId} left`,
        })),
      ]);
    }

    previousPeerIdsRef.current = current;
  }, [remotePeers]);

  useEffect(() => {
    if (joinLeaveNotices.length === 0) return;

    const timer = window.setTimeout(() => {
      setJoinLeaveNotices((items) => items.slice(1));
    }, 2600);

    return () => window.clearTimeout(timer);
  }, [joinLeaveNotices]);

  useEffect(() => {
    if (reactionToasts.length === 0) return;

    const timer = window.setTimeout(() => {
      setReactionToasts((items) => items.slice(1));
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [reactionToasts]);

  const streamEntries = useMemo(() => {
    const items = [];

    if (localStream) {
      items.push({
        id: "local",
        stream: localStream,
      });
    }

    remotePeers.forEach((peer) => {
      items.push({
        id: peer.socketId,
        stream: peer.stream,
      });
    });

    return items;
  }, [localStream, remotePeers]);

  const activeSpeakerId = useActiveSpeaker(streamEntries);

  const participants = useMemo(
    () => [
      {
        id: "local",
        name: displayName || "You",
        avatar: initialsFromName(displayName || "You"),
        muted,
        cameraOff,
        isLocal: true,
      },
      ...remotePeers.map((peer) => ({
        id: peer.socketId,
        name: peer.label || peer.socketId,
        avatar: initialsFromName(peer.label || peer.socketId),
        muted: false,
        cameraOff: false,
        isLocal: false,
      })),
    ],
    [cameraOff, displayName, muted, remotePeers],
  );

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/video-room/${roomId}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSendMessage = () => {
    if (!messageDraft.trim()) return;

    const message = {
      id: `msg-${Date.now()}`,
      author: displayName || "You",
      text: messageDraft.trim(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((current) => [...current, message]);
    setMessageDraft("");

    // Placeholder: emit the message through your Socket.IO signaling client here.
    // socket.emit("room:chat-message", { roomId, text: message.text });
  };

  const handleReaction = (emoji) => {
    setReactionToasts((items) => [
      ...items,
      {
        id: `reaction-${Date.now()}`,
        text: `${displayName || "You"} reacted ${emoji}`,
      },
    ]);

    // Placeholder: broadcast the reaction through Socket.IO here.
    // socket.emit("room:reaction", { roomId, emoji });
  };

  return (
    <div className="relative min-h-[calc(100vh-13rem)] overflow-hidden rounded-[32px] border border-white/10 bg-slate-950 text-slate-50 shadow-2xl">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.35),_transparent_30%),linear-gradient(135deg,_rgba(15,23,42,0.98),_rgba(30,41,59,0.92))]" />
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.08),transparent_35%)]" />

      <div className="relative z-10 flex min-h-[calc(100vh-13rem)] flex-col">
        <header className="flex flex-col gap-4 border-b border-white/10 px-5 py-5 backdrop-blur-xl lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl border border-sky-300/20 bg-white/10 px-4 py-3 shadow-lg shadow-sky-500/10">
              <div className="text-xs uppercase tracking-[0.28em] text-sky-200/80">Studio Room</div>
              <div className="mt-1 text-xl font-semibold text-white">Room {roomId}</div>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <Pill label="Status" value={connectionStatus} />
              <Pill label="Transport" value={iceTransportMode} />
              <Pill label="Participants" value={String(participants.length)} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button onClick={handleCopyLink} className={chipButtonClass}>
              {copied ? "Invite Copied" : "Copy Invite Link"}
            </button>
            <button onClick={toggleDarkMode} className={chipButtonClass}>
              {isDarkMode ? "Light Mode" : "Dark Mode"}
            </button>
            <button onClick={() => setShowParticipants((value) => !value)} className={chipButtonClass}>
              {showParticipants ? "Hide People" : "Show People"}
            </button>
            <button onClick={() => setShowChat((value) => !value)} className={chipButtonClass}>
              {showChat ? "Hide Chat" : "Show Chat"}
            </button>
          </div>
        </header>

        {mediaError ? (
          <div className="mx-5 mt-4 rounded-2xl border border-rose-300/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100 backdrop-blur-xl">
            {mediaError}
          </div>
        ) : null}

        <div className="mx-5 mt-4">
          <DiagnosticsCard diagnostics={diagnostics} />
        </div>

        <div className="flex flex-1 flex-col gap-4 p-4 lg:flex-row lg:p-5">
          <main className="flex min-h-[420px] flex-1 flex-col gap-4">
            <div className="grid auto-rows-[minmax(220px,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <ParticipantTile
                label={displayName || "You"}
                subtitle="Host"
                status={{ muted, cameraOff }}
                isActiveSpeaker={activeSpeakerId === "local"}
                isLocal
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              </ParticipantTile>

              {remotePeers.map((peer, index) => (
                <RemoteParticipantTile
                  key={peer.socketId}
                  stream={peer.stream}
                  label={peer.label || `Guest ${index + 1}`}
                  subtitle="Connected"
                  isActiveSpeaker={activeSpeakerId === peer.socketId}
                />
              ))}
            </div>
          </main>

          <aside className="flex w-full flex-col gap-4 lg:max-w-[360px]">
            {showParticipants ? (
              <GlassPanel title="Participants" subtitle={`${participants.length} in room`}>
                <div className="space-y-3">
                  {participants.map((participant) => (
                    <div
                      key={participant.id}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 text-sm font-semibold text-white shadow-lg shadow-sky-500/20">
                          {participant.avatar}
                        </div>
                        <div>
                          <div className="font-medium text-white">{participant.name}</div>
                          <div className="text-xs text-slate-300/80">
                            {participant.isLocal ? "You" : "Participant"}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <StatusDot active={!participant.muted} label="Mic" />
                        <StatusDot active={!participant.cameraOff} label="Cam" />
                      </div>
                    </div>
                  ))}
                </div>
              </GlassPanel>
            ) : null}

            {showChat ? (
              <GlassPanel title="Room Chat" subtitle="Backend-ready message panel" className="flex-1">
                <div ref={chatScrollRef} className="max-h-[260px] space-y-3 overflow-y-auto pr-1">
                  {messages.map((message) => (
                    <div key={message.id} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium text-white">{message.author}</span>
                        <span className="text-xs text-slate-400">{message.time}</span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-200">{message.text}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <input
                    value={messageDraft}
                    onChange={(event) => setMessageDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") handleSendMessage();
                    }}
                    placeholder="Send a message"
                    className="flex-1 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-300/40 focus:outline-none"
                  />
                  <button onClick={handleSendMessage} className={accentButtonClass}>
                    Send
                  </button>
                </div>
              </GlassPanel>
            ) : null}

            <GlassPanel title="Reactions" subtitle="Quick emoji reactions">
              <div className="grid grid-cols-3 gap-3">
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => handleReaction(emoji)}
                    className="rounded-2xl border border-white/10 bg-white/8 px-3 py-4 text-2xl transition hover:-translate-y-0.5 hover:border-sky-300/30 hover:bg-white/15"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </GlassPanel>
          </aside>
        </div>

        <div className="pointer-events-none absolute right-4 top-24 z-20 flex w-full max-w-xs flex-col gap-3">
          {joinLeaveNotices.map((notice) => (
            <Toast key={notice.id} tone="sky">
              {notice.text}
            </Toast>
          ))}
          {reactionToasts.map((notice) => (
            <Toast key={notice.id} tone="amber">
              {notice.text}
            </Toast>
          ))}
        </div>

        <div className="sticky bottom-0 z-20 px-4 pb-4 pt-2 lg:px-6 lg:pb-6">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-3 rounded-[28px] border border-white/10 bg-slate-900/60 px-4 py-4 shadow-2xl shadow-slate-950/40 backdrop-blur-2xl">
            <ControlButton label={muted ? "Unmute" : "Mute"} active={!muted} onClick={toggleMute} />
            <ControlButton
              label={cameraOff ? "Camera On" : "Camera Off"}
              active={!cameraOff}
              onClick={toggleCamera}
            />
            <ControlButton label="Share Screen" active onClick={shareScreen} />
            <ControlButton
              label={recording ? "Stop Recording" : "Record"}
              active={!recording}
              onClick={recording ? stopRecording : startRecording}
            />
            <button onClick={leave} className="rounded-2xl bg-rose-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:-translate-y-0.5 hover:bg-rose-400">
              Leave Room
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function GlassPanel({ title, subtitle, className = "", children }) {
  return (
    <section className={`rounded-[28px] border border-white/10 bg-white/8 p-4 shadow-xl shadow-slate-950/20 backdrop-blur-2xl ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <p className="mt-1 text-sm text-slate-300/80">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function ParticipantTile({ children, label, subtitle, status, isActiveSpeaker, isLocal = false }) {
  return (
    <div
      className={`group relative overflow-hidden rounded-[28px] border bg-slate-950/60 shadow-2xl transition duration-300 ${
        isActiveSpeaker
          ? "border-sky-300/80 shadow-[0_0_0_1px_rgba(125,211,252,0.35),0_0_40px_rgba(56,189,248,0.25)]"
          : "border-white/10"
      }`}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/5 via-transparent to-slate-950/40" />
      <div className="absolute right-3 top-3 z-10 flex items-center gap-2 rounded-full bg-black/35 px-3 py-1 text-xs text-white backdrop-blur-md">
        <StatusDot active={!status.muted} label="Mic" />
        <StatusDot active={!status.cameraOff} label="Cam" />
      </div>

      <div className="relative h-full min-h-[250px]">{children}</div>

      <div className="absolute bottom-0 left-0 right-0 z-10 flex items-end justify-between gap-3 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent px-4 pb-4 pt-12">
        <div>
          <div className="text-lg font-semibold text-white">{label}</div>
          <div className="text-sm text-slate-300/80">{subtitle}</div>
        </div>
        {isLocal ? <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-slate-100">You</span> : null}
      </div>
    </div>
  );
}

function RemoteParticipantTile({ stream, label, subtitle, isActiveSpeaker }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <ParticipantTile
      label={label}
      subtitle={subtitle}
      status={{ muted: false, cameraOff: false }}
      isActiveSpeaker={isActiveSpeaker}
    >
      <video ref={videoRef} autoPlay playsInline className="h-full w-full object-cover" />
    </ParticipantTile>
  );
}

function ControlButton({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl px-4 py-3 text-sm font-semibold transition ${
        active
          ? "bg-white/10 text-white hover:-translate-y-0.5 hover:bg-white/15"
          : "bg-white text-slate-900 hover:-translate-y-0.5 hover:bg-slate-100"
      }`}
    >
      {label}
    </button>
  );
}

function StatusDot({ active, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-full ${active ? "bg-emerald-400" : "bg-rose-400"}`} />
      <span>{label}</span>
    </span>
  );
}

function Toast({ tone, children }) {
  const toneClass =
    tone === "amber"
      ? "border-amber-300/30 bg-amber-500/20 text-amber-50"
      : "border-sky-300/30 bg-sky-500/20 text-sky-50";

  return (
    <div className={`pointer-events-auto rounded-2xl border px-4 py-3 text-sm shadow-xl backdrop-blur-xl ${toneClass}`}>
      {children}
    </div>
  );
}

function DiagnosticsCard({ diagnostics }) {
  const toneClass =
    diagnostics.level === "error"
      ? "border-rose-300/30 bg-rose-500/10 text-rose-50"
      : diagnostics.level === "warning"
        ? "border-amber-300/30 bg-amber-500/10 text-amber-50"
        : diagnostics.level === "success"
          ? "border-emerald-300/30 bg-emerald-500/10 text-emerald-50"
          : "border-sky-300/30 bg-sky-500/10 text-sky-50";

  return (
    <div className={`rounded-[24px] border px-4 py-4 backdrop-blur-xl ${toneClass}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-current/20 px-3 py-1 text-[11px] uppercase tracking-[0.24em]">
          {diagnostics.category}
        </span>
        <div className="text-sm font-semibold">{diagnostics.title}</div>
      </div>
      <p className="mt-2 text-sm leading-6 opacity-90">{diagnostics.detail}</p>
    </div>
  );
}

function Pill({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/8 px-4 py-3 shadow-lg shadow-slate-950/20 backdrop-blur-xl">
      <div className="text-[11px] uppercase tracking-[0.28em] text-slate-400">{label}</div>
      <div className="mt-1 text-sm font-semibold text-white">{value}</div>
    </div>
  );
}

function initialsFromName(name) {
  return String(name || "Guest")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function useActiveSpeaker(entries) {
  const [activeSpeakerId, setActiveSpeakerId] = useState(null);

  useEffect(() => {
    if (!entries.length) {
      setActiveSpeakerId(null);
      return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    const audioContext = new AudioContextClass();
    const analysers = entries
      .filter((entry) => entry.stream?.getAudioTracks?.().length)
      .map((entry) => {
        const source = audioContext.createMediaStreamSource(entry.stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        return {
          id: entry.id,
          analyser,
          data: new Uint8Array(analyser.frequencyBinCount),
        };
      });

    let rafId = 0;
    const tick = () => {
      let loudestId = null;
      let loudestValue = 0;

      analysers.forEach((entry) => {
        entry.analyser.getByteFrequencyData(entry.data);
        const average =
          entry.data.reduce((sum, value) => sum + value, 0) / Math.max(entry.data.length, 1);

        if (average > loudestValue && average > 22) {
          loudestValue = average;
          loudestId = entry.id;
        }
      });

      setActiveSpeakerId(loudestId);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      analysers.forEach((entry) => entry.analyser.disconnect());
      audioContext.close().catch(() => {});
    };
  }, [entries]);

  return activeSpeakerId;
}

const chipButtonClass =
  "rounded-2xl border border-white/10 bg-white/8 px-4 py-3 text-sm font-medium text-white/90 transition hover:-translate-y-0.5 hover:border-sky-300/30 hover:bg-white/12";

const accentButtonClass =
  "rounded-2xl bg-sky-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:bg-sky-300";
