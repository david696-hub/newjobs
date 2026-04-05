// USER MODEL - Defines the structure for user documents in MongoDB
// This is the core model that represents all users in the job portal system
// Referenced by notifications, jobs, posts, messages, and authentication
import mongoose from "mongoose";

// SUB-SCHEMA FOR WORK EXPERIENCE
// Embedded document structure for storing user's work history
// Used in job suggestions algorithm to match skills and experience
const experienceSchema = new mongoose.Schema(
  {
    // Job title - used for skill extraction and job matching
    title: { type: String, required: true, trim: true },
    // Company name - helps with networking and job recommendations
    company: { type: String, required: true, trim: true },
    // Duration of employment (e.g., "2 years", "Jan 2020 - Dec 2022")
    duration: { type: String, default: "" },
  },
  { _id: false } // Prevents MongoDB from creating separate IDs for sub-documents
);

// SUB-SCHEMA FOR EDUCATION
// Embedded document structure for storing user's educational background
// Used in job suggestions to match education requirements
const educationSchema = new mongoose.Schema(
  {
    // School/University name - used for alumni networking and job matching
    school: { type: String, required: true, trim: true },
    // Degree type (e.g., "Bachelor of Science", "MBA")
    degree: { type: String, default: "", trim: true },
    // Graduation year or study period
    year: { type: String, default: "" },
  },
  { _id: false } // No separate IDs for education entries
);

// SUB-SCHEMA FOR SOCIAL MEDIA LINKS
// Embedded document for storing user's professional social media profiles
// Used in profile display and networking features
const socialLinksSchema = new mongoose.Schema(
  {
    // LinkedIn profile URL - primary professional networking
    linkedin: { type: String, default: "" },
    // GitHub profile URL - important for technical roles
    github: { type: String, default: "" },
    // Twitter profile URL - additional social presence
    twitter: { type: String, default: "" },
    // Personal website URL - portfolio or blog
    website: { type: String, default: "" },
  },
  { _id: false } // No separate ID for social links object
);

// AI INSIGHTS SCHEMA - NEW ADDITION FOR AI-POWERED RECOMMENDATIONS
// Stores AI-extracted insights from video bio and profile analysis
// Used by advanced recommendation algorithm for better job matching
const aiInsightsSchema = new mongoose.Schema(
  {
    // VIDEO BIO ANALYSIS RESULTS
    videoBioAnalysis: {
      // Technical skills extracted from video bio
      technicalSkills: [{ type: String, trim: true }],
      // Soft skills identified from communication style and content
      softSkills: [{ type: String, trim: true }],
      // Industry preferences and background mentioned in video
      industries: [{ type: String, trim: true }],
      // Job roles user is interested in or qualified for
      jobRoles: [{ type: String, trim: true }],
      // Experience level assessed from video content
      experienceLevel: {
        type: String,
        enum: ["entry", "mid", "senior", "executive"],
        default: null,
      },
      // Personality traits identified from video analysis
      personalityTraits: [{ type: String, trim: true }],
      // Communication style assessment
      communicationStyle: {
        type: String,
        enum: ["formal", "casual", "enthusiastic", "professional"],
        default: null,
      },
      // Career goals mentioned in video
      careerGoals: [{ type: String, trim: true }],
      // Work preferences extracted from video
      workPreferences: {
        remoteWork: { type: Boolean, default: null },
        teamSize: {
          type: String,
          enum: ["small", "medium", "large"],
          default: null,
        },
        workStyle: {
          type: String,
          enum: ["independent", "collaborative", "mixed"],
          default: null,
        },
      },
      // AI confidence score for the analysis (0.0 to 1.0)
      confidence: { type: Number, min: 0, max: 1, default: 0 },
      // AI-generated professional summary
      summary: { type: String, default: "" },
      // When the video was last analyzed
      analyzedAt: { type: Date, default: null },
      // Version of analysis algorithm used
      analysisVersion: { type: String, default: "1.0" },
    },

    // PROFILE TEXT ANALYSIS RESULTS
    profileAnalysis: {
      // Skills extracted from written profile content
      extractedSkills: [{ type: String, trim: true }],
      // Industry expertise identified from profile
      industryExpertise: [{ type: String, trim: true }],
      // Career progression assessment
      careerProgression: {
        type: String,
        enum: ["junior", "growing", "experienced", "senior", "executive"],
        default: null,
      },
      // Professional specializations identified
      specializations: [{ type: String, trim: true }],
      // Primary professional focus area
      professionalFocus: {
        type: String,
        enum: ["technical", "managerial", "creative", "analytical", "sales"],
        default: null,
      },
      // Key professional strengths
      keyStrengths: [{ type: String, trim: true }],
      // AI-suggested job titles based on profile
      suggestedJobTitles: [{ type: String, trim: true }],
      // Confidence score for profile analysis
      confidenceScore: { type: Number, min: 0, max: 1, default: 0 },
      // When profile was last analyzed
      analyzedAt: { type: Date, default: null },
    },

    // USER BEHAVIOR AND PREFERENCES
    behaviorInsights: {
      // Jobs user has viewed (for recommendation learning)
      viewedJobCategories: [{ type: String, trim: true }],
      // Jobs user has applied to (for preference learning)
      appliedJobTypes: [{ type: String, trim: true }],
      // Search terms user frequently uses
      searchPatterns: [{ type: String, trim: true }],
      // Time spent on different job categories
      categoryEngagement: [
        {
          category: { type: String, trim: true },
          engagementScore: { type: Number, default: 0 },
          lastUpdated: { type: Date, default: Date.now },
        },
      ],
      // User's job application success rate
      applicationSuccessRate: { type: Number, default: 0 },
      // Preferred job characteristics based on behavior
      preferredJobCharacteristics: {
        remotePreference: { type: Number, min: 0, max: 1, default: 0.5 },
        salaryImportance: { type: Number, min: 0, max: 1, default: 0.5 },
        companySize: {
          type: String,
          enum: ["startup", "medium", "large", "any"],
          default: "any",
        },
      },
    },

    // RECOMMENDATION HISTORY AND FEEDBACK
    recommendationFeedback: [
      {
        jobId: { type: mongoose.Schema.Types.ObjectId, ref: "Job" },
        recommended: { type: Boolean, required: true },
        userAction: {
          type: String,
          enum: ["viewed", "applied", "ignored", "dismissed"],
          required: true,
        },
        feedbackScore: { type: Number, min: 1, max: 5 }, // User rating of recommendation
        timestamp: { type: Date, default: Date.now },
      },
    ],

    // LAST UPDATE TIMESTAMPS
    lastVideoAnalysis: { type: Date, default: null },
    lastProfileAnalysis: { type: Date, default: null },
    lastBehaviorUpdate: { type: Date, default: Date.now },
  },
  { _id: false }
);

