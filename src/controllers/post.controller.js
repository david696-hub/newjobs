import Post from "../models/post.model.js";
import path from "path";
import fs from "fs";
import { normalizeUserMedia } from "../utils/mediaUrls.js";

// Helper to get full URL for media
const getFullUrl = (req, filePath) => filePath ? `${req.protocol}://${req.get("host")}/${filePath}` : null;

const normalizePostResponse = (req, post) => {
  const plain = typeof post.toObject === "function" ? post.toObject() : post;

  return {
    ...plain,
    image: getFullUrl(req, plain.image),
    video: getFullUrl(req, plain.video),
    postedBy: plain.postedBy && typeof plain.postedBy === "object" ? normalizeUserMedia(req, plain.postedBy) : plain.postedBy,
    comments: (plain.comments || []).map((comment) => ({
      ...comment,
      user: comment.user && typeof comment.user === "object" ? normalizeUserMedia(req, comment.user) : comment.user,
    })),
  };
};

// --- CREATE POST ---
export const createPost = async (req, res) => {
  try {
    const { content } = req.body;

    if (!content && !req.files?.image && !req.files?.video) {
      return res.status(400).json({ message: "Post must have content, image, or video" });
    }

    const newPost = new Post({
      content: content || "",
      postedBy: req.user.id,
    });

    if (req.files) {
      if (req.files.image && req.files.image[0]) {
        newPost.image = `uploads/${req.files.image[0].filename}`;
      }
      if (req.files.video && req.files.video[0]) {
        newPost.video = `uploads/${req.files.video[0].filename}`;
      }
    }

    const savedPost = await newPost.save();

    res.status(201).json({
      ...savedPost._doc,
      image: getFullUrl(req, savedPost.image),
      video: getFullUrl(req, savedPost.video),
    });
  } catch (err) {
    console.error("Error creating post:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// --- GET ALL POSTS ---
export const getPosts = async (req, res) => {
  try {
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .populate("postedBy", "username email role profilePicture")
      .populate("likes", "username")
      .populate("comments.user", "username role profilePicture");

    const postsWithUrls = posts.map((post) => normalizePostResponse(req, post));

    res.status(200).json(postsWithUrls);
  } catch (err) {
    console.error("Error fetching posts:", err);
    res.status(500).json({ message: err.message });
  }
};

// --- GET USER POSTS ---
export const getUserPosts = async (req, res) => {
  try {
    const posts = await Post.find({ postedBy: req.params.userId })
      .sort({ createdAt: -1 })
      .populate("postedBy", "username email role profilePicture")
      .populate("likes", "username")
      .populate("comments.user", "username role profilePicture");

    const postsWithUrls = posts.map((post) => normalizePostResponse(req, post));

    res.status(200).json(postsWithUrls);
  } catch (err) {
    console.error("Error fetching user posts:", err);
    res.status(500).json({ message: "Error fetching user posts", error: err.message });
  }
};

// --- TOGGLE POST LIKE ---
export const toggleLike = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const userId = req.user.id;
    const isLiked = post.likes.includes(userId);

    if (isLiked) {
      post.likes = post.likes.filter(id => id.toString() !== userId);
    } else {
      post.likes.push(userId);
    }

    await post.save();
    await post.populate("likes", "username");

    res.json({
      likes: post.likes,
      isLiked: !isLiked,
      likesCount: post.likes.length,
    });
  } catch (err) {
    console.error("Error toggling like:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// --- ADD COMMENT ---
export const addComment = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || text.trim() === "") {
      return res.status(400).json({ message: "Comment text is required" });
    }

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const newComment = {
      user: req.user.id,
      text: text.trim(),
      likes: [],
      createdAt: new Date(),
    };

    post.comments.push(newComment);
    await post.save();
    await post.populate("comments.user", "username role profilePicture");

    res.json({
      comment: normalizePostResponse(req, post).comments[post.comments.length - 1],
      commentsCount: post.comments.length,
    });
  } catch (err) {
    console.error("Error adding comment:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// --- TOGGLE COMMENT LIKE ---
export const toggleCommentLike = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    const userId = req.user.id;
    const isLiked = comment.likes.includes(userId);

    if (isLiked) {
      comment.likes = comment.likes.filter(id => id.toString() !== userId);
    } else {
      comment.likes.push(userId);
    }

    await post.save();
    res.json({
      likes: comment.likes,
      isLiked: !isLiked,
      likesCount: comment.likes.length,
    });
  } catch (err) {
    console.error("Error toggling comment like:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// --- DELETE COMMENT ---
export const deleteComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (comment.user.toString() !== req.user.id && post.postedBy.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to delete this comment" });
    }

    post.comments.pull(commentId);
    await post.save();

    res.json({
      message: "Comment deleted successfully",
      commentsCount: post.comments.length,
    });
  } catch (err) {
    console.error("Error deleting comment:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// --- DELETE POST ---
export const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    if (post.postedBy.toString() !== req.user.id)
      return res.status(403).json({ message: "Not authorized" });

    [post.image, post.video].forEach(file => {
      if (file) {
        const filePath = path.join(process.cwd(), file);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
    });

    await post.deleteOne();
    res.json({ message: "Post and files deleted successfully" });
  } catch (err) {
    console.error("Error deleting post:", err);
    res.status(500).json({ message: "Server error" });
  }
};
