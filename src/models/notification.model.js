// NOTIFICATION MODEL - Defines the structure for notification documents in MongoDB
// This model is used by the notification controller to store and retrieve notifications
import mongoose from "mongoose";

// Define the schema (structure) for notification documents in the database
const notificationSchema = new mongoose.Schema({
  // RECIPIENT FIELD: References the User who will receive this notification
  // ObjectId type creates a relationship to the User collection
  // Required field - every notification must have a recipient
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // Job owner or notification receiver
  
  // SENDER FIELD: References the User who triggered this notification (optional)
  // Used when notifications are created by user actions (like job applications)
  // Not required because some notifications might be system-generated
  sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // User who performed the action (e.g., applicant)
  
  // JOB FIELD: References a Job document when notification is job-related (optional)
  // Links notifications to specific job postings for context
  // Used in job application notifications, job updates, etc.
  job: { type: mongoose.Schema.Types.ObjectId, ref: "Job" },
  
  // MESSAGE FIELD: The actual notification text displayed to the user
  // Required field - every notification needs a message
  // Contains human-readable text like "John applied to your Software Engineer position"
  message: { type: String, required: true },

  type: {
    type: String,
    enum: ["general", "job_application", "role_request", "flagged_content", "system", "shortlist", "interview_response"],
    default: "general",
  },

  link: { type: String },
  
  // READ STATUS FIELD: Tracks whether the user has seen this notification
  // Boolean field that defaults to false (unread)
  // Used by frontend to show unread notification badges and styling
  read: { type: Boolean, default: false },
  
  // TIMESTAMP FIELD: When this notification was created
  // Automatically set to current date/time when document is created
  // Used for sorting notifications (newest first) and displaying relative time
  createdAt: { type: Date, default: Date.now },
});

// Export the Notification model for use in controllers and other parts of the application
// This creates a MongoDB collection called "notifications" (mongoose pluralizes the model name)
export default mongoose.model("Notification", notificationSchema);
