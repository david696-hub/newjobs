import mongoose from "mongoose";

const screeningResponseSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, default: "", trim: true },
    required: { type: Boolean, default: true }
  },
  { _id: false }
);

const applicantProfileSchema = new mongoose.Schema(
  {
    username: { type: String, default: "" },
    email: { type: String, default: "" },
    headline: { type: String, default: "" },
    location: { type: String, default: "" },
    bio: { type: String, default: "" },
    linkedin: { type: String, default: "" },
    github: { type: String, default: "" },
    website: { type: String, default: "" },
    experience: {
      type: [
        new mongoose.Schema(
          {
            title: { type: String, default: "" },
            company: { type: String, default: "" },
            duration: { type: String, default: "" },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  { _id: false }
);

const scorecardSchema = new mongoose.Schema(
  {
    skills: { type: Number, min: 1, max: 5, default: null },
    communication: { type: Number, min: 1, max: 5, default: null },
    cultureFit: { type: Number, min: 1, max: 5, default: null },
    overallRecommendation: {
      type: String,
      enum: ["yes", "no", "maybe", ""],
      default: ""
    },
    notes: { type: String, default: "" }
  },
  { _id: false }
);

const jobApplicationSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["applied", "screen", "interview", "offer", "hired", "rejected", "withdrawn"],
      default: "applied"
    },
    statusHistory: [
      {
        status: {
          type: String,
          enum: ["applied", "screen", "interview", "offer", "hired", "rejected", "withdrawn"],
          required: true
        },
        changedAt: { type: Date, default: Date.now },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
      }
    ],
    scorecard: { type: scorecardSchema, default: () => ({}) },
    coverLetter: { type: String, default: "" },
    screeningResponses: { type: [screeningResponseSchema], default: [] },
    cv: { type: String, default: null },
    applicantProfile: { type: applicantProfileSchema, default: () => ({}) },
    employerNotes: { type: String, default: "" },
    employerTags: { type: [String], default: [] },
    rejectReason: { type: String, default: "" },
    matchScore: { type: Number, default: 0, min: 0, max: 100 },
    matchDetails: {
      matchedSkills: { type: [String], default: [] },
      missingSkills: { type: [String], default: [] },
      answeredRequiredQuestions: { type: Number, default: 0 },
      requiredQuestions: { type: Number, default: 0 },
    },
    interviewFeedback: [
      {
        meetingId: { type: String, default: "" },
        summary: { type: String, default: "" },
        recommendation: {
          type: String,
          enum: ["strong_yes", "yes", "maybe", "no", ""],
          default: "",
        },
        notes: { type: String, default: "" },
        createdAt: { type: Date, default: Date.now },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
      }
    ],
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

jobApplicationSchema.index({ jobId: 1, userId: 1 }, { unique: true });
jobApplicationSchema.index({ jobId: 1, status: 1 });

const JobApplication = mongoose.model("JobApplication", jobApplicationSchema);

export default JobApplication;
