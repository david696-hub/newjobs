import crypto from "crypto";
import jwt from "jsonwebtoken";

// Enhanced Socket.IO server for video calling and WebRTC signaling
let ioInstance = null;

// Enhanced state management
const onlineUsers = new Map(); // userId -> Set<socketId>
const socketUsers = new Map(); // socketId -> userId
const socketProfiles = new Map(); // socketId -> { userId, username, displayName, avatar }
const activeCalls = new Map(); // roomId -> { initiator, participants, startTime }
const callRooms = new Map(); // roomId -> Map<socketId, participant>

const DEBUG_PREFIX = "[enhanced-socket]";

const buildGuestId = () => `guest-${crypto.randomUUID()}`;

const getSocketIdsForUser = (userId) => onlineUsers.get(String(userId)) || new Set();

const updateOnlineUser = (userId) => {
  const sockets = getSocketIdsForUser(userId);
  if (sockets.size === 0) {
    onlineUsers.delete(String(userId));
    return;
  }
  onlineUsers.set(String(userId), Array.from(sockets)[sockets.size - 1] || Array.from(sockets)[0]);
};

const broadcastOnlineUsers = (io) => {
  io.emit("online-users", Array.from(onlineUsers.keys()));
};

const getParticipantForSocket = (socket) => {
  const profile = socketProfiles.get(socket.id) || {};
  return {
    socketId: socket.id,
    userId: profile.userId || socket.userId || null,
    username: profile.username || null,
    displayName: profile.displayName || profile.username || profile.userId || "Guest",
    avatar: profile.avatar || null,
    joinedAt: new Date(),
  };
};

const emitToSocket = (io, socketId, events) => {
  if (!socketId) return;
  
  events.forEach(({ name, payload }) => {
    io.to(socketId).emit(name, payload);
  });
};

const emitToUserSockets = (io, userId, events) => {
  for (const socketId of getSocketIdsForUser(userId)) {
    emitToSocket(io, socketId, events);
  }
};

// Enhanced call signaling
const initiateCall = (io, socket, { targetUserId, roomId, callerName, callerAvatar }) => {
  const targetSockets = getSocketIdsForUser(targetUserId);
  
  if (targetSockets.length === 0) {
    socket.emit("call-error", { 
      error: "User is not online", 
      targetUserId 
    });
    return { success: false, error: "User is not online" };
  }

  const callPayload = {
    from: socket.userId,
    roomId,
    callerName: callerName || socketProfiles.get(socket.id)?.displayName || socket.userId,
    callerAvatar: callerAvatar || socketProfiles.get(socket.id)?.avatar || null,
    displayName: callerName || socketProfiles.get(socket.id)?.displayName || socket.userId,
    timestamp: new Date(),
  };

  // Send to all target user's sockets
  emitToUserSockets(io, targetUserId, [
    { name: "incoming-call", payload: callPayload },
    { name: "call:ringing", payload: callPayload }
  ]);

  // Track the call
  activeCalls.set(roomId, {
    initiator: socket.userId,
    participants: new Map([[socket.userId, getParticipantForSocket(socket)]]),
    startTime: new Date(),
    status: 'ringing'
  });

  console.log(`${DEBUG_PREFIX} Call initiated from ${socket.userId} to ${targetUserId} in room ${roomId}`);
  
  return { 
    success: true, 
    roomId,
    targetSockets: targetSockets.length 
  };
};

const acceptCall = (io, socket, { roomId }) => {
  const call = activeCalls.get(roomId);
  if (!call) {
    socket.emit("call-error", { error: "Call not found", roomId });
    return;
  }

  // Update call status
  call.status = 'active';
  call.participants.set(socket.userId, getParticipantForSocket(socket));
  activeCalls.set(roomId, call);

  // Notify all participants
  const acceptPayload = {
    from: socket.userId,
    roomId,
    displayName: socketProfiles.get(socket.id)?.displayName || socket.userId,
    acceptedAt: new Date(),
  };

  call.participants.forEach((participant, participantSocketId) => {
    if (participantSocketId !== socket.id) {
      emitToSocket(io, participantSocketId, [
        { name: "call-accepted", payload: acceptPayload },
        { name: "call:accepted", payload: acceptPayload }
      ]);
    }
  });

  console.log(`${DEBUG_PREFIX} Call accepted in room ${roomId} by ${socket.userId}`);
};

