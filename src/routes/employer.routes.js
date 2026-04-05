import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { listApplicants, shortlistCandidate, unshortlistCandidate, downloadCV, updateApplicationStatus, updateApplicationScorecard, getJobStageAnalytics, bulkUpdateApplicationStatus, updateApplicationNotes, bulkShortlistCandidates, scheduleInterviewKit, saveInterviewFeedback, respondToInterview } from '../controllers/employer.controller.js';

const router = express.Router();

router.get('/jobs/:jobId/applicants', protect, listApplicants);
router.get('/jobs/:jobId/analytics', protect, getJobStageAnalytics);
router.patch('/jobs/:jobId/applications/:userId/status', protect, updateApplicationStatus);
router.patch('/jobs/:jobId/applications/bulk-status', protect, bulkUpdateApplicationStatus);
router.post('/jobs/:jobId/applications/bulk-shortlist', protect, bulkShortlistCandidates);
router.put('/jobs/:jobId/applications/:userId/scorecard', protect, updateApplicationScorecard);
router.put('/jobs/:jobId/applications/:userId/notes', protect, updateApplicationNotes);
router.post('/jobs/:jobId/interviews', protect, scheduleInterviewKit);
router.post('/jobs/:jobId/applications/:userId/interview-feedback', protect, saveInterviewFeedback);
router.post('/jobs/:jobId/shortlist/:userId', protect, shortlistCandidate);
router.post('/jobs/:jobId/unshortlist/:userId', protect, unshortlistCandidate);
router.patch('/interviews/:meetingId/respond', protect, respondToInterview);
router.get('/users/:userId/cv', protect, downloadCV);

export default router;
