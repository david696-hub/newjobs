// JOB MODEL - Defines the structure for job posting documents in MongoDB
// This model is central to the job portal, referenced by notifications, applications, and suggestions
import mongoose from "mongoose";

const screeningQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    required: { type: Boolean, default: true },
  },
  { _id: false }
);

// MAIN JOB SCHEMA
// Defines the complete structure for job posting documents in the database
const jobSchema = new mongoose.Schema(
  {
    // BASIC JOB INFORMATION
    // Job position title - used in search, notifications, and job matching
    title: { type: String, required: true, trim: true },
    // Company name - displayed in job cards and used for company-based filtering
    company: { type: String, required: true, trim: true },
    // Job location - used for location-based filtering and remote work preferences
    location: { type: String, required: true, trim: true },
    // Detailed job description - searchable content for job matching
    description: { type: String, required: true },
    
    // ENHANCED FIELDS FOR BETTER JOB MATCHING AND FILTERING
    // Employment type - helps users filter by work arrangement preference
    jobType: { 
      type: String, 
      enum: ['full-time', 'part-time', 'contract', 'internship', 'freelance'],
      default: 'full-time'
    },
    // Required experience level - used in job suggestion algorithm to match user experience
    experienceLevel: {
      type: String,
      enum: ['entry', 'mid', 'senior', 'executive'],
      default: 'mid'
    },
    // Array of required skills - critical for job suggestion algorithm matching
    // Compared against user's experience and education to calculate job relevance
    skills: [{ type: String, trim: true }], // Required skills
    // Salary range information - helps users filter by compensation expectations
    salary: {
      min: { type: Number },
      max: { type: Number },
      currency: { type: String, default: 'USD' }
    },
    // Remote work availability - important for location-independent job matching
    remote: { type: Boolean, default: false },
    // Job category - used for industry-based filtering and suggestions
    category: { 
      type: String,
      enum: ['technology', 'marketing', 'sales', 'design', 'finance', 'hr', 'operations', 'other'],
      default: 'other'
    },
    
    // RELATIONSHIP FIELDS
    // Reference to the User who posted this job - creates notifications when applications are received
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Array of User references who have applied to this job - used for application tracking
    applicants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // Shortlisted candidates by the employer (subset of applicants)
    shortlisted: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    
    // JOB STATUS MANAGEMENT
    // Current status of the job posting - controls visibility and application acceptance
    status: {
      type: String,
      enum: ['active', 'closed', 'draft'],
      default: 'active'
    },
    
    // APPLICATION DEADLINE
    // Optional deadline for job applications - used to filter expired jobs
    deadline: { type: Date },

    // Optional employer-defined questions shown during application
    screeningQuestions: [screeningQuestionSchema],
    
    // ANALYTICS AND POPULARITY TRACKING
    // View count - incremented when users view job details, used in suggestion algorithm
    // Higher view counts indicate popular jobs and boost suggestion rankings
    views: { type: Number, default: 0 }
  },
  { 
    // Automatically adds createdAt and updatedAt timestamps
    // createdAt: when job was posted, updatedAt: when job details were last modified
    timestamps: true 
  }
);

// DATABASE INDEXES FOR PERFORMANCE OPTIMIZATION
// Text index for full-text search across title, description, and skills
// Enables fast searching when users search for jobs by keywords
jobSchema.index({ title: 'text', description: 'text', skills: 'text' });
// Compound index for filtering by category and experience level
// Optimizes queries when users filter jobs by these criteria
jobSchema.index({ category: 1, experienceLevel: 1 });
// Compound index for location-based and remote job filtering
// Speeds up location-based job searches and remote work filtering
jobSchema.index({ location: 1, remote: 1 });
// Index for sorting jobs by creation date (newest first)
// Optimizes the default job listing display order
jobSchema.index({ createdAt: -1 });

// Export the Job model for use throughout the application
// Creates a MongoDB collection called "jobs" (mongoose pluralizes the model name)
// Used by job controller, notification system, and suggestion algorithm
export default mongoose.model("Job", jobSchema);
