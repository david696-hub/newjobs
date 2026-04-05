// ROLE REQUEST MODEL - Users can request admin or employer roles
import mongoose from "mongoose";

const roleRequestSchema = new mongoose.Schema(
  {
    // User requesting the role
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Role being requested ('admin' or 'employer')
    requestedRole: {
      type: String,
      enum: ["admin", "employer"],
      required: true,
    },

    // Request status
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    // Reason for requesting the role
    reason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    // Admin's reason for rejection (if rejected)
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    // Admin who reviewed the request
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // When the request was reviewed
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true, // createdAt and updatedAt
  }
);

// Prevent duplicate pending requests from same user for same role
roleRequestSchema.index(
  { user: 1, requestedRole: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } }
);

const RoleRequest = mongoose.model("RoleRequest", roleRequestSchema);
export default RoleRequest;
