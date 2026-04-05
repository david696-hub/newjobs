import express from "express";
import {
  createJob,
  getJobs,
  getJobById,
  updateJob,
  deleteJob,
  applyJob,
  getJobSuggestions,
  getAIJobSuggestions,
  recordRecommendationFeedback,
  getUserAIInsights,
  updateRecommendationSettings,
  trackJobView,
  getSearchSuggestions,
  getNewJobCount,
  markJobsAsViewed,
  getMyJobApplications,
  getMyApplicationForJob
} from "../controllers/job.controller.js";
import { protect } from "../middleware/authMiddleware.js";
import documentUpload from "../middleware/documentUpload.js";

const router = express.Router();

router.route("/").post(protect, createJob).get(getJobs);
router.get("/applications/me", protect, getMyJobApplications);
router.route("/:id").get(getJobById).put(protect, updateJob).delete(protect, deleteJob);
router.get("/:id/application", protect, getMyApplicationForJob);
router.route("/:id/apply").post(protect, documentUpload.single("cv"), applyJob);

// Job suggestions endpoints
router.get('/suggestions/for-me', protect, getJobSuggestions); // Legacy basic recommendations
router.get('/suggestions/ai-powered', protect, getAIJobSuggestions); // New AI-powered recommendations

// AI insights and feedback endpoints
router.post('/recommendation-feedback', protect, recordRecommendationFeedback);
router.get('/ai-insights', protect, getUserAIInsights);
router.put('/recommendation-settings', protect, updateRecommendationSettings);

// Get search suggestions for autocomplete
router.get('/search/suggestions', getSearchSuggestions);

// Get new job count for user
router.get('/count/new', protect, getNewJobCount);

// Mark jobs as viewed
router.post('/mark-viewed', protect, markJobsAsViewed);

// Track job view
router.post('/:id/view', trackJobView);

export default router;
