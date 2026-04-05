import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { getBackendOrigin } from "../config/realtime";

const STUN_ONLY_ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];
const DEFAULT_ROOM_ID = "local-room";
const SIGNALING_URL = getBackendOrigin();
const DEFAULT_VIDEO_CONSTRAINTS = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  facingMode: "user",
};

const createRoomUrl = (roomId) => `${window.location.origin}/local-video/${roomId}`;

export default function LocalVideoChat() {
  const { roomId: routeRoomId } = useParams();
  const roomId = routeRoomId || DEFAULT_ROOM_ID;

  const [displayName, setDisplayName] = useState(() => localStorage.getItem("localVideoName") || "");
  const [draftName, setDraftName] = useState(() => localStorage.getItem("localVideoName") || "");
  const [joined, setJoined] = useState(false);
  const [socketId, setSocketId] = useState("");
  const [participants, setParticipants] = useState([]);
  const [remotePeers, setRemotePeers] = useState([]);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);

  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const queuedIceRef = useRef(new Map());

  const roomUrl = useMemo(() => createRoomUrl(roomId), [roomId]);

  const syncParticipants = () => {
    const nextParticipants = Array.from(peerConnectionsRef.current.keys()).map((peerSocketId) => {
      const match = remotePeersRef.current.get(peerSocketId);
      return {
        socketId: peerSocketId,
        displayName: match?.displayName || peerSocketId,
      };
    });
    setParticipants(nextParticipants);
  };

  const remotePeersRef = useRef(new Map());

  const updateRemotePeer = (socketIdValue, patch) => {
    const current = remotePeersRef.current.get(socketIdValue) || { socketId: socketIdValue };
    remotePeersRef.current.set(socketIdValue, { ...current, ...patch, socketId: socketIdValue });
    setRemotePeers(Array.from(remotePeersRef.current.values()).filter((entry) => entry.stream));
    setParticipants(Array.from(remotePeersRef.current.values()).map((entry) => ({
      socketId: entry.socketId,
      displayName: entry.displayName || entry.socketId,
    })));
  };

  const removeRemotePeer = (socketIdValue) => {
    remotePeersRef.current.delete(socketIdValue);
    setRemotePeers(Array.from(remotePeersRef.current.values()).filter((entry) => entry.stream));
    setParticipants(Array.from(remotePeersRef.current.values()).map((entry) => ({
      socketId: entry.socketId,
      displayName: entry.displayName || entry.socketId,
    })));
  };

  const ensureLocalStream = async () => {
    if (localStreamRef.current) return localStreamRef.current;

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: DEFAULT_VIDEO_CONSTRAINTS,
      });
    } catch (primaryError) {
      console.warn("[local-p2p] camera+mic request failed, retrying with video only", primaryError);

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: DEFAULT_VIDEO_CONSTRAINTS,
        });
      } catch (fallbackError) {
        console.warn("[local-p2p] constrained video request failed, retrying with basic video", fallbackError);
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: true,
        });
      }
    }

    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.muted = true;
      localVideoRef.current.play?.().catch((error) => {
        console.warn("[local-p2p] local preview autoplay was blocked", error);
      });
    }

    return stream;
  };

  const closePeerConnection = (peerSocketId) => {
    const peerConnection = peerConnectionsRef.current.get(peerSocketId);
    if (peerConnection) {
      try {
        peerConnection.close();
      } catch {}
    }

    peerConnectionsRef.current.delete(peerSocketId);
    queuedIceRef.current.delete(peerSocketId);
    removeRemotePeer(peerSocketId);
  };

  const flushQueuedIceCandidates = async (peerSocketId) => {
    const queued = queuedIceRef.current.get(peerSocketId) || [];
    const peerConnection = peerConnectionsRef.current.get(peerSocketId);
    if (!peerConnection?.remoteDescription) return;

    queuedIceRef.current.delete(peerSocketId);
    for (const candidate of queued) {
      await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    }
  };

  const createPeerConnection = async (peer) => {
    const existing = peerConnectionsRef.current.get(peer.socketId);
    if (existing) {
      updateRemotePeer(peer.socketId, peer);
      return existing;
    }

    const stream = await ensureLocalStream();
    const peerConnection = new RTCPeerConnection({
      iceServers: STUN_ONLY_ICE_SERVERS,
    });

    stream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, stream);
    });

    peerConnection.onicecandidate = ({ candidate }) => {
      if (!candidate || !socketRef.current) return;
      socketRef.current.emit("p2p:ice-candidate", {
        roomId,
        to: peer.socketId,
        candidate,
      });
    };

    peerConnection.ontrack = ({ streams }) => {
      updateRemotePeer(peer.socketId, {
        displayName: peer.displayName,
        stream: streams[0],
      });
    };

    peerConnection.oniceconnectionstatechange = () => {
      console.debug("[local-p2p] ice state", peer.socketId, peerConnection.iceConnectionState);
      if (["failed", "closed", "disconnected"].includes(peerConnection.iceConnectionState)) {
        closePeerConnection(peer.socketId);
      }
    };

    peerConnection.onconnectionstatechange = () => {
      console.debug("[local-p2p] connection state", peer.socketId, peerConnection.connectionState);
    };

    peerConnectionsRef.current.set(peer.socketId, peerConnection);
    updateRemotePeer(peer.socketId, peer);
    return peerConnection;
  };

  const sendOffer = async (peer) => {
    const peerConnection = await createPeerConnection(peer);
    if (peerConnection.signalingState !== "stable") return;

    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    socketRef.current?.emit("p2p:offer", {
      roomId,
      to: peer.socketId,
      sdp: peerConnection.localDescription,
    });
  };

  useEffect(() => {
    if (!joined || !displayName.trim()) return;

    let active = true;
    const socket = io(SIGNALING_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      auth: {
        username: displayName.trim(),
      },
    });
    socketRef.current = socket;
    setStatus("connecting");

    const handleConnect = async () => {
      if (!active) return;

      setSocketId(socket.id);
      await ensureLocalStream();
      socket.emit(
        "p2p:join-room",
        {
          roomId,
          displayName: displayName.trim(),
        },
        (response) => {
          if (response?.ok === false) {
            setError(response.error || "Failed to join room");
            setStatus("error");
            return;
          }
          setStatus("connected");
        },
      );
    };

    const handleRoomUsers = async ({ users = [] }) => {
      for (const user of users) {
        await sendOffer(user);
      }
    };

    const handleUserJoined = ({ user }) => {
      if (!user || user.socketId === socket.id) return;
      updateRemotePeer(user.socketId, user);
    };

    const handleOffer = async ({ from, sdp, user }) => {
      const peer = {
        socketId: from,
        displayName: user?.displayName || from,
      };
      const peerConnection = await createPeerConnection(peer);
      await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      await flushQueuedIceCandidates(from);

      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      socket.emit("p2p:answer", {
        roomId,
        to: from,
        sdp: peerConnection.localDescription,
      });
    };

    const handleAnswer = async ({ from, sdp }) => {
      const peerConnection = peerConnectionsRef.current.get(from);
      if (!peerConnection) return;

      await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      await flushQueuedIceCandidates(from);
    };

    const handleIceCandidate = async ({ from, candidate }) => {
      const peerConnection = peerConnectionsRef.current.get(from);
      if (!peerConnection?.remoteDescription) {
        const queued = queuedIceRef.current.get(from) || [];
        queued.push(candidate);
        queuedIceRef.current.set(from, queued);
        return;
      }

      await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    };

    const handleUserLeft = ({ socketId: peerSocketId }) => {
      closePeerConnection(peerSocketId);
    };

    const handleDisconnect = () => {
      setStatus("disconnected");
      setSocketId("");
      Array.from(peerConnectionsRef.current.keys()).forEach((peerSocketId) => closePeerConnection(peerSocketId));
    };

    socket.on("connect", handleConnect);
    socket.on("p2p:room-users", handleRoomUsers);
    socket.on("p2p:user-joined", handleUserJoined);
    socket.on("p2p:offer", handleOffer);
    socket.on("p2p:answer", handleAnswer);
    socket.on("p2p:ice-candidate", handleIceCandidate);
    socket.on("p2p:user-left", handleUserLeft);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", (connectError) => {
      setError(connectError.message || "Failed to connect to signaling server");
      setStatus("error");
    });

    return () => {
      active = false;
      socket.emit("p2p:leave-room", { roomId });
      socket.disconnect();
      Array.from(peerConnectionsRef.current.keys()).forEach((peerSocketId) => closePeerConnection(peerSocketId));
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
    };
  }, [displayName, joined, roomId]);

  const handleJoin = async () => {
    try {
      setError("");
      localStorage.setItem("localVideoName", draftName.trim());
      setDisplayName(draftName.trim());
      setJoined(true);
    } catch (joinError) {
      setError(joinError.message || "Unable to join room");
    }
  };

  const handleLeave = () => {
    setJoined(false);
    setStatus("idle");
  };

  const toggleMute = () => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const nextMuted = !muted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMuted(nextMuted);
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const nextCameraOff = !cameraOff;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = !nextCameraOff;
    });
    setCameraOff(nextCameraOff);
  };

  return (
    <div style={styles.page}>
      <div style={styles.shell}>
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>Local P2P Video Chat</h1>
            <p style={styles.subtitle}>STUN-only WebRTC for localhost and LAN testing.</p>
          </div>
          <Link to="/dashboard" style={styles.link}>
            Back to App
          </Link>
        </div>

        <div style={styles.card}>
          <div style={styles.formRow}>
            <input
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              placeholder="Your display name"
              style={styles.input}
            />
            <input value={roomId} readOnly style={styles.inputReadOnly} />
            {!joined ? (
              <button onClick={handleJoin} disabled={!draftName.trim()} style={styles.primaryButton}>
                Join Room
              </button>
            ) : (
              <button onClick={handleLeave} style={styles.dangerButton}>
                Leave Room
              </button>
            )}
          </div>

          <div style={styles.metaRow}>
            <span>Status: {status}</span>
            <span>Socket: {socketId || "not connected"}</span>
            <a href={roomUrl} style={styles.inlineLink}>
              Share room link
            </a>
          </div>

          {error ? <div style={styles.error}>{error}</div> : null}
        </div>

        <div style={styles.layout}>
          <div style={styles.videoPanel}>
            <div style={styles.controls}>
              <button onClick={toggleMute} style={styles.secondaryButton}>
                {muted ? "Unmute" : "Mute"}
              </button>
              <button onClick={toggleCamera} style={styles.secondaryButton}>
                {cameraOff ? "Camera On" : "Camera Off"}
              </button>
            </div>

            <div style={styles.videoGrid}>
              <VideoTile label={`${displayName || "Me"} (Local)`} muted>
                <video ref={localVideoRef} autoPlay playsInline muted style={styles.video} />
              </VideoTile>

              {remotePeers.map((peer) => (
                <RemoteVideoTile key={peer.socketId} stream={peer.stream} label={peer.displayName || peer.socketId} />
              ))}
            </div>
          </div>

          <div style={styles.sidePanel}>
            <h2 style={styles.sectionTitle}>Connected Users</h2>
            <ul style={styles.userList}>
              <li style={styles.userItem}>{displayName || "You"} (You)</li>
              {participants.map((participant) => (
                <li key={participant.socketId} style={styles.userItem}>
                  {participant.displayName}
                </li>
              ))}
            </ul>

            <div style={styles.instructions}>
              <h3 style={styles.sectionTitle}>How to Test</h3>
              <ol style={styles.orderedList}>
                <li>Open this page in two browser windows on `localhost`.</li>
                <li>Or open `http://YOUR-LAN-IP:5173/local-video/{roomId}` on another device.</li>
                <li>Make sure the backend is reachable at `http://YOUR-LAN-IP:5000`.</li>
                <li>No TURN server is needed for local or same-LAN testing.</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function VideoTile({ children, label, muted = false }) {
  return (
    <div style={styles.tile}>
      {children}
      <div style={styles.tileLabel}>
        {label}
        {muted ? " muted" : ""}
      </div>
    </div>
  );
}

function RemoteVideoTile({ stream, label }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <VideoTile label={label}>
      <video ref={videoRef} autoPlay playsInline style={styles.video} />
    </VideoTile>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: "32px",
    background: "linear-gradient(180deg, #eff6ff 0%, #f8fafc 100%)",
  },
  shell: {
    maxWidth: "1200px",
    margin: "0 auto",
    display: "grid",
    gap: "20px",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
  },
  title: {
    margin: 0,
    fontSize: "2rem",
    color: "#0f172a",
  },
  subtitle: {
    margin: "6px 0 0",
    color: "#475569",
  },
  link: {
    color: "#2563eb",
    textDecoration: "none",
    fontWeight: 700,
  },
  card: {
    background: "#ffffff",
    borderRadius: "24px",
    padding: "20px",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    boxShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
  },
  formRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
  },
  input: {
    flex: "1 1 220px",
    borderRadius: "14px",
    border: "1px solid #cbd5e1",
    padding: "12px 14px",
    fontSize: "1rem",
  },
  inputReadOnly: {
    flex: "1 1 180px",
    borderRadius: "14px",
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    padding: "12px 14px",
    fontSize: "1rem",
    color: "#334155",
  },
  primaryButton: {
    borderRadius: "14px",
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    padding: "12px 18px",
    fontWeight: 700,
    cursor: "pointer",
  },
  dangerButton: {
    borderRadius: "14px",
    border: "none",
    background: "#dc2626",
    color: "#ffffff",
    padding: "12px 18px",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryButton: {
    borderRadius: "12px",
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#0f172a",
    padding: "10px 14px",
    cursor: "pointer",
  },
  metaRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "14px",
    marginTop: "14px",
    color: "#475569",
    fontSize: "0.95rem",
  },
  inlineLink: {
    color: "#2563eb",
  },
  error: {
    marginTop: "12px",
    padding: "12px 14px",
    borderRadius: "14px",
    background: "#fef2f2",
    color: "#b91c1c",
  },
  layout: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 2fr) minmax(280px, 1fr)",
    gap: "20px",
  },
  videoPanel: {
    background: "#ffffff",
    borderRadius: "24px",
    padding: "20px",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    boxShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
  },
  sidePanel: {
    background: "#ffffff",
    borderRadius: "24px",
    padding: "20px",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    boxShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
    display: "grid",
    gap: "18px",
    alignContent: "start",
  },
  controls: {
    display: "flex",
    gap: "10px",
    marginBottom: "16px",
  },
  videoGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "14px",
  },
  tile: {
    position: "relative",
    borderRadius: "18px",
    overflow: "hidden",
    background: "#020617",
    minHeight: "220px",
  },
  video: {
    width: "100%",
    height: "100%",
    minHeight: "220px",
    objectFit: "cover",
    background: "#020617",
  },
  tileLabel: {
    position: "absolute",
    left: "10px",
    bottom: "10px",
    padding: "6px 10px",
    borderRadius: "999px",
    background: "rgba(15, 23, 42, 0.7)",
    color: "#ffffff",
    fontSize: "0.875rem",
  },
  sectionTitle: {
    margin: 0,
    fontSize: "1.05rem",
    color: "#0f172a",
  },
  userList: {
    margin: 0,
    paddingLeft: "18px",
    color: "#334155",
  },
  userItem: {
    marginBottom: "8px",
  },
  instructions: {
    borderTop: "1px solid #e2e8f0",
    paddingTop: "16px",
  },
  orderedList: {
    margin: "10px 0 0",
    paddingLeft: "18px",
    color: "#334155",
    lineHeight: 1.6,
  },
};
