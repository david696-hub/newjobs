// AUTHENTICATION CONTROLLER - Handles user registration, login, and profile retrieval
// This controller manages JWT-based authentication for the job portal system
// Used by frontend for user registration, login, and maintaining user sessions
import User from "../models/User.js";
import bcrypt from "bcryptjs"; // Library for hashing passwords securely
import jwt from "jsonwebtoken"; // Library for creating and verifying JSON Web Tokens
import { normalizeUserMedia } from "../utils/mediaUrls.js";

const normalizeEmail = (value) => String(value || "").trim().toLowerCase();
const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

// JWT TOKEN GENERATION UTILITY
// Creates a signed JWT token containing the user's ID for authentication
// Token expires in 30 days and is used to authenticate API requests
const generateToken = (id) => {
  if (!isNonEmptyString(process.env.JWT_SECRET)) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "30d" });
};

const shouldUseAuthCookies = () => String(process.env.AUTH_USE_COOKIES || "").toLowerCase() === "true";

const isSecureRequest = (req) =>
  req.secure || req.headers["x-forwarded-proto"] === "https" || String(process.env.COOKIE_SECURE || "").toLowerCase() === "true";

const setAuthCookie = (req, res, token) => {
  if (!shouldUseAuthCookies()) return;

  const secure = isSecureRequest(req);
  const sameSite = secure ? "none" : "lax";

  res.cookie(process.env.AUTH_COOKIE_NAME || "token", token, {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: "/",
  });
};

const buildAuthResponse = (user, token) => ({
  _id: user.id,
  username: user.username,
  email: user.email,
  role: user.role || "user",
  token,
});

/**
 * USER REGISTRATION CONTROLLER
 * Purpose: Creates a new user account in the system
 * Route: POST /api/auth/register
 * Body: { username, email, password }
 * Returns: User object with JWT token for immediate login
 */
export const registerUser = async (req, res) => {
  const { username, email, password } = req.body || {};
  const normalizedEmail = normalizeEmail(email);

  if (!isNonEmptyString(username) || !isNonEmptyString(normalizedEmail) || !isNonEmptyString(password)) {
    return res.status(400).json({ message: "Username, email, and password are required" });
  }

  try {
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) return res.status(400).json({ message: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      username: username.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    const token = generateToken(user.id);
    setAuthCookie(req, res, token);
    res.status(201).json(buildAuthResponse(user, token));
  } catch (err) {
    console.error("registerUser error:", err?.stack || err, { body: req.body });
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * USER LOGIN CONTROLLER
 * Purpose: Authenticates existing user and provides JWT token
 * Route: POST /api/auth/login
 * Body: { email, password }
 * Returns: User object with JWT token if credentials are valid
 */
export const loginUser = async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = normalizeEmail(email);

  // Basic validation to avoid runtime errors
  if (!isNonEmptyString(normalizedEmail) || !isNonEmptyString(password)) {
    console.warn("loginUser called with missing credentials", { body: req.body });
    return res.status(400).json({ message: "Email and password are required" });
  }

  try {
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    if (!isNonEmptyString(user.password)) {
      console.error("loginUser error: user record is missing a password hash", {
        userId: user.id,
        email: normalizedEmail,
      });
      return res.status(500).json({ message: "Account is not configured for password login" });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = generateToken(user.id);
    setAuthCookie(req, res, token);
    return res.json(buildAuthResponse(user, token));
  } catch (err) {
    // Improved logging to help diagnose server errors during login
    console.error("loginUser error:", err?.stack || err, {
      email: normalizedEmail,
      hasBody: Boolean(req.body),
    });
    return res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET USER PROFILE CONTROLLER
 * Purpose: Retrieves the authenticated user's complete profile data
 * Route: GET /api/auth/me
 * Authentication: Required (uses req.user.id from auth middleware)
 * Returns: Complete user profile without password field
 */
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    res.json(normalizeUserMedia(req, user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
