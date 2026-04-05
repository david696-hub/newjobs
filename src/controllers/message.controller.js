import mongoose from "mongoose";
import Message from "../models/message.model.js";
import User from "../models/User.js";
import { getIO, onlineUsers } from "../socket/socket.js"; // Make sure this path matches your structure!
import { normalizeUserMedia, toAbsoluteUrl } from "../utils/mediaUrls.js";

const normalizeMessageParticipants = (req, message) => {
  if (!message) return message;

  const plain = typeof message.toObject === "function" ? message.toObject() : message;

  return {
    ...plain,
    sender: plain.sender && typeof plain.sender === "object" ? normalizeUserMedia(req, plain.sender) : plain.sender,
    receiver: plain.receiver && typeof plain.receiver === "object" ? normalizeUserMedia(req, plain.receiver) : plain.receiver,
  };
};

// Send a new message
export const sendMessage = async (req, res) => {
  try {
    const { receiver, text } = req.body;

    if (!receiver || !text || !text.toString().trim()) {
      return res.status(400).json({ message: "Receiver and text are required" });
    }

    if (!req.user) return res.status(401).json({ message: "Authentication required" });

    // Normalize sender id
    const senderId = req.user._id ? String(req.user._id) : (req.user.id ? String(req.user.id) : String(req.user));

    // Check receiver exists
    const receiverUser = await User.findById(receiver);
    if (!receiverUser) {
      return res.status(404).json({ message: "Receiver not found" });
    }

    // Ensure conversationId is set to avoid pre-validate errors
    const conversationId = [senderId, String(receiver)].sort().join("_");

    const newMessage = await Message.create({
      conversationId,
      sender: senderId,
      receiver,
      text: text.toString().trim(),
      status: "sent"
    });

    const populatedMessage = await Message.findById(newMessage._id)
      .populate("sender", "username profilePicture headline role")
      .populate("receiver", "username profilePicture headline role");

    // Emit message to receiver in real-time (use socket instance if available)
    const io = getIO();
    if (io) {
      // Find the receiver's socket and emit only to them
      const receiverSocketId = onlineUsers.get(String(receiver));
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("newMessage", populatedMessage);
      }
    }

    res.status(201).json(normalizeMessageParticipants(req, populatedMessage));
  } catch (err) {
    console.error('sendMessage controller error:', err);
    res.status(500).json({ message: "Error sending message", error: err.message });
  }
};

// Get all messages between two users
export const getMessages = async (req, res) => {
  try {
    const { receiverId } = req.params;

    const exists = await User.findById(receiverId);
    if (!exists) {
      return res.status(404).json({ message: "User not found" });
    }

    const messages = await Message.find({
      $or: [
        { sender: req.user.id, receiver: receiverId },
        { sender: receiverId, receiver: req.user.id }
      ],
    })
      .populate("sender", "username profilePicture role")
      .populate("receiver", "username profilePicture role")
      .sort({ createdAt: 1 });

    // Mark as read
    await Message.updateMany(
      {
        sender: receiverId,
        receiver: req.user.id,
        status: { $ne: "read" }
      },
      {
        $set: { status: "read", readAt: new Date() }
      }
    );

    res.json(messages.map((message) => normalizeMessageParticipants(req, message)));
  } catch (err) {
    res.status(500).json({ message: "Error fetching messages", error: err.message });
  }
};

// Update message to delivered when receiver has the chat open
export const markDelivered = async (req, res) => {
  try {
    const { messageId } = req.params;

    await Message.findByIdAndUpdate(messageId, {
      $set: { status: "delivered" }
    });

    res.json({ message: "Message delivered" });
  } catch (err) {
    res.status(500).json({ message: "Error updating status", error: err.message });
  }
};

// Get conversations list
export const getConversations = async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user.id);

    const conversations = await Message.aggregate([
      {
        $match: {
          $or: [
            { sender: userId },
            { receiver: userId }
          ]
        }
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ["$sender", userId] },
              "$receiver",
              "$sender"
            ]
          },
          lastMessage: { $first: "$$ROOT" },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$receiver", userId] },
                    { $ne: ["$status", "read"] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "partner"
        }
      },
      { $unwind: "$partner" },
      {
        $project: {
          partner: {
            _id: "$partner._id",
            username: "$partner.username",
            profilePicture: "$partner.profilePicture",
            headline: "$partner.headline",
            role: "$partner.role"
          },
          lastMessage: 1,
          unreadCount: 1
        }
      },
      { $sort: { "lastMessage.createdAt": -1 } }
    ]);

    res.json(
      conversations.map((conversation) => ({
        ...conversation,
        partner: normalizeUserMedia(req, conversation.partner),
        lastMessage: {
          ...conversation.lastMessage,
          image: toAbsoluteUrl(req, conversation.lastMessage?.image),
          video: toAbsoluteUrl(req, conversation.lastMessage?.video),
        },
      }))
    );
  } catch (err) {
    res.status(500).json({ message: "Error fetching conversations", error: err.message });
  }
};
