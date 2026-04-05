import crypto from "crypto";
import jwt from "jsonwebtoken";
import Message from "../models/message.model.js";

let ioInstance = null;

export const onlineUsers = new Map(); // userId -> latest socketId

const userSocketIds = new Map(); // userId -> Set<socketId>
const socketUsers = new Map(); // socketId -> userId
const socketProfiles = new Map(); // socketId -> { userId, username, displayName }
const roomParticipants = new Map(); // roomId -> Map<socketId, participant>
const socketRooms = new Map(); // socketId -> Set<roomId>
const localP2PRooms = new Map(); // roomId -> Map<socketId, participant>
const localP2PSocketRooms = new Map(); // socketId -> Set<roomId>

const DEBUG_PREFIX = "[socket]";

const buildGuestId = () => `guest-${crypto.randomUUID()}`;

const getSocketIdsForUser = (userId) => userSocketIds.get(String(userId)) || new Set();

const updateOnlineUser = (userId) => {
  const sockets = getSocketIdsForUser(userId);
  if (sockets.size === 0) {
    onlineUsers.delete(String(userId));
    return;
  }

  onlineUsers.set(String(userId), Array.from(sockets)[sockets.size - 1] || Array.from(sockets)[0]);
};

const broadcastOnlineUsers = (io) => {
  io.emit("onlineUsers", Array.from(userSocketIds.keys()));
};

const ensureSocketRooms = (socketId) => {
  if (!socketRooms.has(socketId)) {
    socketRooms.set(socketId, new Set());
  }
  return socketRooms.get(socketId);
};

const ensureLocalP2PSocketRooms = (socketId) => {
  if (!localP2PSocketRooms.has(socketId)) {
    localP2PSocketRooms.set(socketId, new Set());
  }
  return localP2PSocketRooms.get(socketId);
};

