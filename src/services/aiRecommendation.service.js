import User from "../models/User.js";
import Job from "../models/Job.js";
import { analyzeVideoBio, analyzeProfileContent } from "./aiAnalysis.service.js";

const DEFAULT_AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";
const DEFAULT_TIMEOUT_MS = Number(process.env.AI_SERVICE_TIMEOUT_MS || 15000);

export const generateAIRecommendations = async (userId, options = {}) => {
  try {
    const {
      limit = 10,
      categories = null,
      includeApplied = false,
      minScore,
      strictness,
    } = options;

    const user = await User.findById(userId);
    if (!user) {
      throw new Error("User not found");
    }

    if (!user.recommendationSettings?.enableAIRecommendations) {
      return { recommendations: [], message: "AI recommendations disabled" };
    }

    await ensureUserAIInsights(user);

    const candidateJobs = await getCandidateJobs(userId, { categories, includeApplied });
    const strictnessLevel = strictness || user.recommendationSettings?.strictness || "balanced";
    const strictnessConfig = getStrictnessConfig(strictnessLevel);
    const minScoreEffective =
      typeof minScore === "number" ? minScore : strictnessConfig.minScore;

    const payload = {
      userId: String(userId),
      strictness: strictnessLevel,
      minScore: minScoreEffective,
      limit,
      user: serializeUser(user),
      jobs: candidateJobs.map((job) => serializeJob(job)),
    };

    const response = await requestPythonRecommendations(payload);
    const recommendations = Array.isArray(response?.recommendations)
      ? response.recommendations.slice(0, limit)
      : [];

    await updateUserBehaviorInsights(userId, recommendations);

    return {
      recommendations,
      totalCandidates:
        typeof response?.totalCandidates === "number"
          ? response.totalCandidates
          : candidateJobs.length,
      totalRecommendations:
        typeof response?.totalRecommendations === "number"
          ? response.totalRecommendations
          : recommendations.length,
      userInsights: response?.userInsights || getUserInsightsSummary(user),
      strictness: response?.strictness || strictnessLevel,
      minScore:
        typeof response?.minScore === "number" ? response.minScore : minScoreEffective,
      generatedAt: response?.generatedAt || new Date(),
    };
  } catch (error) {
    console.error("AI recommendation generation error:", error);
    throw new Error(`Failed to generate AI recommendations: ${error.message}`);
  }
};

const getStrictnessConfig = (level) => {
  const configs = {
    strict: {
      minScore: 45,
      skillsMatch: 55,
      headlineTitleMatch: 60,
      aboutTextMatch: 65,
      experienceMatch: 80,
      locationMatch: 80,
      semanticMatch: 55,
      educationMatch: 70,
    },
    balanced: {
      minScore: 30,
      skillsMatch: 40,
      headlineTitleMatch: 45,
      aboutTextMatch: 50,
      experienceMatch: 70,
      locationMatch: 70,
      semanticMatch: 45,
      educationMatch: 60,
    },
    broad: {
      minScore: 20,
      skillsMatch: 30,
      headlineTitleMatch: 35,
      aboutTextMatch: 40,
      experienceMatch: 60,
      locationMatch: 60,
      semanticMatch: 35,
      educationMatch: 50,
    },
  };

  return configs[level] || configs.balanced;
};

const ensureUserAIInsights = async (user) => {
  const needsVideoAnalysis =
    user.videoBio &&
    (!user.aiInsights?.lastVideoAnalysis ||
      new Date() - user.aiInsights.lastVideoAnalysis > 7 * 24 * 60 * 60 * 1000);

  const needsProfileAnalysis =
    !user.aiInsights?.lastProfileAnalysis ||
    new Date() - user.aiInsights.lastProfileAnalysis > 30 * 24 * 60 * 60 * 1000;

  let updated = false;

  if (needsVideoAnalysis) {
    try {
      const sampleTranscript = generateSampleTranscript(user);
      const videoAnalysis = await analyzeVideoBio(user.videoBio, sampleTranscript);

      if (videoAnalysis) {
        user.aiInsights = user.aiInsights || {};
        user.aiInsights.videoBioAnalysis = videoAnalysis;
        user.aiInsights.lastVideoAnalysis = new Date();
        updated = true;
      }
    } catch (error) {
      console.error("Video analysis failed:", error);
    }
  }

  if (needsProfileAnalysis) {
    try {
      const profileAnalysis = await analyzeProfileContent({
        bio: user.bio,
        experience: user.experience,
        education: user.education,
        headline: user.headline,
      });

      if (profileAnalysis) {
        user.aiInsights = user.aiInsights || {};
        user.aiInsights.profileAnalysis = profileAnalysis;
        user.aiInsights.lastProfileAnalysis = new Date();
        updated = true;
      }
    } catch (error) {
      console.error("Profile analysis failed:", error);
    }
  }

  if (updated) {
    await user.save();
  }
};