const declineCall = (io, socket, { roomId, reason = "declined" }) => {
  const call = activeCalls.get(roomId);
  if (!call) {
    socket.emit("call-error", { error: "Call not found", roomId });
    return;
  }

  const declinePayload = {
    from: socket.userId,
    roomId,
    reason,
    displayName: socketProfiles.get(socket.id)?.displayName || socket.userId,
    declinedAt: new Date(),
  };

  // Notify all participants
  call.participants.forEach((participant, participantSocketId) => {
    emitToSocket(io, participantSocketId, [
      { name: "call-declined", payload: declinePayload },
      { name: "call:declined", payload: declinePayload }
    ]);
  });

  // Clean up call
  activeCalls.delete(roomId);
  
  console.log(`${DEBUG_PREFIX} Call declined in room ${roomId} by ${socket.userId}, reason: ${reason}`);
};

const joinVideoRoom = (io, socket, { roomId, displayName }) => {
  const participant = {
    ...getParticipantForSocket(socket),
    displayName: displayName || getParticipantForSocket(socket).displayName,
  };

  // Add to room
  if (!callRooms.has(roomId)) {
    callRooms.set(roomId, new Map());
  }
  callRooms.get(roomId).set(socket.id, participant);

  // Join socket room
  socket.join(roomId);

  // Get all participants
  const participants = Array.from(callRooms.get(roomId).values());

  // Notify all participants
  callRooms.get(roomId).forEach((existingParticipant, participantSocketId) => {
    emitToSocket(io, participantSocketId, [
      { name: "room-users", payload: { roomId, users: participants } },
      { name: "webrtc:room-state", payload: { roomId, participants } }
    ]);
  });

  // Notify about new user
  io.to(roomId).emit("user-joined", { roomId, user: participant });

  console.log(`${DEBUG_PREFIX} ${participant.displayName} joined video room ${roomId}`);
  
  return {
    success: true,
    roomId,
    participants
  };
};

const leaveVideoRoom = (io, socket, { roomId }) => {
  const participants = callRooms.get(roomId);
  if (!participants?.has(socket.id)) {
    return { success: false, error: "Not in room" };
  }

  const participant = participants.get(socket.id);
  participants.delete(socket.id);
  socket.leave(roomId);

  // Notify remaining participants
  const remainingParticipants = Array.from(participants.values());
  
  remainingParticipants.forEach((remainingParticipant, participantSocketId) => {
    emitToSocket(io, participantSocketId, [
      { name: "room-users", payload: { roomId, users: remainingParticipants } },
      { name: "webrtc:room-state", payload: { roomId, participants: remainingParticipants } }
    ]);
  });

  io.to(roomId).emit("user-left", { roomId, user: participant });

  // Clean up empty rooms
  if (participants.size === 0) {
    callRooms.delete(roomId);
    activeCalls.delete(roomId);
  }

  console.log(`${DEBUG_PREFIX} ${participant.displayName} left video room ${roomId}`);
  
  return { success: true, remainingParticipants };
};

// WebRTC signaling handlers
const handleWebRTCOffer = (io, socket, { to, sdp }) => {
  const payload = {
    roomId: Array.from(socketRooms.entries()).find(([_, participants]) => 
      participants.has(socket.id) && participants.has(to)
    )?.[0] || "unknown",
    from: socket.userId,
    participant: getParticipantForSocket(socket),
    sdp,
    timestamp: new Date(),
  };

  emitToSocket(io, to, [
    { name: "webrtc:offer", payload },
    { name: "offer", payload }
  ]);

  console.log(`${DEBUG_PREFIX} Offer sent from ${socket.userId} to ${to}`);
};

const handleWebRTCAnswer = (io, socket, { to, sdp }) => {
  const payload = {
    roomId: Array.from(socketRooms.entries()).find(([_, participants]) => 
      participants.has(socket.id) && participants.has(to)
    )?.[0] || "unknown",
    from: socket.userId,
    participant: getParticipantForSocket(socket),
    sdp,
    timestamp: new Date(),
  };

  emitToSocket(io, to, [
    { name: "webrtc:answer", payload },
    { name: "answer", payload }
  ]);

  console.log(`${DEBUG_PREFIX} Answer sent from ${socket.userId} to ${to}`);
};

const handleWebRTCIceCandidate = (io, socket, { to, candidate }) => {
  const payload = {
    roomId: Array.from(socketRooms.entries()).find(([_, participants]) => 
      participants.has(socket.id) && participants.has(to)
    )?.[0] || "unknown",
    from: socket.userId,
    participant: getParticipantForSocket(socket),
    candidate,
    timestamp: new Date(),
  };

  emitToSocket(io, to, [
    { name: "webrtc:ice-candidate", payload },
    { name: "ice-candidate", payload }
  ]);

  console.log(`${DEBUG_PREFIX} ICE candidate sent from ${socket.userId} to ${to}`);
};

