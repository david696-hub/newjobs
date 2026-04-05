// ROLE REQUEST ROUTES - Handle role request endpoints
import express from "express";
import {
  submitRoleRequest,
  getPendingRequests,
  getAllRequests,
  getUserRequests,
  approveRoleRequest,
  rejectRoleRequest,
  getRoleRequestStats,
} from "../controllers/roleRequest.controller.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

// User routes
router.post("/submit", protect, submitRoleRequest); // POST /api/role-requests/submit
router.get("/my-requests", protect, getUserRequests); // GET /api/role-requests/my-requests

// Admin routes (protected with adminOnly middleware)
router.get("/pending", protect, adminOnly, getPendingRequests); // GET /api/role-requests/pending
router.get("/all", protect, adminOnly, getAllRequests); // GET /api/role-requests/all
router.patch("/:requestId/approve", protect, adminOnly, approveRoleRequest); // PATCH /api/role-requests/:id/approve
router.patch("/:requestId/reject", protect, adminOnly, rejectRoleRequest); // PATCH /api/role-requests/:id/reject
router.get("/stats", protect, adminOnly, getRoleRequestStats); // GET /api/role-requests/stats

export default router;
