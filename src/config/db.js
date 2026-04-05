// DATABASE CONFIGURATION - MongoDB connection setup for the job portal
// This file establishes the connection to MongoDB using Mongoose ODM
// Called during server startup to initialize database connectivity
import mongoose from "mongoose"; // MongoDB object modeling library for Node.js

let lastConnectionError = null;

/**
 * DATABASE CONNECTION FUNCTION
 * Purpose: Establishes connection to MongoDB database using environment variables
 * Called from: server.js during application startup
 * Environment Variable Required: MONGO_URI (MongoDB connection string)
 *
 * Connection string format examples:
 * - Local: mongodb://localhost:27017/jobportal
 * - MongoDB Atlas: mongodb+srv://username:password@cluster.mongodb.net/jobportal
 *
 * Features:
 * - Async/await for proper error handling
 * - Automatic reconnection and connection pooling via Mongoose
 * - Graceful error handling without killing the HTTP server
 */
const connectDB = async () => {
  try {
    // Connect to MongoDB using connection string from environment variables
    // process.env.MONGO_URI should be set in .env file for security
    // Mongoose handles connection pooling, reconnection, and query optimization automatically
    await mongoose.connect(process.env.MONGO_URI);
    lastConnectionError = null;

    // Log successful connection for debugging and monitoring
    console.log("MongoDB Connected");
    return true;
  } catch (err) {
    // Log connection error details for troubleshooting
    // Common issues: incorrect URI, network problems, authentication failures
    console.error(err.message);
    lastConnectionError = err;
    return false;
  }
};

export const getDatabaseStatus = () => {
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };

  return {
    readyState: mongoose.connection.readyState,
    state: states[mongoose.connection.readyState] || "unknown",
    lastError: lastConnectionError?.message || null,
  };
};

// Export the connection function for use in server.js
// This function must be called before any database operations
export default connectDB;
