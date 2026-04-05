// backend/src/routes/message.routes.js
import express from "express";
import { 
  sendMessage, 
  getMessages, 
  getConversations,
  markDelivered 
} from "../controllers/message.controller.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

// 📌 Get list of conversations
router.get("/conversations/list", protect, getConversations);

// 📩 Send a new message
router.post("/", protect, sendMessage);

// 💬 Get messages between two users
router.get("/:receiverId", protect, getMessages);

// 🟢 Mark message as delivered
router.patch("/status/delivered/:messageId", protect, markDelivered);

export default router;
