// ROLE REQUEST CONTROLLER - Handle role requests from users
import RoleRequest from "../models/RoleRequest.js";
import User from "../models/User.js";
import Notification from "../models/notification.model.js";
import { getIO, onlineUsers } from "../socket/socket.js";
import { normalizeUserMedia } from "../utils/mediaUrls.js";

const normalizeRoleRequest = (req, request) => {
  const plain = typeof request.toObject === "function" ? request.toObject() : request;

  return {
    ...plain,
    user: plain.user ? normalizeUserMedia(req, plain.user) : plain.user,
  };
};

// Submit a role request
export const submitRoleRequest = async (req, res) => {
  try {
    const { requestedRole, reason } = req.body;
    const userId = req.user.id;

    // Validate input
    if (!requestedRole || !["admin", "employer"].includes(requestedRole)) {
      return res
        .status(400)
        .json({ message: "Invalid role. Must be 'admin' or 'employer'" });
    }

    // Check if user already has this role
    const user = await User.findById(userId);
    if (user.role === requestedRole) {
      return res
        .status(400)
        .json({ message: `You already have the ${requestedRole} role` });
    }

    // Check if there's already a pending request
    const existingRequest = await RoleRequest.findOne({
      user: userId,
      requestedRole,
      status: "pending",
    });

    if (existingRequest) {
      return res.status(400).json({
        message: "You already have a pending request for this role",
        requestId: existingRequest._id,
      });
    }

    // Create new role request
    const roleRequest = new RoleRequest({
      user: userId,
      requestedRole,
      reason: reason || "",
      status: "pending",
    });

    await roleRequest.save();

    // Populate user info before returning
    await roleRequest.populate("user", "username email profilePicture role");

    const admins = await User.find({ role: "admin" }).select("_id");
    if (admins.length > 0) {
      await Notification.insertMany(
        admins.map((admin) => ({
          recipient: admin._id,
          sender: userId,
          message: `${roleRequest.user.username} requested the ${requestedRole} role`,
          type: "role_request",
          link: "/admin/role-requests",
        }))
      );
    }

    res.status(201).json({
      message: "Role request submitted successfully",
      roleRequest: normalizeRoleRequest(req, roleRequest),
    });
  } catch (err) {
    console.error("Error submitting role request:", err);
    res.status(500).json({
      message: "Error submitting role request",
      error: err.message,
    });
  }
};

// Get pending role requests (admin only)
export const getPendingRequests = async (req, res) => {
  try {
    const roleRequests = await RoleRequest.find({ status: "pending" })
      .populate("user", "username email profilePicture headline role")
      .sort({ createdAt: -1 });

    res.json({
      count: roleRequests.length,
      requests: roleRequests.map((request) => normalizeRoleRequest(req, request)),
    });
  } catch (err) {
    console.error("Error fetching pending requests:", err);
    res.status(500).json({
      message: "Error fetching pending requests",
      error: err.message,
    });
  }
};

// Get all requests (admin only) - paginated
export const getAllRequests = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const query = {};

    if (status && ["pending", "approved", "rejected"].includes(status)) {
      query.status = status;
    }

    const skip = (page - 1) * limit;

    const [requests, total] = await Promise.all([
      RoleRequest.find(query)
        .populate("user", "username email profilePicture headline role")
        .populate("reviewedBy", "username role")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      RoleRequest.countDocuments(query),
    ]);

    res.json({
      requests: requests.map((request) => normalizeRoleRequest(req, request)),
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("Error fetching requests:", err);
    res.status(500).json({
      message: "Error fetching requests",
      error: err.message,
    });
  }
};

// Get user's own role requests
export const getUserRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const requests = await RoleRequest.find({ user: userId })
      .populate("user", "username email role profilePicture")
      .sort({ createdAt: -1 });

    res.json(requests.map((request) => normalizeRoleRequest(req, request)));
  } catch (err) {
    console.error("Error fetching user requests:", err);
    res.status(500).json({
      message: "Error fetching user requests",
      error: err.message,
    });
  }
};

