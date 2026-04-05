import express from "express";
import { protect, requireAdmin } from "../middleware/authMiddleware.js";
import {
  adminExists,
  bootstrapAdmin,
  getAdminStats,
  adminListUsers,
  adminUpdateUserRole,
  adminDeleteUser,
  adminListJobs,
  adminUpdateJobStatus,
  adminDeleteJob,
  adminListPosts,
  adminDeletePost,
} from "../controllers/admin.controller.js";

const router = express.Router();

// Public bootstrap endpoints
router.get("/exists", adminExists);
router.post("/bootstrap", bootstrapAdmin);

// All routes below require admin
router.use(protect, requireAdmin);

// Stats
router.get("/stats", getAdminStats);

// Users
router.get("/users", adminListUsers);
router.put("/users/:id/role", adminUpdateUserRole);
router.delete("/users/:id", adminDeleteUser);

// Jobs
router.get("/jobs", adminListJobs);
router.put("/jobs/:id/status", adminUpdateJobStatus);
router.delete("/jobs/:id", adminDeleteJob);

// Posts
router.get("/posts", adminListPosts);
router.delete("/posts/:id", adminDeletePost);

export default router;
