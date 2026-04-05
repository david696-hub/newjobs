// Import the Notification model from the models directory
// This model defines the structure and methods for notification documents in MongoDB
import Notification from "../models/notification.model.js";
import { normalizeUserMedia } from "../utils/mediaUrls.js";

/**
 * GET NOTIFICATIONS CONTROLLER
 * Purpose: Retrieves all notifications for the authenticated user
 * Route: GET /api/notifications
 * Authentication: Required (uses req.user.id from auth middleware)
 * Returns: Array of notification objects with populated sender and job details
 */
export const getNotifications = async (req, res) => {
  try {
    // Query MongoDB to find all notifications where the recipient matches the authenticated user's ID
    // The req.user.id comes from the authentication middleware that verifies the JWT token
    const notifications = await Notification.find({ recipient: req.user.id })
      // Populate the 'sender' field with username and email from the User collection
      // This replaces the sender ObjectId with actual user data for the frontend
      .populate('sender', 'username email role profilePicture')
      // Populate the 'job' field with title and company from the Job collection
      // This provides job context when the notification is job-related
      .populate('job', 'title company')
      // Sort notifications by creation date in descending order (newest first)
      // -1 means descending, 1 would mean ascending
      .sort({ createdAt: -1 });

    res.json(
      notifications.map((notification) => {
        const plain = typeof notification.toObject === "function" ? notification.toObject() : notification;
        return {
          ...plain,
          sender: plain.sender ? normalizeUserMedia(req, plain.sender) : plain.sender,
        };
      })
    );
  } catch (err) {
    // Log any database or server errors to the console for debugging
    console.error("Get notifications error:", err);
    // Send a 500 Internal Server Error response with error message
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET UNREAD NOTIFICATION COUNT CONTROLLER
 * Purpose: Returns the count of unread notifications for the authenticated user
 * Route: GET /api/notifications/unread-count
 * Authentication: Required
 * Returns: Object with count property indicating number of unread notifications
 */
export const getUnreadNotificationCount = async (req, res) => {
  try {
    // Count documents in the Notification collection that match two conditions:
    // 1. recipient field equals the authenticated user's ID
    // 2. read field is false (indicating unread status)
    const count = await Notification.countDocuments({ 
      recipient: req.user.id, 
      read: false 
    });
    
    // Return the count as JSON - frontend uses this for notification badges/indicators
    res.json({ count });
  } catch (err) {
    // Log error and return server error response
    console.error("Get unread notification count error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * MARK SINGLE NOTIFICATION AS READ CONTROLLER
 * Purpose: Marks a specific notification as read for the authenticated user
 * Route: PUT /api/notifications/:id/read
 * Authentication: Required
 * Parameters: id (notification ID from URL params)
 * Returns: Success message and updated notification object
 */
export const markNotificationAsRead = async (req, res) => {
  try {
    // Find and update a notification document that matches both:
    // 1. _id field equals the notification ID from URL parameters (req.params.id)
    // 2. recipient field equals the authenticated user's ID (security check)
    // Set the 'read' field to true and return the updated document
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { read: true },
      { new: true } // This option returns the updated document instead of the original
    );

    // If no notification was found (either doesn't exist or user doesn't own it)
    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    // Return success message and the updated notification object
    res.json({ message: "Notification marked as read", notification });
  } catch (err) {
    // Log error and return server error response
    console.error("Mark notification as read error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * MARK ALL NOTIFICATIONS AS READ CONTROLLER
 * Purpose: Marks all unread notifications as read for the authenticated user
 * Route: PUT /api/notifications/mark-all-read
 * Authentication: Required
 * Returns: Success message confirming all notifications were marked as read
 */
export const markAllNotificationsAsRead = async (req, res) => {
  try {
    // Update multiple notification documents that match both conditions:
    // 1. recipient field equals the authenticated user's ID
    // 2. read field is false (only update unread notifications)
    // Set the 'read' field to true for all matching documents
    await Notification.updateMany(
      { recipient: req.user.id, read: false },
      { read: true }
    );

    // Return success message - frontend typically refreshes notification list after this
    res.json({ message: "All notifications marked as read" });
  } catch (err) {
    // Log error and return server error response
    console.error("Mark all notifications as read error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
