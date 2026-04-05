// MAIN SERVER FILE - HTTP + Socket.IO for Job Portal Backend

import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import multer from "multer";
import { initSocket } from "./socket/socket.js";

// IMPORT CONFIGURATION AND ROUTE MODULES
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.js";
import jobRoutes from "./routes/job.routes.js";
import postRoutes from "./routes/posts.routes.js";
import messageRoutes from "./routes/message.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import userRoutes from "./routes/user.routes.js";
import meetingRoutes from "./routes/meeting.routes.js";
import availabilityRoutes from "./routes/availability.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import roleRequestRoutes from "./routes/roleRequest.routes.js";
import healthRoutes from "./routes/health.routes.js";
import employerRoutes from "./routes/employer.routes.js";
import { createCorsConfig } from "./config/cors.js";

// ENV & DB
dotenv.config();
connectDB().then((connected) => {
  if (!connected) {
    console.warn(
      "MongoDB is unavailable. API started in degraded mode; database-backed routes may fail until the connection is restored.",
    );
  }
});

// EXPRESS APP
const app = express();
app.set("trust proxy", 1);

// CORS CONFIG
const { corsOptions, socketCorsOptions, isAllowedOrigin, allowedHeaders, allowedMethods } =
  createCorsConfig();

app.use(cors(corsOptions));

// Ensure preflight requests get handled for any path (helps Socket.IO polling preflight)
app.options("*", (req, res) => {
  const origin = req.headers.origin;

  if (isAllowedOrigin(origin)) {
    if (origin) {
      res.header("Access-Control-Allow-Origin", origin);
      res.header("Vary", "Origin");
    }

    res.header("Access-Control-Allow-Credentials", "true");
    res.header("Access-Control-Allow-Methods", allowedMethods.join(","));
    res.header("Access-Control-Allow-Headers", allowedHeaders.join(","));
    return res.sendStatus(204);
  }

  return res.sendStatus(403);
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/users", userRoutes);
app.use("/api/meetings", meetingRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/role-requests", roleRequestRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/employer", employerRoutes);

// STATIC FILES
app.use("/", express.static(path.join(process.cwd(), "public")));
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use("/recordings", express.static(path.join(process.cwd(), "recordings")));

// START SERVER
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || "0.0.0.0";
const server = http.createServer(app);

server.listen(PORT, HOST, () => {
  console.log(`HTTP Server + Socket.IO running on http://${HOST}:${PORT}`);
  console.log(`Try: http://localhost:${PORT}`);
});

// SOCKET.IO
const io = new SocketIOServer(server, {
  cors: socketCorsOptions,
});

// FILE UPLOAD
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "recordings/"),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}${ext}`;
    cb(null, name);
  }
});
const upload = multer({ storage });
app.post("/api/recordings", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, message: "No file uploaded" });
  res.json({ ok: true, path: `/recordings/${req.file.filename}` });
});

// DEFAULT ROUTE
app.get("/", (req, res) => res.send("API is running..."));

// CENTRALIZED ERROR HANDLING
app.use((err, req, res, next) => {
  console.error("Unhandled API error:", err?.stack || err);

  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ message: "Invalid JSON request body" });
  }

  return res.status(err.status || 500).json({
    message: err.publicMessage || "Server error",
  });
});

initSocket(io);
