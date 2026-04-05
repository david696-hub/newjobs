// AUTHENTICATION MIDDLEWARE - Protects routes by verifying JWT tokens
// This middleware runs before protected route handlers to ensure user is authenticated
// Used on routes like notifications, job applications, profile updates, etc.
import jwt from "jsonwebtoken"; // Library for verifying JSON Web Tokens
import User from "../models/User.js"; // User model to fetch authenticated user data

/**
 * PROTECT MIDDLEWARE FUNCTION
 * Purpose: Verifies JWT token and attaches user data to request object
 * Usage: Applied to protected routes that require authentication
 * Sets req.user with authenticated user's data for use in controllers
 * 
 * How it works:
 * 1. Extracts JWT token from Authorization header
 * 2. Verifies token signature and expiration
 * 3. Fetches user data from database using token's user ID
 * 4. Attaches user data to req.user for controller access
 * 5. Calls next() to continue to the actual route handler
 */
export const protect = async (req, res, next) => {
  // Extract JWT token from Authorization header
  // Expected format: "Bearer <token>" - we take the second part after splitting by space
  let token = req.headers.authorization?.split(" ")[1];
  
  // If no token provided, reject the request immediately
  // Frontend should include token in Authorization header for protected routes
  if (!token) return res.status(401).json({ message: "Not authorized" });

  try {
    // Verify the JWT token using the secret key from environment variables
    // This checks if token is valid, not expired, and properly signed
    // Returns decoded payload containing user ID if valid
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Fetch the complete user data from database using ID from token
    // .select("-password") excludes password field for security
    // This user object becomes available as req.user in all subsequent controllers
    req.user = await User.findById(decoded.id).select("-password");
    
    // Continue to the next middleware or route handler
    // Controllers can now access authenticated user via req.user
    next();
  } catch (err) {
    // Token verification failed (invalid signature, expired, malformed, etc.)
    // Return 401 Unauthorized - frontend should redirect to login
    res.status(401).json({ message: "Invalid token" });
  }
};
