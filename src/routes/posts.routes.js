import express from "express";
import { createPost, getPosts, getUserPosts, deletePost, toggleLike, addComment, toggleCommentLike, deleteComment } from "../controllers/post.controller.js";
import { protect } from "../middleware/authMiddleware.js";
import upload from "../middleware/upload.js";

const router = express.Router();

router.get("/", protect, getPosts);
router.get("/user/:userId", protect, getUserPosts);

router.post(
  "/",
  protect,
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "video", maxCount: 1 },
  ]),
  createPost
);

router.post("/:id/like", protect, toggleLike);
router.post("/:id/comment", protect, addComment);
router.post("/:postId/comment/:commentId/like", protect, toggleCommentLike);
router.delete("/:postId/comment/:commentId", protect, deleteComment);
router.delete("/:id", protect, deletePost);

export default router;
