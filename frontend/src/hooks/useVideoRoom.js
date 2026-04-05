import "webrtc-adapter";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchIceServers, getApiBaseUrl } from "../config/realtime";
import getSocket from "../socketClient";

const DEBUG_PREFIX = "[webrtc]";

const createPeerLabel = (participant) =>
  participant?.displayName || participant?.username || participant?.userId || participant?.socketId || "Guest";

const DEFAULT_VIDEO_CONSTRAINTS = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  facingMode: "user",
};

export const useVideoRoom = ({ roomId, displayName, onStatusChange }) => {
  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map());
  const participantsRef = useRef(new Map());
  const pendingIceCandidatesRef = useRef(new Map());
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const joinedRef = useRef(false);
  const reconnectingRef = useRef(false);
  const iceServersRef = useRef([]);
  const iceServersPromiseRef = useRef(null);
  const restartAttemptsRef = useRef(new Map());
  const disconnectTimersRef = useRef(new Map());

  const [remotePeers, setRemotePeers] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [mediaError, setMediaError] = useState(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [recording, setRecording] = useState(false);
  const [iceTransportMode, setIceTransportMode] = useState("unknown");
  const [diagnostics, setDiagnostics] = useState({
    category: "idle",
    title: "Waiting to join room",
    detail: "Open the room and allow camera and microphone access to begin.",
    level: "info",
  });

  const updateStatus = useCallback(
    (nextStatus) => {
      setConnectionStatus(nextStatus);
      if (typeof onStatusChange === "function") {
        onStatusChange(nextStatus);
      }
    },
    [onStatusChange],
  );

  const syncRemotePeers = useCallback(() => {
    setRemotePeers(Array.from(participantsRef.current.values()).filter((peer) => peer.stream));
  }, []);

  const updateParticipant = useCallback(
    (socketId, patch = {}) => {
      const current = participantsRef.current.get(socketId) || { socketId };
      participantsRef.current.set(socketId, { ...current, ...patch, socketId });
      syncRemotePeers();
    },
    [syncRemotePeers],
  );

  const removeParticipant = useCallback(
    (socketId) => {
      participantsRef.current.delete(socketId);
      syncRemotePeers();
    },
    [syncRemotePeers],
  );

  const getMediaErrorMessage = (error) => {
    if (!window.isSecureContext) {
      return "Camera and microphone access require a secure context. Use http://localhost for local development, or HTTPS for any non-localhost URL.";
    }

    switch (error?.name) {
      case "NotAllowedError":
        return "Camera and microphone permissions were denied. Allow access in the browser and try again.";
      case "NotFoundError":
        return "No camera or microphone was found on this device.";
      case "NotReadableError":
        return "The camera or microphone is already in use by another app or browser tab.";
      default:
        return error?.message || "Unable to start camera and microphone.";
    }
  };

  const getCandidateType = (candidateValue) => {
    const rawCandidate =
      typeof candidateValue === "string" ? candidateValue : candidateValue?.candidate || "";
    const match = rawCandidate.match(/\btyp\s+(host|srflx|prflx|relay)\b/i);
    return match?.[1]?.toLowerCase() || "unknown";
  };

  const updateDiagnostics = useCallback((patch) => {
    setDiagnostics((current) => ({ ...current, ...patch }));
  }, []);

  const ensureIceServers = useCallback(async () => {
    if (iceServersRef.current.length > 0) {
      return iceServersRef.current;
    }

    if (!iceServersPromiseRef.current) {
      iceServersPromiseRef.current = fetchIceServers()
        .then((servers) => {
          iceServersRef.current = Array.isArray(servers) && servers.length > 0 ? servers : [];
          console.debug(`${DEBUG_PREFIX} ICE servers loaded`, iceServersRef.current);
          updateDiagnostics({
            category: "ice-config",
            title: "ICE configuration loaded",
            detail: `Loaded ${iceServersRef.current.length} ICE server entries.`,
            level: "success",
          });
          return iceServersRef.current;
        })
        .catch((error) => {
          updateDiagnostics({
            category: "ice-config",
            title: "ICE configuration failed",
            detail: error?.message || "Failed to fetch ICE/TURN configuration.",
            level: "error",
          });
          throw error;
        })
        .finally(() => {
          iceServersPromiseRef.current = null;
        });
    }

    return iceServersPromiseRef.current;
  }, []);

  const attachLocalStream = useCallback((stream) => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.muted = true;
      const playPromise = localVideoRef.current.play?.();
      if (playPromise?.catch) {
        playPromise.catch((error) => {
          console.warn(`${DEBUG_PREFIX} local preview autoplay was blocked`, error);
        });
      }
    }
  }, []);

  useEffect(() => {
    if (localStreamRef.current) {
      attachLocalStream(localStreamRef.current);
    }
  });

  const requestUserMedia = useCallback(async (constraints) => {
    return navigator.mediaDevices.getUserMedia(constraints);
  }, []);

  const ensureLocalStream = useCallback(async () => {
    if (localStreamRef.current) {
      attachLocalStream(localStreamRef.current);
      return localStreamRef.current;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      const message = "This browser does not support getUserMedia.";
      setMediaError(message);
      updateStatus("error");
      updateDiagnostics({
        category: "media",
        title: "Media API unavailable",
        detail: message,
        level: "error",
      });
      throw new Error(message);
    }

    try {
      let stream;
      let startedWithoutAudio = false;

      try {
        stream = await requestUserMedia({
          audio: true,
          video: DEFAULT_VIDEO_CONSTRAINTS,
        });
      } catch (primaryError) {
        console.warn(`${DEBUG_PREFIX} primary getUserMedia request failed`, primaryError);

        try {
          stream = await requestUserMedia({
            audio: false,
            video: DEFAULT_VIDEO_CONSTRAINTS,
          });
          startedWithoutAudio = true;
        } catch (videoOnlyError) {
          console.warn(`${DEBUG_PREFIX} video-only media request failed`, videoOnlyError);
          stream = await requestUserMedia({
            audio: false,
            video: true,
          });
          startedWithoutAudio = true;
        }
      }

      localStreamRef.current = stream;
      attachLocalStream(stream);
      setMediaError(null);
      setMuted(startedWithoutAudio || stream.getAudioTracks().length === 0);
      setCameraOff(stream.getVideoTracks().length === 0);
      updateDiagnostics({
        category: "media",
        title: startedWithoutAudio ? "Camera started without microphone" : "Camera and microphone ready",
        detail: startedWithoutAudio
          ? "The camera opened, but microphone access was unavailable. You can still join with video."
          : "Local camera and microphone access succeeded.",
        level: "success",
      });
      return stream;
    } catch (error) {
      const message = getMediaErrorMessage(error);
      console.error(`${DEBUG_PREFIX} getUserMedia failed`, error);
      setMediaError(message);
      updateStatus("error");
      updateDiagnostics({
        category: "media",
        title: "Camera or microphone failed",
        detail: message,
        level: "error",
      });
      throw new Error(message);
    }
  }, [attachLocalStream, updateDiagnostics, updateStatus]);

  const closePeerConnection = useCallback(
    (peerSocketId) => {
      const disconnectTimer = disconnectTimersRef.current.get(peerSocketId);
      if (disconnectTimer) {
        window.clearTimeout(disconnectTimer);
        disconnectTimersRef.current.delete(peerSocketId);
      }

      const existing = peersRef.current.get(peerSocketId);
      if (existing) {
        try {
          existing.close();
        } catch {}
      }

      peersRef.current.delete(peerSocketId);
      pendingIceCandidatesRef.current.delete(peerSocketId);
      restartAttemptsRef.current.delete(peerSocketId);
      removeParticipant(peerSocketId);
      console.debug(`${DEBUG_PREFIX} peer removed`, peerSocketId);
    },
    [removeParticipant],
  );

  const flushPendingIceCandidates = useCallback(async (peerSocketId) => {
    const peerConnection = peersRef.current.get(peerSocketId);
    if (!peerConnection?.remoteDescription) return;

    const queuedCandidates = pendingIceCandidatesRef.current.get(peerSocketId) || [];
    if (!queuedCandidates.length) return;

    pendingIceCandidatesRef.current.delete(peerSocketId);

    for (const candidate of queuedCandidates) {
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        console.error(`${DEBUG_PREFIX} failed to flush ICE candidate`, peerSocketId, error);
      }
    }
  }, []);

  const updateIceTransportModeFromStats = useCallback(async (peerSocketId) => {
    const peerConnection = peersRef.current.get(peerSocketId);
    if (!peerConnection) return;

    try {
      const stats = await peerConnection.getStats();
      let selectedPair = null;

      stats.forEach((report) => {
        if (report.type === "transport" && report.selectedCandidatePairId) {
          selectedPair = stats.get(report.selectedCandidatePairId) || selectedPair;
        }

        if (report.type === "candidate-pair" && report.nominated && report.state === "succeeded") {
          selectedPair = report;
        }
      });

      if (!selectedPair) return;

      const localCandidate = stats.get(selectedPair.localCandidateId);
      const remoteCandidate = stats.get(selectedPair.remoteCandidateId);
      const mode =
        localCandidate?.candidateType === "relay" || remoteCandidate?.candidateType === "relay"
          ? "relay"
          : "direct";

      setIceTransportMode(mode);
      updateDiagnostics({
        category: "ice-transport",
        title: mode === "relay" ? "TURN relay active" : "Direct peer path active",
        detail:
          mode === "relay"
            ? "Media is relayed through TURN because a direct path was not viable."
            : "Peers are connected directly without relay.",
        level: "success",
      });
      console.debug(`${DEBUG_PREFIX} selected candidate pair`, {
        peerSocketId,
        mode,
        local: localCandidate?.candidateType,
        remote: remoteCandidate?.candidateType,
      });
    } catch (error) {
      console.warn(`${DEBUG_PREFIX} failed to inspect selected ICE pair`, peerSocketId, error);
    }
  }, [updateDiagnostics]);

  const restartIceForPeer = useCallback(
    async (peerSocketId) => {
      const peerConnection = peersRef.current.get(peerSocketId);
      const socket = socketRef.current;
      if (!peerConnection || !socket) return;

      const attempts = restartAttemptsRef.current.get(peerSocketId) || 0;
      if (attempts >= 2) {
        console.warn(`${DEBUG_PREFIX} ICE restart exhausted`, peerSocketId);
        updateDiagnostics({
          category: "ice-failure",
          title: "Peer connection failed",
          detail: `ICE restart attempts were exhausted for peer ${peerSocketId}. Leaving the current peer connection intact for manual recovery.`,
          level: "warning",
        });
        return;
      }

      if (peerConnection.signalingState !== "stable") {
        console.debug(`${DEBUG_PREFIX} skipping ICE restart until signaling stabilizes`, peerSocketId);
        return;
      }

      restartAttemptsRef.current.set(peerSocketId, attempts + 1);
      console.warn(`${DEBUG_PREFIX} restarting ICE`, peerSocketId, `attempt=${attempts + 1}`);
      updateDiagnostics({
        category: "ice-restart",
        title: "Trying to recover connection",
        detail: `Restarting ICE for peer ${peerSocketId}, attempt ${attempts + 1}.`,
        level: "warning",
      });

      const offer = await peerConnection.createOffer({ iceRestart: true });
      await peerConnection.setLocalDescription(offer);
      socket.emit("offer", {
        roomId,
        to: peerSocketId,
        sdp: peerConnection.localDescription,
      });
    },
    [closePeerConnection, roomId, updateDiagnostics],
  );

  const createPeerConnection = useCallback(
    async (participant) => {
      const existing = peersRef.current.get(participant.socketId);
      if (existing) {
        updateParticipant(participant.socketId, participant);
        return existing;
      }

      const stream = await ensureLocalStream();
      const iceServers = await ensureIceServers();
      const peerConnection = new RTCPeerConnection({
        iceServers,
        iceCandidatePoolSize: 10,
      });

      updateParticipant(participant.socketId, {
        ...participant,
        label: createPeerLabel(participant),
        stream: participantsRef.current.get(participant.socketId)?.stream || null,
      });

      stream.getTracks().forEach((track) => {
        peerConnection.addTrack(track, stream);
      });

      peerConnection.onicecandidate = ({ candidate }) => {
        if (!candidate || !socketRef.current) return;
        console.debug(`${DEBUG_PREFIX} sending ICE candidate`, participant.socketId, getCandidateType(candidate));
        socketRef.current.emit("ice-candidate", {
          roomId,
          to: participant.socketId,
          candidate,
        });
      };

      peerConnection.onicecandidateerror = (event) => {
        console.warn(`${DEBUG_PREFIX} ICE candidate error`, participant.socketId, event);
        updateDiagnostics({
          category: "ice-candidate",
          title: "ICE candidate error",
          detail: `Candidate gathering failed for peer ${participant.socketId}.`,
          level: "warning",
        });
      };

      peerConnection.onicegatheringstatechange = () => {
        console.debug(
          `${DEBUG_PREFIX} ICE gathering state`,
          participant.socketId,
          peerConnection.iceGatheringState,
        );
      };

      peerConnection.ontrack = ({ streams }) => {
        console.debug(`${DEBUG_PREFIX} remote track received`, participant.socketId);
        updateParticipant(participant.socketId, {
          ...participant,
          label: createPeerLabel(participant),
          stream: streams[0],
        });
      };

      peerConnection.onconnectionstatechange = () => {
        console.debug(
          `${DEBUG_PREFIX} peer connection state`,
          participant.socketId,
          peerConnection.connectionState,
        );

        if (peerConnection.connectionState === "connected") {
          restartAttemptsRef.current.set(participant.socketId, 0);
          updateIceTransportModeFromStats(participant.socketId);
          updateDiagnostics({
            category: "peer-connection",
            title: "Peer connected",
            detail: `${participant.displayName || participant.socketId} is connected.`,
            level: "success",
          });
        }

        if (peerConnection.connectionState === "failed") {
          restartIceForPeer(participant.socketId).catch((error) => {
            console.error(`${DEBUG_PREFIX} ICE restart failed`, participant.socketId, error);
          });
          return;
        }

        if (["closed"].includes(peerConnection.connectionState)) {
          closePeerConnection(participant.socketId);
        }
      };

      peerConnection.oniceconnectionstatechange = () => {
        console.debug(
          `${DEBUG_PREFIX} ICE connection state`,
          participant.socketId,
          peerConnection.iceConnectionState,
        );

        if (peerConnection.iceConnectionState === "connected" || peerConnection.iceConnectionState === "completed") {
          restartAttemptsRef.current.set(participant.socketId, 0);
          const disconnectTimer = disconnectTimersRef.current.get(participant.socketId);
          if (disconnectTimer) {
            window.clearTimeout(disconnectTimer);
            disconnectTimersRef.current.delete(participant.socketId);
          }
          updateIceTransportModeFromStats(participant.socketId);
        }

        if (peerConnection.iceConnectionState === "failed") {
          updateDiagnostics({
            category: "ice-failure",
            title: "ICE connection failed",
            detail: `Peer ${participant.displayName || participant.socketId} could not complete ICE negotiation.`,
            level: "error",
          });
          restartIceForPeer(participant.socketId).catch((error) => {
            console.error(`${DEBUG_PREFIX} ICE restart failed`, participant.socketId, error);
          });
          return;
        }

        if (peerConnection.iceConnectionState === "disconnected") {
          updateDiagnostics({
            category: "ice-disconnected",
            title: "Peer temporarily disconnected",
            detail: `Connection to ${participant.displayName || participant.socketId} looks unstable. Waiting briefly before recovery.`,
            level: "warning",
          });

          const existingTimer = disconnectTimersRef.current.get(participant.socketId);
          if (existingTimer) {
            window.clearTimeout(existingTimer);
          }

          const timer = window.setTimeout(() => {
            const currentPeerConnection = peersRef.current.get(participant.socketId);
            if (currentPeerConnection?.iceConnectionState === "disconnected") {
              restartIceForPeer(participant.socketId).catch((error) => {
                console.error(`${DEBUG_PREFIX} delayed ICE restart failed`, participant.socketId, error);
              });
            }
            disconnectTimersRef.current.delete(participant.socketId);
          }, 8000);

          disconnectTimersRef.current.set(participant.socketId, timer);
        }
      };

      peersRef.current.set(participant.socketId, peerConnection);
      return peerConnection;
    },
    [
      closePeerConnection,
      ensureIceServers,
      ensureLocalStream,
      restartIceForPeer,
      roomId,
      updateDiagnostics,
      updateIceTransportModeFromStats,
      updateParticipant,
    ],
  );

  const createOfferForParticipant = useCallback(
    async (participant) => {
      if (!socketRef.current || participant.socketId === socketRef.current.id) return;

      const peerConnection = await createPeerConnection(participant);
      if (peerConnection.signalingState !== "stable") {
        console.debug(
          `${DEBUG_PREFIX} skipping offer because signaling is not stable`,
          participant.socketId,
          peerConnection.signalingState,
        );
        return;
      }

      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);

      console.debug(`${DEBUG_PREFIX} sending offer`, participant.socketId);
      socketRef.current.emit("offer", {
        roomId,
        to: participant.socketId,
        sdp: peerConnection.localDescription,
      });
    },
    [createPeerConnection, roomId],
  );

  const handleLeave = useCallback(() => {
    if (socketRef.current && joinedRef.current) {
      socketRef.current.emit("leave-room", { roomId });
    }

    joinedRef.current = false;

    disconnectTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    disconnectTimersRef.current.clear();

    Array.from(peersRef.current.keys()).forEach((peerSocketId) => closePeerConnection(peerSocketId));

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }

    setMuted(false);
    setCameraOff(false);
    setRecording(false);
    updateStatus("disconnected");
  }, [closePeerConnection, roomId, updateStatus]);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    const joinRoom = async () => {
      if (joinedRef.current || reconnectingRef.current) return;

      reconnectingRef.current = true;
      updateStatus("connecting");
      updateDiagnostics({
        category: "signaling",
        title: "Connecting to signaling server",
        detail: `Joining room ${roomId} through Socket.IO.`,
        level: "info",
      });

      try {
        await ensureLocalStream();

        socket.emit(
          "join-room",
          {
            roomId,
            displayName: displayName || localStorage.getItem("username") || "Guest",
          },
          (response) => {
            reconnectingRef.current = false;

            if (response?.ok === false) {
              console.error(`${DEBUG_PREFIX} join rejected`, response);
              updateStatus("error");
              updateDiagnostics({
                category: "signaling",
                title: "Room join rejected",
                detail: response.error || "The signaling server rejected the join request.",
                level: "error",
              });
              return;
            }

            console.debug(`${DEBUG_PREFIX} joined room`, roomId, response);
            joinedRef.current = true;
            updateStatus("connected");
            updateDiagnostics({
              category: "signaling",
              title: "Joined signaling room",
              detail: `Connected to room ${roomId}. Waiting for peers and ICE negotiation.`,
              level: "success",
            });
          },
        );
      } catch (error) {
        reconnectingRef.current = false;
        console.error(`${DEBUG_PREFIX} failed to join room`, error);
        updateDiagnostics({
          category: "signaling",
          title: "Failed to join room",
          detail: error?.message || "The room join process failed before signaling completed.",
          level: "error",
        });
      }
    };

    const handleConnect = () => {
      console.debug(`${DEBUG_PREFIX} socket connected`, socket.id);
      updateDiagnostics({
        category: "signaling",
        title: "Socket connected",
        detail: `Connected to signaling server as ${socket.id}.`,
        level: "success",
      });
      joinRoom();
    };

    const handleDisconnect = (reason) => {
      console.warn(`${DEBUG_PREFIX} socket disconnected`, reason);
      joinedRef.current = false;
      updateStatus("connecting");
      updateDiagnostics({
        category: "signaling",
        title: "Signaling reconnecting",
        detail: `Socket.IO disconnected (${reason}). Keeping peer connections alive while reconnecting.`,
        level: "warning",
      });
    };

    const handleRoomState = async ({ participants = [] }) => {
      console.debug(`${DEBUG_PREFIX} room state`, participants);
      updateDiagnostics({
        category: "room-state",
        title: "Room state received",
        detail:
          participants.length > 0
            ? `Found ${participants.length} participant(s) in the room.`
            : "You are the first participant in the room.",
        level: "info",
      });

      for (const participant of participants) {
        if (participant.socketId === socket.id) continue;
        updateParticipant(participant.socketId, { ...participant, label: createPeerLabel(participant) });
      }

      for (const participant of participants) {
        if (participant.socketId === socket.id) continue;
        await createOfferForParticipant(participant);
      }
    };

    const handlePeerJoined = ({ participant }) => {
      if (!participant || participant.socketId === socket.id) return;
      console.debug(`${DEBUG_PREFIX} peer joined`, participant);
      updateDiagnostics({
        category: "peer-joined",
        title: "Peer joined room",
        detail: `${participant.displayName || participant.socketId} joined. Creating peer connection.`,
        level: "info",
      });
      updateParticipant(participant.socketId, { ...participant, label: createPeerLabel(participant) });
    };

    const handleOffer = async ({ from, participant, sdp }) => {
      if (!from || !sdp) return;

      console.debug(`${DEBUG_PREFIX} received offer`, from);
      updateDiagnostics({
        category: "offer",
        title: "Received WebRTC offer",
        detail: `Negotiating connection with ${participant?.displayName || from}.`,
        level: "info",
      });
      const nextParticipant = {
        socketId: from,
        ...participant,
      };

      const peerConnection = await createPeerConnection(nextParticipant);

      if (peerConnection.signalingState !== "stable") {
        await peerConnection.setLocalDescription({ type: "rollback" }).catch(() => {});
      }

      await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      await flushPendingIceCandidates(from);

      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      socket.emit("answer", {
        roomId,
        to: from,
        sdp: peerConnection.localDescription,
      });
    };

    const handleAnswer = async ({ from, sdp }) => {
      if (!from || !sdp) return;

      console.debug(`${DEBUG_PREFIX} received answer`, from);
      updateDiagnostics({
        category: "answer",
        title: "Received WebRTC answer",
        detail: `Remote description set for peer ${from}.`,
        level: "info",
      });
      const peerConnection = peersRef.current.get(from);
      if (!peerConnection) return;

      await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      await flushPendingIceCandidates(from);
    };

    const handleIceCandidate = async ({ from, candidate }) => {
      if (!from || !candidate) return;

      console.debug(`${DEBUG_PREFIX} received ICE candidate`, from);
      console.debug(`${DEBUG_PREFIX} ICE candidate type`, from, getCandidateType(candidate));
      updateDiagnostics({
        category: "ice-candidate",
        title: "ICE candidate received",
        detail: `Received ${getCandidateType(candidate)} candidate from peer ${from}.`,
        level: "info",
      });
      const peerConnection = peersRef.current.get(from);
      if (!peerConnection?.remoteDescription) {
        const queued = pendingIceCandidatesRef.current.get(from) || [];
        queued.push(candidate);
        pendingIceCandidatesRef.current.set(from, queued);
        return;
      }

      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        console.error(`${DEBUG_PREFIX} failed to add ICE candidate`, from, error);
      }
    };

    const handlePeerLeft = ({ socketId: peerSocketId }) => {
      if (!peerSocketId) return;
      updateDiagnostics({
        category: "peer-left",
        title: "Peer left room",
        detail: `Peer ${peerSocketId} disconnected or left the room.`,
        level: "warning",
      });
      closePeerConnection(peerSocketId);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("room-users", handleRoomState);
    socket.on("user-joined", handlePeerJoined);
    socket.on("offer", handleOffer);
    socket.on("answer", handleAnswer);
    socket.on("ice-candidate", handleIceCandidate);
    socket.on("user-left", handlePeerLeft);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("room-users", handleRoomState);
      socket.off("user-joined", handlePeerJoined);
      socket.off("offer", handleOffer);
      socket.off("answer", handleAnswer);
      socket.off("ice-candidate", handleIceCandidate);
      socket.off("user-left", handlePeerLeft);
      handleLeave();
    };
  }, [
    closePeerConnection,
    createOfferForParticipant,
    createPeerConnection,
    displayName,
    ensureLocalStream,
    flushPendingIceCandidates,
    handleLeave,
    roomId,
      updateParticipant,
      updateDiagnostics,
      updateStatus,
    ]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const nextMuted = !muted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMuted(nextMuted);
  }, [muted]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const nextCameraOff = !cameraOff;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = !nextCameraOff;
    });
    setCameraOff(nextCameraOff);
  }, [cameraOff]);

  const replaceOutgoingVideoTrack = useCallback(async (nextTrack) => {
    for (const peerConnection of peersRef.current.values()) {
      const sender = peerConnection.getSenders().find((item) => item.track?.kind === "video");
      if (sender) {
        await sender.replaceTrack(nextTrack);
      }
    }
  }, []);

  const shareScreen = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error("Screen sharing is not supported in this browser.");
    }

    const displayStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
    });

    const screenTrack = displayStream.getVideoTracks()[0];
    const localStream = await ensureLocalStream();
    const currentCameraTrack = localStream.getVideoTracks()[0];

    await replaceOutgoingVideoTrack(screenTrack);

    if (currentCameraTrack) {
      localStream.removeTrack(currentCameraTrack);
      currentCameraTrack.stop();
    }

    localStream.addTrack(screenTrack);
    attachLocalStream(localStream);

    screenTrack.onended = async () => {
      const cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const cameraTrack = cameraStream.getVideoTracks()[0];

      await replaceOutgoingVideoTrack(cameraTrack);

      localStream.removeTrack(screenTrack);
      localStream.addTrack(cameraTrack);
      attachLocalStream(localStream);
    };
  }, [attachLocalStream, ensureLocalStream, replaceOutgoingVideoTrack]);

  const startRecording = useCallback(() => {
    if (!localStreamRef.current) return;

    const mixedStream = new MediaStream();
    localStreamRef.current.getTracks().forEach((track) => mixedStream.addTrack(track));
    remotePeers.forEach((peer) => {
      peer.stream?.getTracks().forEach((track) => mixedStream.addTrack(track));
    });

    const mediaRecorder = new MediaRecorder(mixedStream, {
      mimeType: "video/webm;codecs=vp9,opus",
    });

    mediaRecorderRef.current = mediaRecorder;
    recordedChunksRef.current = [];

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        recordedChunksRef.current.push(event.data);
      }
    };

    mediaRecorder.onstop = async () => {
      const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
      const file = new File([blob], `meeting-${Date.now()}.webm`, { type: "video/webm" });
      const formData = new FormData();
      formData.append("file", file);

      try {
        await fetch(`${getApiBaseUrl()}/recordings`, {
          method: "POST",
          body: formData,
          credentials: "include",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
          },
        });
      } catch (error) {
        console.error(`${DEBUG_PREFIX} recording upload failed`, error);
      }
    };

    mediaRecorder.start(1000);
    setRecording(true);
  }, [remotePeers]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }

    setRecording(false);
  }, []);

  return {
    connectionStatus,
    mediaError,
    localVideoRef,
    remotePeers,
    diagnostics,
    iceTransportMode,
    muted,
    cameraOff,
    recording,
    toggleMute,
    toggleCamera,
    shareScreen,
    startRecording,
    stopRecording,
    leave: handleLeave,
  };
};
