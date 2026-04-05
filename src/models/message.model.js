import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: true,
      index: true, // Helps fetch messages faster
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    text: {
      type: String,
      trim: true,
      default: "",
    },

    // Attachment support (image, file, audio, etc.)
    attachment: {
      type: String, // URL to uploaded file
      default: null,
    },

    // Message status tracking
    status: {
      type: String,
      enum: ["sent", "delivered", "read"],
      default: "sent",
      index: true,
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Auto-generate conversation ID if missing
messageSchema.pre("validate", function (next) {
  if (!this.conversationId) {
    this.conversationId =
      [this.sender.toString(), this.receiver.toString()].sort().join("_");
  }
  next();
});

const Message = mongoose.model("Message", messageSchema);
export default Message;
