// REGISTER COMPONENT - User registration and account creation
// This component handles new user registration with automatic login and session establishment
// Features: form validation, error handling, automatic authentication, responsive design
import { useState } from "react"; // React hook for state management
import { useNavigate, Link } from "react-router-dom"; // React Router for navigation and linking
import api from "../api"; // API client for HTTP requests to backend
import { useDarkMode } from "../contexts/DarkModeContext"; // Dark mode context

export default function Register() {
  // FORM STATE MANAGEMENT
  const [username, setUsername] = useState(""); // User display name input field
  const [email, setEmail] = useState(""); // User email input field
  const [password, setPassword] = useState(""); // User password input field
  
  // NAVIGATION
  const navigate = useNavigate(); // React Router navigation function

  // DARK MODE CONTEXT
  const { isDarkMode } = useDarkMode(); // Dark mode state

  // REGISTRATION FORM SUBMISSION HANDLER
  // Handles user account creation and automatic authentication
  const handleSubmit = async (e) => {
    e.preventDefault(); // Prevent default form submission behavior
    
    try {
      // CREATE NEW USER ACCOUNT
      // POST /auth/register - Send user data for account creation
      const res = await api.post("/auth/register", { username, email, password });
      
      // AUTOMATIC AUTHENTICATION AFTER REGISTRATION
      // Store JWT token and user ID in localStorage for immediate session
      localStorage.setItem("token", res.data.token); // JWT token for API authentication
      localStorage.setItem("userId", res.data._id); // User ID for profile identification
      localStorage.setItem("username", res.data.username || username);
      localStorage.setItem("role", res.data.role || "user");
      
      // SUCCESS FEEDBACK AND REDIRECTION
      alert("Registration successful!"); // User feedback for successful registration
      navigate("/dashboard"); // Navigate to main application
    } catch (err) {
      // ERROR HANDLING
      // Display user-friendly error message for failed registration
      alert(err.response?.data?.message || "Registration failed");
    }
  };

  return (
    // REGISTRATION PAGE LAYOUT
    // Centered registration form with responsive design
    <div className="flex justify-center items-center h-screen bg-bg-primary">
      {/* REGISTRATION FORM CONTAINER */}
      <form onSubmit={handleSubmit} className="ui-card p-6 w-96 shadow-professional">
        {/* FORM TITLE */}
        <h2 className="text-2xl font-bold mb-4 text-center text-text-primary">Register</h2>
        
        {/* USERNAME INPUT FIELD */}
        <label htmlFor="register-username" className="sr-only">Username</label>
        <input
          id="register-username"
          name="username"
          type="text"
          placeholder="Username"
          className="ui-input mb-3"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required // HTML5 validation for required field
        />
        
        {/* EMAIL INPUT FIELD */}
        <label htmlFor="register-email" className="sr-only">Email</label>
        <input
          id="register-email"
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          className="ui-input mb-3"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required // HTML5 validation for email format
        />
        
        {/* PASSWORD INPUT FIELD */}
        <label htmlFor="register-password" className="sr-only">Password</label>
        <input
          id="register-password"
          name="password"
          type="password"
          placeholder="Password"
          autoComplete="new-password"
          className="ui-input mb-3"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required // HTML5 validation for required field
        />
        
        {/* SUBMIT BUTTON */}
        <button className="ui-button-primary w-full">
          Register
        </button>
        
        {/* LOGIN LINK */}
        {/* Link to login page for existing users */}
        <p className="mt-4 text-sm text-center text-text-secondary">
          Already have an account? <Link to="/" className="text-primary-500 hover:text-primary-400 transition-colors">Login</Link>
        </p>
      </form>
    </div>
  );
}
