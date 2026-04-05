import express from "express";
import { getMyAvailability, upsertMyAvailability } from "../controllers/availability.controller.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/me", protect, getMyAvailability);
router.put("/me", protect, upsertMyAvailability);

export default router;