const getParticipantForSocket = (socket) => {
  const profile = socketProfiles.get(socket.id) || {};
  return {
    socketId: socket.id,
    userId: profile.userId || socket.userId || null,
    username: profile.username || null,
    displayName: profile.displayName || profile.username || profile.userId || "Guest",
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

const buildRoomStatePayload = (roomId, participants) => ({
  roomId,
  participants,
  users: participants,
});

const emitRoomStateToSocket = (io, socketId, roomId, participants) => {
  const payload = buildRoomStatePayload(roomId, participants);
  emitToSocket(io, socketId, [
    { name: "webrtc:room-state", payload: { roomId, participants } },
    { name: "room-users", payload },
  ]);
};

const emitPeerJoined = (io, roomId, participant) => {
  io.to(roomId).emit("webrtc:peer-joined", { roomId, participant });
  io.to(roomId).emit("user-joined", { roomId, participant, user: participant });
};

const emitPeerLeft = (io, roomId, socket, participant) => {
  const payload = {
    roomId,
    socketId: socket.id,
    userId: socket.userId || null,
    participant,
    user: participant,
  };

  socket.to(roomId).emit("webrtc:peer-left", payload);
  socket.to(roomId).emit("user-left", payload);
};

const emitSignalEvent = (io, eventName, payload) => {
  if (!payload?.to) return;

  const eventPayload = {
    roomId: payload.roomId,
    from: payload.from,
    participant: payload.participant,
    user: payload.participant,
    sdp: payload.sdp,
    candidate: payload.candidate,
  };

  emitToSocket(io, payload.to, [
    { name: `webrtc:${eventName}`, payload: eventPayload },
    { name: eventName, payload: eventPayload },
  ]);
};

const leaveRoom = (io, socket, roomId) => {
  const participants = roomParticipants.get(roomId);
  if (!participants?.has(socket.id)) return;

  const participant = participants.get(socket.id) || getParticipantForSocket(socket);
  participants.delete(socket.id);
  socket.leave(roomId);

  const joinedRooms = socketRooms.get(socket.id);
  if (joinedRooms) {
    joinedRooms.delete(roomId);
    if (joinedRooms.size === 0) {
      socketRooms.delete(socket.id);
    }
  }

  emitPeerLeft(io, roomId, socket, participant);

  if (participants.size === 0) {
    roomParticipants.delete(roomId);
  }
};

const leaveAllRooms = (io, socket) => {
  for (const roomId of Array.from(socketRooms.get(socket.id) || [])) {
    leaveRoom(io, socket, roomId);
  }
};

const leaveLocalP2PRoom = (io, socket, roomId) => {
  const participants = localP2PRooms.get(roomId);
  if (!participants?.has(socket.id)) return;

  participants.delete(socket.id);
  socket.leave(roomId);

  const joinedRooms = localP2PSocketRooms.get(socket.id);
  if (joinedRooms) {
    joinedRooms.delete(roomId);
    if (joinedRooms.size === 0) {
      localP2PSocketRooms.delete(socket.id);
    }
  }

  socket.to(roomId).emit("p2p:user-left", {
    roomId,
    socketId: socket.id,
  });

  if (participants.size === 0) {
    localP2PRooms.delete(roomId);
  }
};

const leaveAllLocalP2PRooms = (io, socket) => {
  for (const roomId of Array.from(localP2PSocketRooms.get(socket.id) || [])) {
    leaveLocalP2PRoom(io, socket, roomId);
  }
};

const registerSocket = (socket) => {
  const userId = String(socket.userId || buildGuestId());
  socket.userId = userId;

  const username = socket.handshake.auth?.username || null;
  const displayName = socket.handshake.auth?.displayName || username || userId;

  socketUsers.set(socket.id, userId);
  socketProfiles.set(socket.id, { userId, username, displayName });

  const sockets = userSocketIds.get(userId) || new Set();
  sockets.add(socket.id);
  userSocketIds.set(userId, sockets);
  updateOnlineUser(userId);
};

const unregisterSocket = (socket) => {
  leaveAllRooms(ioInstance, socket);
  leaveAllLocalP2PRooms(ioInstance, socket);

  const userId = socketUsers.get(socket.id);
  if (userId) {
    const sockets = userSocketIds.get(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        userSocketIds.delete(userId);
      }
    }

    updateOnlineUser(userId);
  }

  socketUsers.delete(socket.id);
  socketProfiles.delete(socket.id);
  socketRooms.delete(socket.id);
  localP2PSocketRooms.delete(socket.id);
};

const forwardToAllUserSockets = (io, userId, eventName, payload) => {
  emitToUserSockets(io, userId, [{ name: eventName, payload }]);
};

const attachAuth = (io) => {
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.split(" ")[1] ||
      null;

    const isProduction = process.env.NODE_ENV === "production";

    if (!token && isProduction) {
      return next(new Error("No token provided"));
    }

    if (!token) {
      socket.userId =
        socket.handshake.auth?.userId ||
        socket.handshake.auth?.username ||
        buildGuestId();
      return next();
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = String(decoded.id);
      return next();
    } catch (error) {
      if (!isProduction) {
        socket.userId =
          socket.handshake.auth?.userId ||
          socket.handshake.auth?.username ||
          buildGuestId();
        return next();
      }

      return next(new Error("Invalid token"));
    }
  });
};