// Approve a role request (admin only)
export const approveRoleRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const adminId = req.user.id;

    // Find the request
    const roleRequest = await RoleRequest.findById(requestId);

    if (!roleRequest) {
      return res.status(404).json({ message: "Role request not found" });
    }

    if (roleRequest.status !== "pending") {
      return res.status(400).json({
        message: `Cannot approve. Request status is ${roleRequest.status}`,
      });
    }

    // Update user's role
    const updatedUser = await User.findByIdAndUpdate(roleRequest.user, {
      role: roleRequest.requestedRole,
    }, { new: true });

    // Update role request
    roleRequest.status = "approved";
    roleRequest.reviewedBy = adminId;
    roleRequest.reviewedAt = new Date();
    await roleRequest.save();

    // Populate for response
    await roleRequest.populate(
      "user",
      "username email profilePicture headline role"
    );
    await roleRequest.populate("reviewedBy", "username role");

    await Notification.create({
      recipient: roleRequest.user._id,
      sender: adminId,
      message: `Your request for the ${roleRequest.requestedRole} role was approved`,
      type: "role_request",
      link: roleRequest.requestedRole === "admin" ? "/admin" : "/employer",
    });

    res.json({
      message: "Role request approved successfully",
      roleRequest: normalizeRoleRequest(req, roleRequest),
    });

    // Notify user in real-time if online
    try {
      const io = getIO();
      const socketId = onlineUsers.get(String(roleRequest.user));
      if (io && socketId && updatedUser) {
        io.to(socketId).emit("role:updated", { role: updatedUser.role });
      }
    } catch (e) {
      // ignore socket errors
    }
  } catch (err) {
    console.error("Error approving role request:", err);
    res.status(500).json({
      message: "Error approving role request",
      error: err.message,
    });
  }
};

// Reject a role request (admin only)
export const rejectRoleRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { rejectionReason } = req.body;
    const adminId = req.user.id;

    // Find the request
    const roleRequest = await RoleRequest.findById(requestId);

    if (!roleRequest) {
      return res.status(404).json({ message: "Role request not found" });
    }

    if (roleRequest.status !== "pending") {
      return res.status(400).json({
        message: `Cannot reject. Request status is ${roleRequest.status}`,
      });
    }

    // Update role request
    roleRequest.status = "rejected";
    roleRequest.rejectionReason = rejectionReason || "";
    roleRequest.reviewedBy = adminId;
    roleRequest.reviewedAt = new Date();
    await roleRequest.save();

    // Populate for response
    await roleRequest.populate(
      "user",
      "username email profilePicture headline"
    );
    await roleRequest.populate("reviewedBy", "username");

    await Notification.create({
      recipient: roleRequest.user._id,
      sender: adminId,
      message: `Your request for the ${roleRequest.requestedRole} role was rejected`,
      type: "role_request",
      link: "/request-role",
    });

    res.json({
      message: "Role request rejected",
      roleRequest: normalizeRoleRequest(req, roleRequest),
    });
  } catch (err) {
    console.error("Error rejecting role request:", err);
    res.status(500).json({
      message: "Error rejecting role request",
      error: err.message,
    });
  }
};

// Get statistics about role requests
export const getRoleRequestStats = async (req, res) => {
  try {
    const [total, pending, approved, rejected] = await Promise.all([
      RoleRequest.countDocuments(),
      RoleRequest.countDocuments({ status: "pending" }),
      RoleRequest.countDocuments({ status: "approved" }),
      RoleRequest.countDocuments({ status: "rejected" }),
    ]);

    const byRole = await RoleRequest.aggregate([
      {
        $group: {
          _id: "$requestedRole",
          count: { $sum: 1 },
          pending: {
            $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
          },
        },
      },
    ]);

    res.json({
      stats: {
        total,
        pending,
        approved,
        rejected,
      },
      byRole,
    });
  } catch (err) {
    console.error("Error fetching role request stats:", err);
    res.status(500).json({
      message: "Error fetching statistics",
      error: err.message,
    });
  }
};
