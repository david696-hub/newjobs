import mongoose from "mongoose";

const userJobViewSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  lastViewedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
userJobViewSchema.index({ userId: 1 });

const UserJobView = mongoose.model("UserJobView", userJobViewSchema);
export default UserJobView;
