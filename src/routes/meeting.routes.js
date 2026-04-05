import express from "express";
import { 
  scheduleMeeting, 
  getScheduledMeetings, 
  getMeetingById, 
  updateMeetingStatus, 
  cancelMeeting,
  getMeetingInvite,
  checkMeetingAvailability
} from "../controllers/meeting.controller.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Schedule a new meeting
router.post("/schedule", protect, scheduleMeeting);
// Check availability for a proposed time
router.post("/availability-check", protect, checkMeetingAvailability);

// Get all scheduled meetings for the authenticated user
router.get("/scheduled", protect, getScheduledMeetings);

// Get meeting by ID
router.get("/:meetingId", getMeetingById);

// Download meeting calendar invite (.ics)
router.get("/:meetingId/invite.ics", getMeetingInvite);

// Update meeting status
router.put("/:meetingId/status", protect, updateMeetingStatus);

// Cancel meeting
router.delete("/:meetingId", protect, cancelMeeting);

export default router;
