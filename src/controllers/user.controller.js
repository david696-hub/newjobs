// USER CONTROLLER - Handles user profile management and user data operations
// Manages profiles, admin listing, updates with file uploads, and deletions
import User from "../models/User.js";
import Post from "../models/post.model.js";
import Job from "../models/Job.js";
import Message from "../models/message.model.js";
import Notification from "../models/notification.model.js";
import path from "path";
import { trimVideoToMaxSeconds } from "../utils/videoTrim.js";
import { normalizeUserMedia } from "../utils/mediaUrls.js";

// ===================== PUBLIC/PROTECTED ENDPOINTS ===================== //

// GET /api/users/:id
export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json(normalizeUserMedia(req, user));
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// GET /api/users
export const getAllUsers = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const users = await User.find({ _id: { $ne: currentUserId } })
      .select("-password -email")
      .sort({ createdAt: -1 });

    const usersWithUrls = users.map((user) => normalizeUserMedia(req, user));

    res.json(usersWithUrls);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// PUT /api/users/:id
export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user.id !== id) return res.status(403).json({ message: "Unauthorized" });

    const allowedUpdates = [
      "username",
      "headline",
      "location",
      "bio",
      "experience",
      "education",
      "socialLinks",
    ];

    const updates = {};
    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (["experience", "education", "socialLinks"].includes(field)) {
          try {
            updates[field] = typeof req.body[field] === "string" ? JSON.parse(req.body[field]) : req.body[field];
          } catch (err) {
            // Ignore malformed JSON
          }
        } else {
          updates[field] = req.body[field];
        }
      }
    });

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    if (req.files) {
      if (req.files.profilePicture && req.files.profilePicture[0]) {
        updates.profilePicture = `${baseUrl}/uploads/${req.files.profilePicture[0].filename}`;
      }
      if (req.files.coverPicture && req.files.coverPicture[0]) {
        updates.coverPicture = `${baseUrl}/uploads/${req.files.coverPicture[0].filename}`;
      }
      if (req.files.videoBio && req.files.videoBio[0]) {
        const file = req.files.videoBio[0];
        const filePath = path.join(process.cwd(), "uploads", file.filename);
        await trimVideoToMaxSeconds(filePath, 30);
        updates.videoBio = `${baseUrl}/uploads/${file.filename}`;
      }
    }

    const updatedUser = await User.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true }).select("-password");
    res.json(normalizeUserMedia(req, updatedUser));
  } catch (err) {
    console.error("Update user error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// DELETE /api/users/:id
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user.id !== id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Unauthorized" });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    await Post.deleteMany({ postedBy: id }).catch(() => {});
    await Job.deleteMany({ postedBy: id }).catch(() => {});
    await Message.deleteMany({ $or: [{ sender: id }, { receiver: id }] }).catch(() => {});
    await Notification.deleteMany({ $or: [{ recipient: id }, { sender: id }] }).catch(() => {});

    await User.findByIdAndDelete(id);
    return res.json({ success: true, message: "Account deleted successfully" });
  } catch (err) {
    console.error("Delete user error:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ===================== ADMIN ENDPOINTS ===================== //

// GET /api/users/admin/list
export const adminListUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search = "" } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { username: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [items, total] = await Promise.all([
      User.find(query).select("-password").sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      User.countDocuments(query),
    ]);

    res.json({ items, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// PUT /api/users/:id/role
export const adminUpdateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    if (!['user','admin'].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    const updated = await User.findByIdAndUpdate(id, { $set: { role } }, { new: true }).select("-password");
    if (!updated) return res.status(404).json({ message: "User not found" });
    res.json({ message: "Role updated", user: updated });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};
