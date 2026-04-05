import express from "express";
import { getUserById, updateUser, getAllUsers, deleteUser, adminListUsers, adminUpdateUserRole } from "../controllers/user.controller.js";
import { protect, requireAdmin } from "../middleware/authMiddleware.js";
import upload from "../middleware/upload.js";

const router = express.Router();

router.get("/", protect, getAllUsers);
router.get("/:id", protect, getUserById);
router.put(
  "/:id",
  protect,
  upload.fields([
    { name: "profilePicture", maxCount: 1 },
    { name: "coverPicture", maxCount: 1 },
    { name: "videoBio", maxCount: 1 },
  ]),
  updateUser
);
// Delete account (self or admin)
router.delete("/:id", protect, deleteUser);

// Admin endpoints
router.get("/admin/list", protect, requireAdmin, adminListUsers);
router.put("/:id/role", protect, requireAdmin, adminUpdateUserRole);

export default router;
