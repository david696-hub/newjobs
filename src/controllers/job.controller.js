// JOB CONTROLLER - Handles all job-related operations in the job portal
// This is the core controller managing job postings, applications, suggestions, and search
// Integrates with User and Notification models to provide complete job management functionality
import Job from "../models/Job.js";
import User from "../models/User.js";
import Notification from "../models/notification.model.js"; // Import notification model for job applications
import mongoose from "mongoose"; // MongoDB object ID validation
import UserJobView from "../models/UserJobView.js"; // Tracks user's job viewing activity
import { generateAIRecommendations } from "../services/aiRecommendation.service.js"; // AI-powered recommendations
import JobApplication from "../models/JobApplication.js";

const parseScreeningQuestions = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const parseScreeningResponses = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const parseBoolean = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.toLowerCase() === "true") return true;
    if (value.toLowerCase() === "false") return false;
  }
  return fallback;
};

const computeMatchData = ({ job, user, coverLetter, screeningResponses }) => {
  const requiredSkills = Array.isArray(job?.skills)
    ? job.skills.map((skill) => String(skill || "").trim()).filter(Boolean)
    : [];
  const sourceText = [
    user?.headline,
    user?.bio,
    coverLetter,
    ...(user?.experience || []).map((entry) => `${entry.title} ${entry.company}`),
    ...(screeningResponses || []).map((response) => response.answer),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const matchedSkills = requiredSkills.filter((skill) => sourceText.includes(skill.toLowerCase()));
  const missingSkills = requiredSkills.filter((skill) => !sourceText.includes(skill.toLowerCase()));
  const requiredQuestions = (job?.screeningQuestions || []).filter((question) => question.required !== false);
  const answeredRequiredQuestions = requiredQuestions.filter((question) => {
    const response = (screeningResponses || []).find((entry) => entry.question === question.question);
    return Boolean(response?.answer);
  }).length;

  const skillScore = requiredSkills.length > 0 ? (matchedSkills.length / requiredSkills.length) * 80 : 80;
  const questionScore = requiredQuestions.length > 0 ? (answeredRequiredQuestions / requiredQuestions.length) * 20 : 20;

  return {
    matchScore: Math.round(Math.min(100, skillScore + questionScore)),
    matchedSkills,
    missingSkills,
    answeredRequiredQuestions,
    requiredQuestions: requiredQuestions.length,
  };
};

/**
 * CREATE JOB CONTROLLER
 * Purpose: Creates a new job posting by authenticated users
 * Route: POST /api/jobs
 * Authentication: Required (uses req.user.id from auth middleware)
 * Body: { title, company, location, description }
 * Returns: Created job object with auto-generated fields
 */
export const createJob = async (req, res) => {
  // Extract job details from request body
  const {
    title,
    company,
    location,
    description,
    jobType,
    experienceLevel,
    skills,
    salary,
    remote,
    category,
    deadline,
    screeningQuestions,
  } = req.body;

  try {
    // Create new job document in MongoDB
    // postedBy is automatically set to the authenticated user's ID
    const job = await Job.create({
      title,
      company,
      location,
      description,
      jobType: jobType || "full-time",
      experienceLevel: experienceLevel || "mid",
      skills: Array.isArray(skills) ? skills : [],
      salary: salary || undefined,
      remote: parseBoolean(remote, false),
      category: category || "other",
      deadline: deadline || null,
      screeningQuestions: parseScreeningQuestions(screeningQuestions)
        .map((question) => ({
          question: question?.question?.trim?.() || "",
          required: question?.required !== false,
        }))
        .filter((question) => question.question),
      postedBy: req.user.id, // requires protect middleware - links job to user who created it
      applicants: [], // Initialize empty applicants array
    });
    
    // Return the created job with 201 Created status
    res.status(201).json(job);
  } catch (err) {
    // Log error for debugging and return server error response
    console.error("Create job error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET ALL JOBS CONTROLLER
 * Purpose: Retrieves all job postings for the jobs listing page
 * Route: GET /api/jobs
 * Authentication: Not required (public endpoint)
 * Returns: Array of all jobs with populated user information, sorted by newest first
 */
export const getJobs = async (req, res) => {
  try {
    // Find all jobs and populate the postedBy field with user details
    // .populate() replaces the ObjectId with actual user data (username, email)
    const jobs = await Job.find()
      .populate("postedBy", "username email role") // Only include username, email, role from User model
      .sort({ createdAt: -1 }); // Sort by creation date, newest first (-1 = descending)
    
    // Return jobs array as JSON response
    res.json(jobs);
  } catch (err) {
    // Log error and return server error response
    console.error("Get jobs error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET SINGLE JOB BY ID CONTROLLER
 * Purpose: Retrieves detailed information for a specific job
 * Route: GET /api/jobs/:id
 * Authentication: Not required (public endpoint)
 * Parameters: id (job ID from URL)
 * Returns: Single job object with populated user information
 */
export const getJobById = async (req, res) => {
  try {
    // Validate that the provided ID is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid job ID" });

    // Find job by ID and populate user information
    const job = await Job.findById(req.params.id).populate(
      "postedBy",
      "username email role" // Only include specific user fields for security
    );
    
    // Return 404 if job doesn't exist
    if (!job) return res.status(404).json({ message: "Job not found" });

    // Return the job object
    res.json(job);
  } catch (err) {
    // Log error and return server error response
    console.error("Get job by ID error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * UPDATE JOB CONTROLLER
 * Purpose: Updates an existing job posting (only by the job owner)
 * Route: PUT /api/jobs/:id
 * Authentication: Required
 * Parameters: id (job ID from URL)
 * Body: { title, company, location, description } (all optional)
 * Returns: Updated job object
 */
export const updateJob = async (req, res) => {
  try {
    // Validate job ID format
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid job ID" });

    // Find the job to update
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });

    // Authorization check: only the job owner can update their job
    // Convert ObjectId to string for comparison with user ID from JWT token
    if (job.postedBy.toString() !== req.user.id)
      return res.status(403).json({ message: "Not authorized" });

    // Extract update fields from request body
    const {
      title,
      company,
      location,
      description,
      jobType,
      experienceLevel,
      skills,
      salary,
      remote,
      category,
      deadline,
      screeningQuestions,
    } = req.body;

    // Update only provided fields, keep existing values for omitted fields
    job.title = title || job.title;
    job.company = company || job.company;
    job.location = location || job.location;
    job.description = description || job.description;
    job.jobType = jobType || job.jobType;
    job.experienceLevel = experienceLevel || job.experienceLevel;
    job.skills = Array.isArray(skills) ? skills : job.skills;
    job.salary = salary || job.salary;
    job.remote = remote !== undefined ? parseBoolean(remote, job.remote) : job.remote;
    job.category = category || job.category;
    job.deadline = deadline || null;
    if (screeningQuestions !== undefined) {
      job.screeningQuestions = parseScreeningQuestions(screeningQuestions)
        .map((question) => ({
          question: question?.question?.trim?.() || "",
          required: question?.required !== false,
        }))
        .filter((question) => question.question);
    }

    // Save the updated job to database
    const updatedJob = await job.save();
    res.json(updatedJob);
  } catch (err) {
    // Log error and return server error response
    console.error("Update job error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * DELETE JOB CONTROLLER
 * Purpose: Deletes a job posting (only by the job owner)
 * Route: DELETE /api/jobs/:id
 * Authentication: Required
 * Parameters: id (job ID from URL)
 * Returns: Success message confirming deletion
 */
export const deleteJob = async (req, res) => {
  try {
    // Validate job ID format
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid job ID" });

    // Find the job to delete
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });

    // Authorization check: only the job owner can delete their job
    if (job.postedBy.toString() !== req.user.id)
      return res.status(403).json({ message: "Not authorized" });

    // Delete the job from database
    await job.deleteOne();
    res.json({ message: "Job removed successfully" });
  } catch (err) {
    // Log error and return server error response
    console.error("Delete job error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * APPLY FOR JOB CONTROLLER + NOTIFICATION SYSTEM
 * Purpose: Allows users to apply for jobs and notifies job owners
 * Route: POST /api/jobs/:id/apply
 * Authentication: Required
 * Parameters: id (job ID from URL)
 * Returns: Success message confirming application and notification
 */
export const applyJob = async (req, res) => {
  try {
    // Find the job to apply for
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });

    // Prevent users from applying to their own jobs
    if (job.postedBy.toString() === req.user.id)
      return res.status(400).json({ message: "You cannot apply to your own job" });

    const existingApplication = await JobApplication.findOne({
      jobId: job._id,
      userId: req.user.id,
    });
    if (existingApplication && existingApplication.status !== "withdrawn") {
      return res.status(400).json({
        message: "You have already applied to this job",
        application: existingApplication,
      });
    }

    const user = await User.findById(req.user.id).select(
      "username email headline location socialLinks cv bio experience"
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    const coverLetter = (req.body.coverLetter || "").trim();
    const screeningResponses = parseScreeningResponses(req.body.screeningResponses).map(
      (response) => ({
        question: response?.question?.trim?.() || "",
        answer: response?.answer?.trim?.() || "",
        required: response?.required !== false,
      })
    );
    const requiredQuestions = job.screeningQuestions || [];
    const missingRequiredAnswer = requiredQuestions.some((question) => {
      if (question.required === false) return false;
      const match = screeningResponses.find((response) => response.question === question.question);
      return !match || !match.answer;
    });
    if (missingRequiredAnswer) {
      return res.status(400).json({ message: "Please answer all required screening questions" });
    }

    if (req.file?.filename) {
      user.cv = req.file.filename;
      await user.save();
    }

    if (!user.cv) {
      return res.status(400).json({ message: "Please upload a CV before submitting your application" });
    }

    const matchData = computeMatchData({ job, user, coverLetter, screeningResponses });

    // Add user to job's applicants array
    // Handle case where applicants array might not exist yet
    const applicantsSet = new Set((job.applicants || []).map((applicant) => applicant.toString()));
    applicantsSet.add(req.user.id.toString());
    job.applicants = Array.from(applicantsSet);
    await job.save();

    // Create or ensure application record exists for pipeline tracking
    const application = await JobApplication.findOneAndUpdate(
      { jobId: job._id, userId: req.user.id },
      {
        $set: {
          status: "applied",
          coverLetter,
          screeningResponses,
          cv: user.cv,
          rejectReason: "",
          matchScore: matchData.matchScore,
          matchDetails: {
            matchedSkills: matchData.matchedSkills,
            missingSkills: matchData.missingSkills,
            answeredRequiredQuestions: matchData.answeredRequiredQuestions,
            requiredQuestions: matchData.requiredQuestions,
          },
          applicantProfile: {
            username: user.username || "",
            email: user.email || "",
            headline: user.headline || "",
            location: user.location || "",
            bio: user.bio || "",
            linkedin: user.socialLinks?.linkedin || "",
            github: user.socialLinks?.github || "",
            website: user.socialLinks?.website || "",
            experience: Array.isArray(user.experience)
              ? user.experience.map((item) => ({
                  title: item?.title || "",
                  company: item?.company || "",
                  duration: item?.duration || "",
                }))
              : [],
          },
          updatedBy: req.user.id,
        },
        $push: {
          statusHistory: {
            status: "applied",
            changedAt: new Date(),
            changedBy: req.user.id
          }
        }
      },
      { upsert: true, new: true }
    );

    // Create notification for job owner about new application
    // This integrates with the notification system to alert job posters
    const notification = new Notification({
      recipient: job.postedBy, // Job owner receives the notification
      sender: req.user.id, // Applicant who applied
      job: job._id, // Reference to the job for context
      message: `A new application was submitted for your job "${job.title}".`, // Human-readable message
      type: "job_application",
      link: "/employer",
    });
    await notification.save();

    // Return success message confirming both application and notification
    res.json({
      message: "Application submitted successfully, owner notified",
      application,
    });
  } catch (err) {
    // Log error and return server error response
    console.error("Apply job error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

export const getMyJobApplications = async (req, res) => {
  try {
    const applications = await JobApplication.find({ userId: req.user.id })
      .populate("jobId", "title company location status deadline postedBy")
      .sort({ createdAt: -1 })
      .lean();

    res.json({ items: applications });
  } catch (err) {
    console.error("Get my applications error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

export const getMyApplicationForJob = async (req, res) => {
  try {
    const application = await JobApplication.findOne({
      jobId: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    res.json(application);
  } catch (err) {
    console.error("Get application for job error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * INTELLIGENT JOB SUGGESTIONS CONTROLLER
 * Purpose: Provides personalized job recommendations based on user profile
 * Route: GET /api/jobs/suggestions/for-me
 * Authentication: Required
 * Returns: Scored and ranked job suggestions with reasoning
 * 
 * Algorithm considers:
 * - Skills matching from user's experience and education
 * - Location preferences and remote work options
 * - Experience level alignment
 * - Job recency and popularity metrics
 */
export const getJobSuggestions = async (req, res) => {
  try {
    const userId = req.user.id;
    // Get user's complete profile for analysis
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // SKILL EXTRACTION FROM USER PROFILE
    // Extract skills from user's experience, education, and headline for job matching
    const userSkills = [];
    const userExperience = user.experience || [];
    const userEducation = user.education || [];
    const userHeadline = user.headline || '';
    
    // Extract skills from job titles and company names in experience
    // These indicate the user's professional background and capabilities
    userExperience.forEach(exp => {
      if (exp.title) userSkills.push(...exp.title.toLowerCase().split(' '));
      if (exp.company) userSkills.push(...exp.company.toLowerCase().split(' '));
    });
    
    // Extract skills from education (degree types and institutions)
    // Educational background helps match academic requirements
    userEducation.forEach(edu => {
      if (edu.degree) userSkills.push(...edu.degree.toLowerCase().split(' '));
      if (edu.school) userSkills.push(...edu.school.toLowerCase().split(' '));
    });
    // Extract skills from professional headline
    if (userHeadline) {
      userSkills.push(...userHeadline.toLowerCase().split(' '));
    }
    // Include explicitly extracted skills from AI profile analysis if available
    const profileExtractedSkills = user.aiInsights?.profileAnalysis?.extractedSkills || [];
    const videoBioSkills = user.aiInsights?.videoBioAnalysis?.technicalSkills || [];
    profileExtractedSkills.forEach(s => userSkills.push(String(s).toLowerCase()));
    videoBioSkills.forEach(s => userSkills.push(String(s).toLowerCase()));
    // Normalize and dedupe userSkills
    const normalizedUserSkills = [...new Set(userSkills.map(s => String(s).trim()).filter(Boolean))];
    
    // Get user's location preference for location-based matching
    const userLocation = user.location || '';
    
    // FETCH CANDIDATE JOBS
    // Collect categories from user's past applications to bias recommendations
    const appliedJobs = await Job.find({ applicants: userId }).select('category jobType');
    const appliedCategories = [...new Set((appliedJobs || []).map(j => j.category).filter(Boolean))];

    // Get all active jobs excluding user's own jobs and already applied jobs
    const allJobs = await Job.find({
      status: 'active', // Only show active job postings
      postedBy: { $ne: userId }, // Exclude user's own job postings
      applicants: { $ne: userId } // Exclude jobs user has already applied to
    }).populate('postedBy', 'username email role').sort({ createdAt: -1 });

    const strictness = user.recommendationSettings?.strictness || "balanced";
    const strictnessMinScoreMap = { strict: 25, balanced: 15, broad: 8 };
    const minScore = strictnessMinScoreMap[strictness] ?? 15;

    // JOB SCORING ALGORITHM
    // Score each job based on multiple relevance factors
    const scoredJobs = allJobs.map(job => {
      let score = 0;
      const reasons = []; // Track why this job was suggested
      let hasPrimaryMatch = false;

      // 1. SKILLS MATCHING (highest weight - 10 points per match)
      // Compare user skills against job skills, title, and description
      const jobSkills = (job.skills || []).map(skill => skill.toLowerCase());
      const jobTitle = job.title.toLowerCase();
      const jobDescription = job.description.toLowerCase();
      
      let skillMatches = 0;
      normalizedUserSkills.forEach(userSkill => {
        if (userSkill.length > 2) { // Ignore very short words to reduce noise
          // Check for skill matches in job's skill array
          if (jobSkills.some(jobSkill => jobSkill.includes(userSkill) || userSkill.includes(jobSkill))) {
            skillMatches++;
          }
          // Check for skill matches in job title and description
          if (jobTitle.includes(userSkill) || jobDescription.includes(userSkill)) {
            skillMatches++;
          }
        }
      });
      
      if (skillMatches > 0) {
        score += skillMatches * 10; // High weight for skill relevance
        reasons.push(`${skillMatches} skill matches`);
        hasPrimaryMatch = true;
      }

      // 1b. HEADLINE/TITLE MATCH (strong signal)
      let headlineMatch = false;
      let headlineMatchCount = 0;
      if (userHeadline) {
        const headlineTokens = userHeadline.toLowerCase().split(' ').filter(t => t.length > 2);
        const titleTokens = jobTitle.split(' ').filter(t => t.length > 2);
        let headlineMatches = 0;
        headlineTokens.forEach(ht => {
          if (titleTokens.some(tt => tt.includes(ht) || ht.includes(tt))) {
            headlineMatches++;
          }
        });
        if (headlineMatches > 0) {
          headlineMatch = true;
          headlineMatchCount = headlineMatches;
          score += headlineMatches * 8;
          reasons.push('Headline matches job title');
          hasPrimaryMatch = true;
        }
      }


      // Boost if job category matches categories of user's past applications
      if (appliedCategories.length > 0 && appliedCategories.includes(job.category)) {
        score += 12; // Strong signal from past application behavior
        reasons.push('Category matches past applications');
        hasPrimaryMatch = true;
      }

      // 2. LOCATION MATCHING (15 points)
      // Match user's location preference with job location
      if (userLocation && job.location) {
        if (job.location.toLowerCase().includes(userLocation.toLowerCase()) || 
            userLocation.toLowerCase().includes(job.location.toLowerCase())) {
          score += 15;
          reasons.push('Location match');
          hasPrimaryMatch = true;
        }
      }
      
      // 3. REMOTE WORK PREFERENCE (10 points)
      // Only boost if user explicitly prefers remote work
      const prefersRemote = user.aiInsights?.videoBioAnalysis?.workPreferences?.remoteWork === true;
      if (prefersRemote && job.remote) {
        score += 10;
        reasons.push('Remote work preferred');
        hasPrimaryMatch = true;
      }

      // 4. EXPERIENCE LEVEL MATCHING (8 points)
      // Match job's required experience level with user's experience count
      const userExpCount = userExperience.length;
      let experienceMatch = false;
      
      if (job.experienceLevel === 'entry' && userExpCount <= 1) {
        score += 8;
        experienceMatch = true;
      } else if (job.experienceLevel === 'mid' && userExpCount >= 1 && userExpCount <= 3) {
        score += 8;
        experienceMatch = true;
      } else if (job.experienceLevel === 'senior' && userExpCount >= 3) {
        score += 8;
        experienceMatch = true;
      }
      
      if (experienceMatch) {
        reasons.push('Experience level match');
        hasPrimaryMatch = true;
      }

      // 5. JOB RECENCY BOOST (5 points)
      // Prefer recently posted jobs (within 7 days)
      const daysSincePosted = (new Date() - new Date(job.createdAt)) / (1000 * 60 * 60 * 24);
      if (daysSincePosted <= 7) {
        score += 5;
        reasons.push('Recently posted');
      }

      // 6. POPULARITY BOOST (3 points)
      // Boost jobs with high view counts and applicant numbers
      const popularity = (job.views || 0) + (job.applicants?.length || 0) * 2;
      if (popularity > 10) {
        score += 3;
        reasons.push('Popular job');
      }

      // Return job with calculated score and reasoning
      return {
        ...job.toObject(),
        suggestionScore: score,
        suggestionReasons: reasons,
        hasPrimaryMatch,
        headlineMatch,
        headlineMatchCount
      };
    });

    // FILTER AND SORT RESULTS
    // Return only jobs with positive scores, sorted by relevance
    const suggestions = scoredJobs
      .filter(job => job.suggestionScore >= minScore && job.hasPrimaryMatch) // Only include relevant jobs
      .sort((a, b) => {
        if (a.headlineMatch !== b.headlineMatch) return a.headlineMatch ? -1 : 1;
        return b.suggestionScore - a.suggestionScore;
      }) // Prefer headline/title matches, then score
      .slice(0, 10); // Return top 10 suggestions

    // Return suggestions with metadata about the recommendation process
    res.json({
      success: true,
      suggestions,
      totalSuggestions: suggestions.length,
      strictness,
      minScore,
      userProfile: {
        skillsExtracted: userSkills.length,
        experienceCount: userExperience.length,
        location: userLocation
      }
    });

  } catch (err) {
    // Log error and return server error response
    console.error("Get job suggestions error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * AI-POWERED JOB SUGGESTIONS CONTROLLER - ENHANCED VERSION
 * Purpose: Provides advanced personalized job recommendations using AI analysis
 * Route: GET /api/jobs/suggestions/ai-powered
 * Authentication: Required
 * Returns: AI-scored job suggestions with detailed reasoning and insights
 * 
 * Features:
 * - Video bio analysis integration
 * - Multi-factor AI scoring (skills, personality, behavior, preferences)
 * - Machine learning-based recommendations
 * - User behavior tracking and learning
 * - Detailed recommendation reasoning
 */
export const getAIJobSuggestions = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select("recommendationSettings");
    
    // Extract query parameters for customization
    const {
      limit = 10,
      categories,
      minScore = 30,
      includeApplied = false
    } = req.query;

    // Parse categories if provided as comma-separated string
    const categoryArray = categories ? categories.split(',').map(c => c.trim()) : null;
    const strictness = user?.recommendationSettings?.strictness || "balanced";
    const hasMinScoreQuery = req.query.minScore !== undefined;

    // Generate AI-powered recommendations
    const recommendationResult = await generateAIRecommendations(userId, {
      limit: parseInt(limit),
      categories: categoryArray,
      minScore: hasMinScoreQuery ? parseInt(minScore) : undefined,
      strictness,
      includeApplied: includeApplied === 'true'
    });

    // Track that user viewed AI recommendations
    await trackAIRecommendationView(userId, recommendationResult.recommendations);

    // Return comprehensive recommendation data
    res.json({
      success: true,
      ...recommendationResult,
      algorithm: 'ai-powered',
      version: '2.0'
    });

  } catch (error) {
    console.error("AI job suggestions error:", error);
    
    // Fallback to basic recommendations if AI fails
    try {
      const fallbackResult = await getJobSuggestions(req, res);
      return;
    } catch (fallbackError) {
      res.status(500).json({ 
        message: "Failed to generate job recommendations",
        error: error.message 
      });
    }
  }
};

/**
 * RECORD USER FEEDBACK ON RECOMMENDATIONS
 * Purpose: Learn from user actions to improve future recommendations
 * Route: POST /api/jobs/recommendation-feedback
 * Authentication: Required
 * Body: { jobId, action, rating }
 * Returns: Success confirmation
 */
export const recordRecommendationFeedback = async (req, res) => {
  try {
    const userId = req.user.id;
    const { jobId, action, rating } = req.body;

    // Validate input
    if (!jobId || !action) {
      return res.status(400).json({ message: "Job ID and action are required" });
    }

    const validActions = ['viewed', 'applied', 'ignored', 'dismissed'];
    if (!validActions.includes(action)) {
      return res.status(400).json({ message: "Invalid action" });
    }

    // Update user's AI insights with feedback
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Initialize AI insights if not present
    if (!user.aiInsights) {
      user.aiInsights = {};
    }
    if (!user.aiInsights.recommendationFeedback) {
      user.aiInsights.recommendationFeedback = [];
    }

    // Add feedback record
    user.aiInsights.recommendationFeedback.push({
      jobId: new mongoose.Types.ObjectId(jobId),
      recommended: true, // This was a recommendation
      userAction: action,
      feedbackScore: rating || null,
      timestamp: new Date()
    });

    // Update behavior insights based on action
    if (action === 'applied') {
      const job = await Job.findById(jobId);
      if (job) {
        // Track applied job type and category
        if (!user.aiInsights.behaviorInsights) {
          user.aiInsights.behaviorInsights = {};
        }
        if (!user.aiInsights.behaviorInsights.appliedJobTypes) {
          user.aiInsights.behaviorInsights.appliedJobTypes = [];
        }
        if (!user.aiInsights.behaviorInsights.appliedJobTypes.includes(job.jobType)) {
          user.aiInsights.behaviorInsights.appliedJobTypes.push(job.jobType);
        }

        // Update category engagement
        if (!user.aiInsights.behaviorInsights.categoryEngagement) {
          user.aiInsights.behaviorInsights.categoryEngagement = [];
        }
        
        const categoryEngagement = user.aiInsights.behaviorInsights.categoryEngagement.find(
          ce => ce.category === job.category
        );
        
        if (categoryEngagement) {
          categoryEngagement.engagementScore += 1;
          categoryEngagement.lastUpdated = new Date();
        } else {
          user.aiInsights.behaviorInsights.categoryEngagement.push({
            category: job.category,
            engagementScore: 1,
            lastUpdated: new Date()
          });
        }
      }
    }

    user.aiInsights.lastBehaviorUpdate = new Date();
    await user.save();

    res.json({ 
      success: true, 
      message: "Feedback recorded successfully",
      action: action
    });

  } catch (error) {
    console.error("Record recommendation feedback error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET USER'S AI INSIGHTS SUMMARY
 * Purpose: Provide overview of user's AI analysis results
 * Route: GET /api/jobs/ai-insights
 * Authentication: Required
 * Returns: Summary of AI analysis and recommendation settings
 */
export const getUserAIInsights = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select('aiInsights recommendationSettings');

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const insights = user.aiInsights || {};
    const settings = user.recommendationSettings || {};

    // Create summary response
    const summary = {
      videoAnalysis: {
        hasAnalysis: !!insights.videoBioAnalysis?.confidence,
        lastAnalyzed: insights.lastVideoAnalysis,
        confidence: insights.videoBioAnalysis?.confidence || 0,
        skillsCount: insights.videoBioAnalysis?.technicalSkills?.length || 0,
        personalityTraits: insights.videoBioAnalysis?.personalityTraits?.length || 0,
        summary: insights.videoBioAnalysis?.summary || null
      },
      profileAnalysis: {
        hasAnalysis: !!insights.profileAnalysis?.confidenceScore,
        lastAnalyzed: insights.lastProfileAnalysis,
        confidence: insights.profileAnalysis?.confidenceScore || 0,
        extractedSkills: insights.profileAnalysis?.extractedSkills?.length || 0,
        specializations: insights.profileAnalysis?.specializations?.length || 0
      },
      behaviorInsights: {
        categoriesViewed: insights.behaviorInsights?.viewedJobCategories?.length || 0,
        appliedJobTypes: insights.behaviorInsights?.appliedJobTypes?.length || 0,
        engagementData: insights.behaviorInsights?.categoryEngagement?.length || 0,
        lastUpdated: insights.lastBehaviorUpdate
      },
      recommendationSettings: {
        aiEnabled: settings.enableAIRecommendations !== false,
        updateFrequency: settings.updateFrequency || 'weekly',
        maxRecommendations: settings.maxRecommendations || 10,
        minMatchScore: settings.minMatchScore || 30
      },
      feedbackCount: insights.recommendationFeedback?.length || 0
    };

    res.json({
      success: true,
      insights: summary,
      needsVideoAnalysis: !summary.videoAnalysis.hasAnalysis,
      needsProfileUpdate: !summary.profileAnalysis.hasAnalysis ||
        (insights.lastProfileAnalysis && 
         new Date() - new Date(insights.lastProfileAnalysis) > 30 * 24 * 60 * 60 * 1000)
    });

  } catch (error) {
    console.error("Get AI insights error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * UPDATE RECOMMENDATION SETTINGS
 * Purpose: Allow users to customize their AI recommendation preferences
 * Route: PUT /api/jobs/recommendation-settings
 * Authentication: Required
 * Body: { enableAIRecommendations, updateFrequency, maxRecommendations, minMatchScore }
 * Returns: Updated settings
 */
export const updateRecommendationSettings = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      enableAIRecommendations, 
      updateFrequency, 
      maxRecommendations, 
      minMatchScore,
      strictness
    } = req.body;

    // Validate input
    const validFrequencies = ['daily', 'weekly', 'monthly'];
    if (updateFrequency && !validFrequencies.includes(updateFrequency)) {
      return res.status(400).json({ message: "Invalid update frequency" });
    }

    if (maxRecommendations && (maxRecommendations < 5 || maxRecommendations > 50)) {
      return res.status(400).json({ message: "Max recommendations must be between 5 and 50" });
    }

    if (minMatchScore && (minMatchScore < 0 || minMatchScore > 100)) {
      return res.status(400).json({ message: "Min match score must be between 0 and 100" });
    }

    // Update user settings
    const updateData = {};
    if (enableAIRecommendations !== undefined) {
      updateData['recommendationSettings.enableAIRecommendations'] = enableAIRecommendations;
    }
    if (updateFrequency) {
      updateData['recommendationSettings.updateFrequency'] = updateFrequency;
    }
    if (maxRecommendations) {
      updateData['recommendationSettings.maxRecommendations'] = maxRecommendations;
    }
    if (minMatchScore !== undefined) {
      updateData['recommendationSettings.minMatchScore'] = minMatchScore;
    }
    if (strictness) {
      const validStrictness = ['strict', 'balanced', 'broad'];
      if (!validStrictness.includes(strictness)) {
        return res.status(400).json({ message: "Invalid strictness value" });
      }
      updateData['recommendationSettings.strictness'] = strictness;
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true, upsert: true }
    ).select('recommendationSettings');

    res.json({
      success: true,
      settings: user.recommendationSettings,
      message: "Recommendation settings updated successfully"
    });

  } catch (error) {
    console.error("Update recommendation settings error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * HELPER FUNCTION: Track AI recommendation views
 */
const trackAIRecommendationView = async (userId, recommendations) => {
  try {
    if (!recommendations || recommendations.length === 0) return;

    const categories = recommendations.map(rec => rec.category).filter(Boolean);
    const uniqueCategories = [...new Set(categories)];

    await User.findByIdAndUpdate(userId, {
      $addToSet: {
        'aiInsights.behaviorInsights.viewedJobCategories': { $each: uniqueCategories }
      },
      $set: {
        'aiInsights.lastBehaviorUpdate': new Date()
      }
    });
  } catch (error) {
    console.error('Error tracking AI recommendation view:', error);
  }
};

/**
 * TRACK JOB VIEW CONTROLLER
 * Purpose: Increments view count when users view job details
 * Route: POST /api/jobs/:id/view
 * Authentication: Not required (can track anonymous views)
 * Parameters: id (job ID from URL)
 * Returns: Success confirmation with updated view count
 * 
 * Used for:
 * - Analytics and popularity tracking
 * - Improving job suggestion algorithm
 * - Providing feedback to job posters
 */
export const trackJobView = async (req, res) => {
  try {
    const jobId = req.params.id;
    
    // Validate job ID format
    if (!mongoose.Types.ObjectId.isValid(jobId)) {
      return res.status(400).json({ message: "Invalid job ID" });
    }

    // Find the job to update view count
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    // Increment view count (handle case where views field doesn't exist)
    job.views = (job.views || 0) + 1;
    await job.save();

    // Return success with updated view count
    res.json({ success: true, views: job.views });
  } catch (err) {
    // Log error and return server error response
    console.error("Track job view error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * SEARCH SUGGESTIONS CONTROLLER
 * Purpose: Provides autocomplete suggestions for job search
 * Route: GET /api/jobs/search/suggestions?query=<search_term>
 * Authentication: Not required (public search)
 * Query Parameters: query (search term, minimum 2 characters)
 * Returns: Categorized suggestions (jobs, companies, locations, skills)
 * 
 * Used by navbar search for real-time autocomplete functionality
 */
export const getSearchSuggestions = async (req, res) => {
  try {
    const { query } = req.query;
    
    // Require minimum query length to avoid too many results
    if (!query || query.length < 2) {
      return res.json({ suggestions: [] });
    }

    // Create case-insensitive regex for flexible matching
    const searchRegex = new RegExp(query, 'i');
    
    // Search across multiple job fields for comprehensive suggestions
    const jobs = await Job.find({
      status: 'active', // Only search active jobs
      $or: [
        { title: searchRegex }, // Match job titles
        { company: searchRegex }, // Match company names
        { skills: { $in: [searchRegex] } }, // Match skills array
        { description: searchRegex }, // Match job descriptions
        { location: searchRegex } // Match locations
      ]
    }).select('title company skills location _id').limit(20); // Limit for performance

    // SUGGESTION CATEGORIZATION AND DEDUPLICATION
    // Use Map to prevent duplicate suggestions across categories
    const suggestionMap = new Map();
    
    jobs.forEach(job => {
      // Add job title suggestions
      if (job.title.toLowerCase().includes(query.toLowerCase())) {
        const key = `job-${job.title.toLowerCase()}`;
        if (!suggestionMap.has(key)) {
          suggestionMap.set(key, {
            type: 'job',
            text: job.title,
            subtitle: `at ${job.company}`,
            id: job._id, // For direct job navigation
            category: 'Jobs'
          });
        }
      }
      
      // Add company name suggestions
      if (job.company.toLowerCase().includes(query.toLowerCase())) {
        const key = `company-${job.company.toLowerCase()}`;
        if (!suggestionMap.has(key)) {
          suggestionMap.set(key, {
            type: 'company',
            text: job.company,
            subtitle: `Company`,
            searchTerm: job.company, // For search filtering
            category: 'Companies'
          });
        }
      }
      
      // Add location suggestions
      if (job.location && job.location.toLowerCase().includes(query.toLowerCase())) {
        const key = `location-${job.location.toLowerCase()}`;
        if (!suggestionMap.has(key)) {
          suggestionMap.set(key, {
            type: 'location',
            text: job.location,
            subtitle: `Location`,
            searchTerm: job.location, // For location-based filtering
            category: 'Locations'
          });
        }
      }
      
      // Add skill suggestions from job requirements
      job.skills?.forEach(skill => {
        if (skill.toLowerCase().includes(query.toLowerCase())) {
          const key = `skill-${skill.toLowerCase()}`;
          if (!suggestionMap.has(key)) {
            suggestionMap.set(key, {
              type: 'skill',
              text: skill,
              subtitle: `Skill`,
              searchTerm: skill, // For skill-based filtering
              category: 'Skills'
            });
          }
        }
      });
    });

    // Convert Map to Array and limit results for performance
    const suggestionArray = Array.from(suggestionMap.values()).slice(0, 8);
    
    res.json({ suggestions: suggestionArray });
  } catch (err) {
    // Log error and return server error response
    console.error("Search suggestions error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET NEW JOB COUNT CONTROLLER
 * Purpose: Returns count of jobs posted since user's last visit
 * Route: GET /api/jobs/new-count
 * Authentication: Required
 * Returns: Count of new jobs for notification badge
 * 
 * Used to show "new jobs" indicators in the UI
 */
export const getNewJobCount = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Get user's last job viewing timestamp from tracking model
    const userJobView = await UserJobView.findOne({ userId });
    const lastViewedAt = userJobView ? userJobView.lastViewedAt : new Date(0); // Default to epoch if never viewed
    
    // Count active jobs created after user's last visit, excluding their own jobs
    const newJobCount = await Job.countDocuments({
      status: 'active',
      createdAt: { $gt: lastViewedAt }, // Jobs created after last view
      postedBy: { $ne: userId } // Exclude user's own job postings
    });
    
    res.json({ count: newJobCount });
  } catch (err) {
    // Log error and return server error response
    console.error("Get new job count error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * MARK JOBS AS VIEWED CONTROLLER
 * Purpose: Updates user's last job viewing timestamp
 * Route: POST /api/jobs/mark-viewed
 * Authentication: Required
 * Returns: Success confirmation
 * 
 * Called when user visits jobs page to reset "new jobs" counter
 */
export const markJobsAsViewed = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Update or create user job view record with current timestamp
    // upsert: true creates the document if it doesn't exist
    await UserJobView.findOneAndUpdate(
      { userId },
      { lastViewedAt: new Date() }, // Set to current timestamp
      { upsert: true, new: true }
    );
    
    res.json({ message: "Jobs marked as viewed" });
  } catch (err) {
    // Log error and return server error response
    console.error("Mark jobs as viewed error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
