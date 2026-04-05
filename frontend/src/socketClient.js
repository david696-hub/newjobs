import { io } from "socket.io-client";
import { getBackendOrigin } from "./config/realtime";

const SIGNALING_URL = getBackendOrigin();

let socket = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(SIGNALING_URL, {
      autoConnect: false,
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });

    socket.on("connect_error", (err) => {
      console.error("Socket connect error:", err?.message || err);
    });
  }

  socket.auth = {
    token: localStorage.getItem("token") || null,
    userId: localStorage.getItem("userId") || null,
    username: localStorage.getItem("username") || null,
  };

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
  }
};

export const getSignalingUrl = () => SIGNALING_URL;

export default getSocket;
