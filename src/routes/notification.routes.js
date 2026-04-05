// backend/routes/notification.routes.js
import express from "express";
import { 
  getNotifications, 
  getUnreadNotificationCount, 
  markNotificationAsRead, 
  markAllNotificationsAsRead 
} from "../controllers/notification.controller.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

// Get notifications for logged-in user
router.get("/", protect, getNotifications);

// Get unread notification count
router.get("/count", protect, getUnreadNotificationCount);

// Mark specific notification as read
router.put("/:id/read", protect, markNotificationAsRead);

// Mark all notifications as read
router.put("/mark-all-read", protect, markAllNotificationsAsRead);

export default router;