const registerMessagingHandlers = (io, socket) => {
  socket.on("join", (userId) => {
    if (!userId || String(userId) !== String(socket.userId)) {
      return socket.emit("error", { message: "Invalid join request" });
    }

    socket.join(`user_${socket.userId}`);
    broadcastOnlineUsers(io);
  });

  socket.on("sendMessage", async (payload) => {
    try {
      if (!payload?.receiver || !payload?.content) {
        return socket.emit("error", { message: "Invalid message payload" });
      }

      const saved = await Message.create({
        sender: socket.userId,
        receiver: payload.receiver,
        content: payload.content,
        metadata: payload.metadata || {},
        createdAt: new Date(),
      });

      const messagePayload = {
        _id: saved._id,
        sender: saved.sender,
        receiver: saved.receiver,
        content: saved.content,
        metadata: saved.metadata,
        createdAt: saved.createdAt,
      };

      forwardToAllUserSockets(io, payload.receiver, "newMessage", messagePayload);
      forwardToAllUserSockets(io, socket.userId, "messageDelivered", {
        messageId: saved._id,
        to: payload.receiver,
        deliveredAt: new Date(),
      });
    } catch (error) {
      console.error(`${DEBUG_PREFIX} sendMessage error`, error);
      socket.emit("error", { message: "Failed to send message" });
    }
  });

  socket.on("typing", ({ receiverId, isTyping }) => {
    if (!receiverId) return;

    forwardToAllUserSockets(io, receiverId, "userTyping", {
      userId: socket.userId,
      isTyping,
    });
  });

  socket.on("messageRead", async ({ messageId }) => {
    if (!messageId) return;

    const readAt = new Date();
    await Message.findByIdAndUpdate(messageId, { $set: { readAt } }).catch(() => {});
    const meta = await Message.findById(messageId).select("sender").lean().catch(() => null);

    if (meta?.sender) {
      forwardToAllUserSockets(io, String(meta.sender), "messageRead", { messageId, readAt });
    }
  });

  const handleCallUser = ({ targetUserId, roomId, displayName, callerName } = {}, callback) => {
    if (!targetUserId || !roomId) {
      callback?.({ ok: false, error: "targetUserId and roomId are required" });
      return;
    }

    const profile = socketProfiles.get(socket.id) || {};
    const recipientSockets = Array.from(getSocketIdsForUser(targetUserId));

    if (recipientSockets.length === 0) {
      callback?.({ ok: false, error: "Recipient is offline or not connected to signaling" });
      return;
    }

    const payload = {
      from: socket.userId,
      roomId,
      callerName: callerName || displayName || profile.displayName || profile.username || socket.userId,
      displayName: displayName || profile.displayName || profile.username || socket.userId,
    };

    emitToUserSockets(io, targetUserId, [
      { name: "incoming-call", payload },
      { name: "call:incoming", payload },
    ]);

    callback?.({
      ok: true,
      roomId,
      recipientSockets: recipientSockets.length,
    });
  };

  socket.on("call-user", handleCallUser);
  socket.on("call:request", handleCallUser);

  socket.on("call-accept", ({ to, roomId } = {}) => {
    if (!to || !roomId) return;

    const payload = {
      from: socket.userId,
      roomId,
      displayName: socketProfiles.get(socket.id)?.displayName || socket.userId,
    };

    emitToUserSockets(io, to, [
      { name: "call-accepted", payload },
      { name: "call:accepted", payload },
    ]);
  });

  socket.on("call-decline", ({ to, roomId, reason } = {}) => {
    if (!to || !roomId) return;

    const payload = {
      from: socket.userId,
      roomId,
      reason: reason || "declined",
      displayName: socketProfiles.get(socket.id)?.displayName || socket.userId,
    };

    emitToUserSockets(io, to, [
      { name: "call-declined", payload },
      { name: "call:declined", payload },
    ]);
  });
};

