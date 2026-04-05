import User from "../models/User.js";
import Job from "../models/Job.js";
import Post from "../models/post.model.js";
import bcrypt from "bcryptjs";

// PUBLIC: Check if an admin exists
export const adminExists = async (req, res) => {
  try {
    const count = await User.countDocuments({ role: 'admin' });
    res.json({ exists: count > 0 });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PUBLIC: Bootstrap first admin (only allowed if no admin exists)
export const bootstrapAdmin = async (req, res) => {
  try {
    const count = await User.countDocuments({ role: 'admin' });
    if (count > 0) return res.status(403).json({ message: 'Admin already exists' });

    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'username, email, and password are required' });
    }

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already in use' });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hashed, role: 'admin' });

    res.status(201).json({ _id: user.id, username: user.username, email: user.email, role: user.role });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// === STATS ===
export const getAdminStats = async (req, res) => {
  try {
    const [users, jobs, posts, activeJobs, closedJobs] = await Promise.all([
      User.countDocuments({}),
      Job.countDocuments({}),
      Post.countDocuments({}),
      Job.countDocuments({ status: 'active' }),
      Job.countDocuments({ status: 'closed' }),
    ]);

    const since = new Date();
    since.setDate(since.getDate() - 7);

    const recentUsers = await User.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    const recentJobs = await Job.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    res.json({ counts: { users, jobs, posts, activeJobs, closedJobs }, recent: { users: recentUsers, jobs: recentJobs } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// === USERS ===
export const adminListUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page || 1);
    const limit = parseInt(req.query.limit || 20);
    const search = req.query.search;
    const q = {};
    if (search) q.$or = [{ username: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      User.find(q).select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(q),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

export const adminUpdateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) return res.status(400).json({ message: 'Invalid role' });
    const updated = await User.findByIdAndUpdate(id, { $set: { role } }, { new: true }).select('-password');
    if (!updated) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'Role updated', user: updated });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

export const adminDeleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    await User.findByIdAndDelete(id);
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// === JOBS ===
export const adminListJobs = async (req, res) => {
  try {
    const page = parseInt(req.query.page || 1);
    const limit = parseInt(req.query.limit || 20);
    const search = req.query.search;
    const status = req.query.status;
    const q = {};
    if (status) q.status = status;
    if (search) q.$or = [
      { title: { $regex: search, $options: 'i' } },
      { company: { $regex: search, $options: 'i' } },
      { location: { $regex: search, $options: 'i' } },
    ];
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Job.find(q).populate('postedBy', 'username email role').sort({ createdAt: -1 }).skip(skip).limit(limit),
      Job.countDocuments(q),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

export const adminUpdateJobStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['active', 'closed', 'draft'].includes(status)) return res.status(400).json({ message: 'Invalid status' });
    const updated = await Job.findByIdAndUpdate(id, { $set: { status } }, { new: true });
    if (!updated) return res.status(404).json({ message: 'Job not found' });
    res.json({ message: 'Status updated', job: updated });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

export const adminDeleteJob = async (req, res) => {
  try {
    const { id } = req.params;
    await Job.findByIdAndDelete(id);
    res.json({ message: 'Job deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// === POSTS ===
export const adminListPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page || 1);
    const limit = parseInt(req.query.limit || 20);
    const search = req.query.search;
    const q = {};
    if (search) q.$or = [{ content: { $regex: search, $options: 'i' } }];
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Post.find(q).populate('postedBy', 'username email role').sort({ createdAt: -1 }).skip(skip).limit(limit),
      Post.countDocuments(q),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

export const adminDeletePost = async (req, res) => {
  try {
    const { id } = req.params;
    await Post.findByIdAndDelete(id);
    res.json({ message: 'Post deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
