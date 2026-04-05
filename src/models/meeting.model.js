import mongoose from "mongoose";

const meetingSchema = new mongoose.Schema({
  meetingId: {
    type: String,
    required: true,
    unique: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  agenda: {
    type: String,
    trim: true,
    default: ""
  },
  scheduledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    default: null
  },
  scheduledByName: {
    type: String,
    required: true
  },
  meetingDateTime: {
    type: Date,
    required: true
  },
  timezone: {
    type: String,
    default: "UTC"
  },
  duration: {
    type: Number,
    default: 60 // minutes
  },
  participants: [{
    email: String,
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    applicationUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    status: {
      type: String,
      enum: ['invited', 'accepted', 'declined'],
      default: 'invited'
    }
  }],
  status: {
    type: String,
    enum: ['scheduled', 'ongoing', 'completed', 'cancelled'],
    default: 'scheduled'
  },
  roomUrl: {
    type: String
  },
  externalMeetingLink: {
    type: String,
    trim: true,
    default: ""
  },
  feedback: [{
    applicationUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    summary: { type: String, default: "" },
    recommendation: {
      type: String,
      enum: ['strong_yes', 'yes', 'maybe', 'no', ''],
      default: ''
    },
    notes: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field before saving
meetingSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for efficient queries (removed duplicate meetingId index since it's already unique)
meetingSchema.index({ scheduledBy: 1, meetingDateTime: 1 });
meetingSchema.index({ 'participants.email': 1 });

const Meeting = mongoose.model('Meeting', meetingSchema);

export default Meeting;