// MAIN USER SCHEMA
// Defines the complete structure for user documents in the database
const userSchema = new mongoose.Schema(
  {
    // AUTHENTICATION FIELDS
    // Display name for the user - shown in posts, notifications, messages
    username: { type: String, required: true, trim: true },
    // Email address - used for login and notifications, must be unique
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Hashed password - stored securely, never sent to frontend
    password: { type: String, required: true },

    // USER ROLE - authorization level for admin features
    // 'user' for regular accounts, 'admin' for platform administrators
    role: { type: String, enum: ["user", "admin"], default: "user" },

    // PROFILE DISPLAY FIELDS
    // Profile picture URL - shown in posts, messages, user cards
    profilePicture: { type: String, default: "/default-profile.png" },
    // CV / resume file path stored under uploads/ (optional)
    cv: { type: String, default: null },
    // Cover photo URL - displayed on profile page header
    coverPicture: { type: String, default: "/default-cover.jpg" },
    // Professional headline - brief description shown under name
    headline: { type: String, default: "" },
    // Geographic location - used for location-based job filtering
    location: { type: String, default: "" },
    // About/bio section - detailed description for profile page
    bio: { type: String, default: "" },
    // Video introduction URL - stored video bio for profile
    videoBio: { type: String, default: "" },

    // EMBEDDED DOCUMENT ARRAYS
    // Array of work experience objects using experienceSchema
    // Used by job suggestion algorithm to extract skills and match positions
    experience: [experienceSchema],
    // Array of education objects using educationSchema
    // Used for education-based job filtering and alumni connections
    education: [educationSchema],

    // SOCIAL MEDIA LINKS
    // Embedded object containing all social media URLs
    socialLinks: socialLinksSchema,

    // AI-POWERED INSIGHTS - NEW ADDITION
    // Comprehensive AI analysis results for enhanced job recommendations
    aiInsights: aiInsightsSchema,

    // NETWORKING METRICS
    // Count of professional connections - displayed on profile
    // Updated when users connect with each other
    connections: { type: Number, default: 0 },

    // RECOMMENDATION PREFERENCES
    // User preferences for job recommendations
    recommendationSettings: {
      // Enable/disable AI-powered recommendations
      enableAIRecommendations: { type: Boolean, default: true },
      // Frequency of recommendation updates
      updateFrequency: {
        type: String,
        enum: ["daily", "weekly", "monthly"],
        default: "weekly",
      },
      // Maximum number of recommendations to show
      maxRecommendations: { type: Number, default: 10, min: 5, max: 50 },
      // Minimum match score to show recommendations
      minMatchScore: { type: Number, default: 30, min: 0, max: 100 },
      // Recommendation strictness level
      strictness: {
        type: String,
        enum: ["strict", "balanced", "broad"],
        default: "balanced",
      },
    },
  },
  {
    // Automatically adds createdAt and updatedAt timestamps
    // createdAt: when user registered, updatedAt: when profile was last modified
    timestamps: true,
  }
);

// INDEXES FOR PERFORMANCE OPTIMIZATION
// Index for AI insights queries
userSchema.index({ "aiInsights.videoBioAnalysis.technicalSkills": 1 });
userSchema.index({ "aiInsights.profileAnalysis.industryExpertise": 1 });
userSchema.index({ "aiInsights.lastVideoAnalysis": 1 });

// Create and export the User model
// This creates a MongoDB collection called "users" (mongoose pluralizes the name)
// Used throughout the application for authentication, profiles, job applications, etc.
const User = mongoose.model("User", userSchema);
export default User;