const registerWebRtcHandlers = (io, socket) => {
  const handleJoinRoom = (payload = {}, callback) => {
    const roomId = payload.roomId;
    if (!roomId) {
      callback?.({ ok: false, error: "roomId is required" });
      return;
    }

    const joinedRooms = ensureSocketRooms(socket.id);
    const participant = {
      ...getParticipantForSocket(socket),
      displayName: payload.displayName || getParticipantForSocket(socket).displayName,
    };

    socketProfiles.set(socket.id, {
      ...(socketProfiles.get(socket.id) || {}),
      displayName: participant.displayName,
    });

    socket.join(roomId);
    joinedRooms.add(roomId);

    const participants = roomParticipants.get(roomId) || new Map();
    participants.set(socket.id, participant);
    roomParticipants.set(roomId, participants);

    const others = Array.from(participants.values()).filter((item) => item.socketId !== socket.id);

    console.log(`${DEBUG_PREFIX} ${participant.displayName} joined room ${roomId}`);

    emitRoomStateToSocket(io, socket.id, roomId, others);
    emitPeerJoined(io, roomId, participant);

    callback?.({
      ok: true,
      roomId,
      socketId: socket.id,
      participants: others,
      users: others,
    });
  };

  socket.on("join-room", handleJoinRoom);
  socket.on("webrtc:join", handleJoinRoom);

  ["offer", "answer", "ice-candidate"].forEach((eventName) => {
    const handleSignal = (payload = {}) => {
      emitSignalEvent(io, eventName, {
        ...payload,
        from: socket.id,
        participant: getParticipantForSocket(socket),
      });
    };

    socket.on(eventName, handleSignal);
    socket.on(`webrtc:${eventName}`, handleSignal);
  });

  const handleLeaveRoom = ({ roomId } = {}) => {
    if (roomId) {
      leaveRoom(io, socket, roomId);
      return;
    }

    leaveAllRooms(io, socket);
  };

  socket.on("leave-room", handleLeaveRoom);
  socket.on("webrtc:leave", handleLeaveRoom);
};

const registerLocalP2PHandlers = (io, socket) => {
  socket.on("p2p:join-room", ({ roomId, displayName } = {}, callback) => {
    if (!roomId) {
      callback?.({ ok: false, error: "roomId is required" });
      return;
    }

    const participant = {
      socketId: socket.id,
      displayName: displayName || socketProfiles.get(socket.id)?.displayName || "Guest",
    };

    const joinedRooms = ensureLocalP2PSocketRooms(socket.id);
    joinedRooms.add(roomId);
    socket.join(roomId);

    const participants = localP2PRooms.get(roomId) || new Map();
    participants.set(socket.id, participant);
    localP2PRooms.set(roomId, participants);

    const others = Array.from(participants.values()).filter((entry) => entry.socketId !== socket.id);
    socket.emit("p2p:room-users", { roomId, users: others });
    socket.to(roomId).emit("p2p:user-joined", { roomId, user: participant });

    callback?.({ ok: true, roomId, users: others });
  });

  ["offer", "answer", "ice-candidate"].forEach((eventName) => {
    socket.on(`p2p:${eventName}`, (payload = {}) => {
      if (!payload.to) return;

      io.to(payload.to).emit(`p2p:${eventName}`, {
        roomId: payload.roomId,
        from: socket.id,
        sdp: payload.sdp,
        candidate: payload.candidate,
        user: {
          socketId: socket.id,
          displayName: socketProfiles.get(socket.id)?.displayName || "Guest",
        },
      });
    });
  });

  socket.on("p2p:leave-room", ({ roomId } = {}) => {
    if (roomId) {
      leaveLocalP2PRoom(io, socket, roomId);
      return;
    }

    leaveAllLocalP2PRooms(io, socket);
  });
};

export const initSocket = (io) => {
  ioInstance = io;
  attachAuth(io);

  io.on("connection", (socket) => {
    registerSocket(socket);
    console.log(`${DEBUG_PREFIX} connected`, socket.userId, socket.id);
    broadcastOnlineUsers(io);

    registerMessagingHandlers(io, socket);
    registerWebRtcHandlers(io, socket);
    registerLocalP2PHandlers(io, socket);

    socket.on("disconnect", (reason) => {
      console.log(`${DEBUG_PREFIX} disconnected`, socket.userId, socket.id, reason);
      unregisterSocket(socket);
      broadcastOnlineUsers(io);
    });
  });

  return io;
};

export const getIO = () => ioInstance;
