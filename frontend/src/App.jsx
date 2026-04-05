// MAIN APP COMPONENT - Root component with React Router configuration
// This component defines the entire application's routing structure and layout organization
// Features: nested routing, layout wrapper, error boundaries, authentication flow
import { BrowserRouter as Router, Routes, Route } from "react-router-dom"; // React Router for client-side routing
import { DarkModeProvider } from "./contexts/DarkModeContext"; // Dark mode context provider

// AUTHENTICATION PAGES (No navbar/layout)
import Login from "./pages/Login"; // User login page with JWT authentication
import Register from "./pages/Register"; // User registration page with form validation
import AdminLogin from "./pages/AdminLogin"; // Admin bootstrap/login page
import LocalVideoChat from "./pages/LocalVideoChat";

// MAIN APPLICATION PAGES (With navbar/layout)
import Dashboard from "./pages/Dashboard"; // Social feed with posts, likes, comments
import PostJob from "./pages/PostJob"; // Job posting creation form
import EditJob from "./pages/EditJob"; // Job editing form
import Jobs from "./pages/Jobs"; // Job listings with search and filtering
import JobDetails from "./pages/JobDetails"; // Individual job details and application
import MessagePage from "./pages/MessagePage"; // Real-time messaging interface
import InboxPage from "./pages/InboxPage"; // Message conversations overview
import Profile from "./pages/Profile"; // User profile management and display
import VideoRoom from "./pages/VideoRoom"; // WebRTC video conferencing
import Connections from "./pages/Connections"; // User connections and networking
import Notifications from "./pages/Notifications"; // User notifications management
import AIInsightsDashboard from "./components/AIInsightsDashboard"; // AI insights and recommendation dashboard
import AdminDashboard from "./pages/AdminDashboard"; // Admin dashboard page
import RoleRequestPage from "./pages/RoleRequestPage"; // Role request submission page
import RoleRequestManagement from "./pages/RoleRequestManagement"; // Admin role request management
import EmployerDashboard from "./pages/EmployerDashboard";
import MyApplications from "./pages/MyApplications";

// LAYOUT AND ERROR HANDLING COMPONENTS
import Layout from "./components/Layout"; // Wrapper component with navbar and common layout
import ErrorBoundary from "./components/ErrorBoundary"; // Error boundary for graceful error handling

function App() {
  return (
    // DARK MODE PROVIDER WRAPPER
    // Provides dark mode context to entire application
    <DarkModeProvider>
      {/* BROWSER ROUTER SETUP */}
      {/* Enables client-side routing for single-page application behavior */}
      <Router>
        <Routes>
          {/* AUTHENTICATION ROUTES - No Layout Wrapper */}
          {/* These routes render without the navbar/layout for clean auth experience */}
          <Route path="/" element={<Login />} /> {/* Root path redirects to login */}
          <Route path="/register" element={<Register />} /> {/* User registration */}
          <Route path="/admin-login" element={<AdminLogin />} /> {/* Admin bootstrap/login */}
          <Route path="/local-video" element={<LocalVideoChat />} />
          <Route path="/local-video/:roomId" element={<LocalVideoChat />} />

          {/* PROTECTED ROUTES - With Layout Wrapper */}
          {/* All authenticated pages are wrapped in Layout component for consistent UI */}
          <Route
            path="/*" // Catch-all route for all authenticated pages
            element={<Layout />} // Layout component provides navbar, sidebar, and common structure
          >
            {/* MAIN APPLICATION PAGES */}
            <Route path="dashboard" element={<Dashboard />} /> {/* Social feed and posts */}
            <Route path="post-job" element={<PostJob />} /> {/* Job creation form */}
            <Route path="jobs" element={<Jobs />} /> {/* Job listings with search */}
            <Route path="jobs/:id" element={<JobDetails />} /> {/* Individual job details */}
            <Route path="jobs/:id/edit" element={<EditJob />} /> {/* Job editing form */}
            <Route path="ai-insights" element={<AIInsightsDashboard />} /> {/* AI insights dashboard */}
            <Route path="employer" element={<EmployerDashboard />} />
            <Route path="admin" element={<AdminDashboard />} /> {/* Admin dashboard */}
            <Route path="applications" element={<MyApplications />} />
            <Route path="request-role" element={<RoleRequestPage />} /> {/* User role request page */}
            <Route path="admin/role-requests" element={<RoleRequestManagement />} /> {/* Admin role request management */}

            {/* MESSAGING SYSTEM ROUTES */}
            {/* Real-time communication features */}
            <Route path="inbox" element={<InboxPage />} /> {/* Message conversations list */}
            <Route
              path="messages/:userId" // Dynamic route for specific user conversations
              element={
                <ErrorBoundary> {/* Error boundary for messaging stability */}
                  <MessagePage /> {/* Real-time messaging with Socket.IO */}
                </ErrorBoundary>
              }
            />

            {/* USER PROFILE ROUTES */}
            {/* Profile management and viewing */}
            <Route path="profile" element={<Profile />} /> {/* Own profile (no ID param) */}
            <Route path="profile/:id" element={<Profile />} /> {/* Other user's profile */}
            
            {/* NETWORKING AND COMMUNICATION ROUTES */}
            <Route path="connections" element={<Connections />} /> {/* User connections and networking */}
            <Route path="video-room/:roomId" element={<VideoRoom />} /> {/* WebRTC video conferencing */}
            <Route path="notifications" element={<Notifications />} /> {/* User notifications */}
          </Route>
        </Routes>
      </Router>
    </DarkModeProvider>
  );
}

export default App;