const registerSocket = (socket) => {
  const userId = String(socket.userId || buildGuestId());
  const username = socket.handshake.auth?.username || null;
  const displayName = socket.handshake.auth?.displayName || username || userId;
  const avatar = socket.handshake.auth?.avatar || null;

  socket.userId = userId;
  socketUsers.set(socket.id, userId);
  socketProfiles.set(socket.id, { userId, username, displayName, avatar });

  const sockets = getSocketIdsForUser(userId) || new Set();
  sockets.add(socket.id);
  onlineUsers.set(userId, Array.from(sockets)[sockets.size - 1] || Array.from(sockets)[0]);
  
  console.log(`${DEBUG_PREFIX} User registered: ${displayName} (${userId})`);
};

const unregisterSocket = (socket) => {
  // Leave all video rooms
  const userRooms = Array.from(socketRooms.entries()).filter(([_, participants]) => 
    participants.has(socket.id)
  );
  
  userRooms.forEach(([roomId, _]) => {
    leaveVideoRoom(ioInstance, socket, { roomId });
  });

  const userId = socketUsers.get(socket.id);
  if (userId) {
    const sockets = getSocketIdsForUser(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(userId);
      }
    }
  }

  socketUsers.delete(socket.id);
  socketProfiles.delete(socket.id);
  
  console.log(`${DEBUG_PREFIX} User unregistered: ${userId}`);
};

const attachAuth = (io) => {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token ||
                 socket.handshake.headers?.authorization?.split(" ")[1] ||
                 null;

    const isProduction = process.env.NODE_ENV === "production";

    if (!token && isProduction) {
      return next(new Error("Authentication required"));
    }

    if (!token) {
      // Allow guest access for development
      socket.userId = buildGuestId();
      return next();
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = String(decoded.id);
      return next();
    } catch (error) {
      if (!isProduction) {
        // Allow guest access in development
        socket.userId = buildGuestId();
        return next();
      }
      return next(new Error("Invalid authentication token"));
    }
  });
};

export const initEnhancedSocket = (io) => {
  ioInstance = io;
  attachAuth(io);

  io.on("connection", (socket) => {
    console.log(`${DEBUG_PREFIX} New connection: ${socket.id}`);
    registerSocket(socket);

    // Enhanced call handlers
    socket.on("call-user", (data) => {
      const result = initiateCall(io, socket, data);
      socket.emit("call-initiated", result);
    });

    socket.on("call-accept", (data) => {
      acceptCall(io, socket, data);
    });

    socket.on("call-decline", (data) => {
      declineCall(io, socket, data);
    });

    // Enhanced video room handlers
    socket.on("join-room", (data) => {
      const result = joinVideoRoom(io, socket, data);
      socket.emit("room-joined", result);
    });

    socket.on("leave-room", (data) => {
      const result = leaveVideoRoom(io, socket, data);
      socket.emit("room-left", result);
    });

    // WebRTC signaling handlers
    socket.on("webrtc:offer", (data) => {
      handleWebRTCOffer(io, socket, data);
    });

    socket.on("webrtc:answer", (data) => {
      handleWebRTCAnswer(io, socket, data);
    });

    socket.on("webrtc:ice-candidate", (data) => {
      handleWebRTCIceCandidate(io, socket, data);
    });

    // Legacy compatibility
    socket.on("offer", (data) => {
      handleWebRTCOffer(io, socket, data);
    });

    socket.on("answer", (data) => {
      handleWebRTCAnswer(io, socket, data);
    });

    socket.on("ice-candidate", (data) => {
      handleWebRTCIceCandidate(io, socket, data);
    });

    socket.on("disconnect", (reason) => {
      console.log(`${DEBUG_PREFIX} Disconnected: ${socket.id}, reason: ${reason}`);
      unregisterSocket(socket);
      broadcastOnlineUsers(io);
    });

    // Status and diagnostics
    socket.on("get-room-status", () => {
      const userRooms = Array.from(socketRooms.entries()).filter(([_, participants]) => 
        participants.has(socket.id)
      );
      
      socket.emit("room-status", {
        activeRooms: userRooms.map(([roomId, _]) => roomId),
        onlineUsers: Array.from(onlineUsers.keys()),
        activeCalls: Array.from(activeCalls.entries()).map(([roomId, call]) => ({
          roomId,
          status: call.status,
          participantCount: call.participants.size,
          startTime: call.startTime
        }))
      });
    });
  });

  // Broadcast online users periodically
  setInterval(() => {
    broadcastOnlineUsers(io);
  }, 30000); // Every 30 seconds

  return io;
};

export const getEnhancedIO = () => ioInstance;
