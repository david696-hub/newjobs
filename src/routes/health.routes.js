import express from "express";
import { getHealth, getWebRtcConfig } from "../controllers/health.controller.js";

const router = express.Router();

// GET /api/health
router.get("/", getHealth);
router.get("/webrtc-config", getWebRtcConfig);

export default router;