const getCandidateJobs = async (userId, options = {}) => {
  const { categories, includeApplied } = options;

  const query = {
    status: "active",
    postedBy: { $ne: userId },
  };

  if (!includeApplied) {
    query.applicants = { $ne: userId };
  }

  if (categories && categories.length > 0) {
    query.category = { $in: categories };
  }

  return Job.find(query)
    .populate("postedBy", "username email")
    .sort({ createdAt: -1 })
    .limit(100);
};

const serializeUser = (user) => {
  const document = typeof user.toObject === "function" ? user.toObject() : user;

  return {
    _id: String(document._id),
    username: document.username || "",
    email: document.email || "",
    headline: document.headline || "",
    location: document.location || "",
    bio: document.bio || "",
    videoBio: document.videoBio || "",
    experience: Array.isArray(document.experience) ? document.experience : [],
    education: Array.isArray(document.education) ? document.education : [],
    aiInsights: document.aiInsights || {},
    recommendationSettings: document.recommendationSettings || {},
  };
};

const serializeJob = (job) => {
  const document = typeof job.toObject === "function" ? job.toObject() : job;
  const postedBy =
    document.postedBy && typeof document.postedBy === "object"
      ? {
          _id: document.postedBy._id ? String(document.postedBy._id) : null,
          username: document.postedBy.username || "",
          email: document.postedBy.email || "",
        }
      : document.postedBy
        ? String(document.postedBy)
        : null;

  return {
    ...document,
    _id: String(document._id),
    postedBy,
    applicants: Array.isArray(document.applicants)
      ? document.applicants.map((value) => String(value))
      : [],
    shortlisted: Array.isArray(document.shortlisted)
      ? document.shortlisted.map((value) => String(value))
      : [],
  };
};

const requestPythonRecommendations = async (payload) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(`${DEFAULT_AI_SERVICE_URL}/recommend`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const rawText = await response.text();
    const data = rawText ? safeJsonParse(rawText) : null;

    if (!response.ok) {
      const message = data?.detail || data?.message || rawText || "Recommendation service failed";
      console.warn("AI recommendation service error:", message);
      // Return fallback recommendations instead of throwing error
      return { recommendations: [], fallback: true, message: "AI service unavailable" };
    }

    if (!data) {
      console.warn("AI service returned empty response");
      return { recommendations: [], fallback: true, message: "AI service returned empty response" };
    }

    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      console.warn("AI recommendation service timed out");
      return { recommendations: [], fallback: true, message: "AI service timed out" };
    }

    console.warn("AI recommendation service error:", error.message);
    // Return fallback recommendations instead of crashing
    return { recommendations: [], fallback: true, message: "AI service unavailable" };
  } finally {
    clearTimeout(timeoutId);
  }
};

const safeJsonParse = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const generateSampleTranscript = (user) => {
  const parts = [];

  if (user.headline) parts.push(`Hi, I'm ${user.username}. ${user.headline}`);
  if (user.bio) parts.push(user.bio);

  if (user.experience?.length > 0) {
    const exp = user.experience[0];
    parts.push(`I work as a ${exp.title} at ${exp.company}.`);
  }

  if (parts.length === 0) {
    parts.push(`Hi, I'm ${user.username}. I'm looking for new opportunities in my field.`);
  }

  return parts.join(" ");
};

const getUserInsightsSummary = (user) => ({
  hasVideoAnalysis: !!user.aiInsights?.videoBioAnalysis?.confidence,
  hasProfileAnalysis: !!user.aiInsights?.profileAnalysis?.confidenceScore,
  skillsCount:
    (user.aiInsights?.videoBioAnalysis?.technicalSkills?.length || 0) +
    (user.aiInsights?.profileAnalysis?.extractedSkills?.length || 0),
  lastAnalysis: user.aiInsights?.lastVideoAnalysis || user.aiInsights?.lastProfileAnalysis,
});

const updateUserBehaviorInsights = async (userId, recommendations) => {
  try {
    const categories = recommendations.map((rec) => rec.category).filter(Boolean);
    const uniqueCategories = [...new Set(categories)];

    await User.findByIdAndUpdate(userId, {
      $addToSet: {
        "aiInsights.behaviorInsights.viewedJobCategories": { $each: uniqueCategories },
      },
      $set: {
        "aiInsights.lastBehaviorUpdate": new Date(),
      },
    });
  } catch (error) {
    console.error("Error updating behavior insights:", error);
  }
};

export default {
  generateAIRecommendations,
};
