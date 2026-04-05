// CONNECTIONS PAGE - User discovery and networking interface
// This component displays all platform users with search functionality and quick actions
// Features: user search, profile viewing, video calls, messaging, responsive grid layout
import { useState, useEffect, useRef } from "react"; // React hooks for state management and side effects
import getSocket from "../socketClient";
import { useNavigate, Link } from "react-router-dom"; // React Router for navigation and linking
import api from "../api"; // Centralized API client for HTTP requests
import { MapPin, Briefcase, Users, MessageCircle, Video } from "lucide-react"; // Icons for UI elements
import { useDarkMode } from "../contexts/DarkModeContext"; // Dark mode context
import VerifiedBadge from "../components/VerifiedBadge";

export default function Connections() {
  // COMPONENT STATE MANAGEMENT
  const [users, setUsers] = useState([]); // All users fetched from backend
  const [loading, setLoading] = useState(true); // Loading state for data fetching
  const [searchQuery, setSearchQuery] = useState(""); // Search input for filtering users
  const [callError, setCallError] = useState(""); // Error state for failed call invites
  const [callingUserId, setCallingUserId] = useState(""); // Pending outgoing call state
  const [callingRoomId, setCallingRoomId] = useState("");
  const [callNotice, setCallNotice] = useState("");
  const navigate = useNavigate(); // React Router navigation function
  const callTimeoutRef = useRef(null);

  // AUTHENTICATION TOKEN
  // Get JWT token from localStorage for API authentication
  const token = localStorage.getItem("token");

  // DARK MODE CONTEXT
  const { isDarkMode } = useDarkMode(); // Dark mode state

  // COMPONENT INITIALIZATION
  // This effect runs when component mounts to verify authentication and fetch users
  useEffect(() => {
    // AUTHENTICATION CHECK
    // Redirect to login if user is not authenticated
    if (!token) {
      navigate("/");
      return;
    }
    fetchUsers(); // Fetch all users if authenticated
  }, [token, navigate]);

  useEffect(() => {
    const socket = getSocket();

    const resetPendingCall = () => {
      setCallingUserId("");
      setCallingRoomId("");
      if (callTimeoutRef.current) {
        window.clearTimeout(callTimeoutRef.current);
        callTimeoutRef.current = null;
      }
    };

    const handleCallAccepted = ({ roomId, displayName, from }) => {
      if (!roomId || roomId !== callingRoomId) return;
      resetPendingCall();
      setCallError("");
      setCallNotice(`${displayName || from || "The other user"} accepted your call.`);
      navigate(`/video-room/${roomId}?autojoin=1`);
    };

    const handleCallDeclined = ({ roomId, displayName, from, reason }) => {
      if (!roomId || roomId !== callingRoomId) return;
      resetPendingCall();
      const otherUser = displayName || from || "The other user";
      setCallNotice("");
      setCallError(
        reason === "missed"
          ? `${otherUser} did not answer the video call.`
          : `${otherUser} declined the video call.`,
      );
    };

    socket.on("call-accepted", handleCallAccepted);
    socket.on("call-declined", handleCallDeclined);

    return () => {
      socket.off("call-accepted", handleCallAccepted);
      socket.off("call-declined", handleCallDeclined);
    };
  }, [callingRoomId, navigate]);

  useEffect(() => {
    return () => {
      if (callTimeoutRef.current) {
        window.clearTimeout(callTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!callNotice) return;
    const timer = window.setTimeout(() => setCallNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [callNotice]);

  // FETCH USERS FUNCTION
  // Retrieves all platform users from backend API
  const fetchUsers = async () => {
    try {
      // API REQUEST
      // Get all users with JWT authentication
      const response = await api.get("/users", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(response.data); // Store users in state
    } catch (error) {
      console.error("Error fetching users:", error);
      // Error handling - could show user notification here
    } finally {
      setLoading(false); // Always set loading to false when done
    }
  };

  // USER FILTERING LOGIC
  // Filter users based on search query across multiple fields
  const filteredUsers = users.filter(user =>
    user.username?.toLowerCase().includes(searchQuery.toLowerCase()) || // Search by username
    user.headline?.toLowerCase().includes(searchQuery.toLowerCase()) || // Search by professional headline
    user.location?.toLowerCase().includes(searchQuery.toLowerCase()) // Search by location
  );

  // VIDEO CALL HANDLER
  // Creates unique room ID and navigates to video room for direct calls
  const handleStartVideoCall = (userId, username) => {
    // UNIQUE ROOM ID GENERATION
    // Create timestamp-based room ID for video calls
    const localUserId = localStorage.getItem("userId") || "me";
    const roomId = `call-${[localUserId, userId].sort().join("-")}-${Date.now()}`;
    setCallError("");
    setCallNotice(`Calling ${username || "user"}...`);
    setCallingUserId(userId);
    setCallingRoomId(roomId);
    if (callTimeoutRef.current) {
      window.clearTimeout(callTimeoutRef.current);
      callTimeoutRef.current = null;
    }

    // Emit call request to signaling server so callee receives incoming call notification
    try {
      const s = getSocket();
      const callerName = localStorage.getItem("username") || localStorage.getItem("userId") || "Caller";
      s.connect();

      s.timeout(5000).emit(
        "call-user",
        { targetUserId: userId, roomId, callerName, displayName: callerName },
        (error, response) => {
          if (error) {
            setCallingUserId("");
            setCallingRoomId("");
            setCallNotice("");
            console.warn("Call invite timed out or failed", error);
            setCallError(`Unable to reach ${username || "this user"} right now.`);
            return;
          }

          if (response?.ok === false) {
            setCallingUserId("");
            setCallingRoomId("");
            setCallNotice("");
            setCallError(response.error || `Unable to call ${username || "this user"} right now.`);
            return;
          }

          if (callTimeoutRef.current) {
            window.clearTimeout(callTimeoutRef.current);
          }

          callTimeoutRef.current = window.setTimeout(() => {
            setCallingUserId("");
            setCallingRoomId("");
            setCallNotice("");
            setCallError(`${username || "The user"} did not answer the video call.`);
          }, 32000);
        },
      );
    } catch (e) {
      console.warn("Failed to emit call request", e);
      setCallingUserId("");
      setCallingRoomId("");
      setCallNotice("");
      setCallError(`Unable to call ${username || "this user"} right now.`);
    }
  };

  // LOADING STATE INTERFACE
  // Show loading spinner while fetching users
  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDarkMode ? 'bg-gray-900' : 'bg-gray-100'}`}>
        <div className="text-center">
          {/* LOADING SPINNER */}
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className={`mt-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>Loading connections...</p>
        </div>
      </div>
    );
  }

  // MAIN CONNECTIONS INTERFACE
  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-gray-900' : 'bg-gray-100'}`}>
      <div className="max-w-6xl mx-auto p-6">
        {/* PAGE HEADER SECTION */}
        <div className={`rounded-lg shadow-md p-6 mb-6 ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
          <h1 className={`text-3xl font-bold mb-4 ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Connections</h1>
          <p className={`mb-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
            Discover and connect with professionals on the platform
          </p>

          {callNotice ? (
            <div className={`mb-4 rounded-md border px-4 py-3 text-sm ${
              isDarkMode
                ? 'border-blue-500/30 bg-blue-500/10 text-blue-100'
                : 'border-blue-200 bg-blue-50 text-blue-700'
            }`}>
              {callNotice}
            </div>
          ) : null}

          {callError ? (
            <div className={`mb-4 rounded-md border px-4 py-3 text-sm ${
              isDarkMode
                ? 'border-red-500/30 bg-red-500/10 text-red-200'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}>
              {callError}
            </div>
          ) : null}
          
          {/* SEARCH BAR */}
          {/* Real-time search input for filtering users */}
          <div className="relative">
            <label htmlFor="connections-search" className="sr-only">Search connections</label>
            <input
              id="connections-search"
              name="q"
              type="text"
              placeholder="Search by name, headline, or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)} // Update search query on input
              autoComplete="off"
              className={`w-full px-4 py-3 pl-10 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode 
                  ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' 
                  : 'bg-white border-gray-300 text-gray-900'
              }`}
            />
            <Users className={`absolute left-3 top-3.5 h-5 w-5 ${isDarkMode ? 'text-gray-400' : 'text-gray-400'}`} />
          </div>
        </div>

        {/* STATISTICS SECTION */}
        {/* Display user counts and platform statistics */}
        <div className={`rounded-lg shadow-md p-6 mb-6 ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
          <div className="flex items-center justify-between">
            <div className="text-center">
              {/* FILTERED USERS COUNT */}
              <div className="text-2xl font-bold text-blue-600">{filteredUsers.length}</div>
              <div className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>Available Users</div>
            </div>
            <div className="text-center">
              {/* TOTAL USERS COUNT */}
              <div className="text-2xl font-bold text-green-600">{users.length}</div>
              <div className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>Total Members</div>
            </div>
          </div>
        </div>

        {/* USERS GRID SECTION */}
        {/* Display users in responsive grid or empty state */}
        {filteredUsers.length === 0 ? (
          // EMPTY STATE
          // Show when no users match search criteria
          <div className={`rounded-lg shadow-md p-12 text-center ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
            <Users className={`mx-auto h-12 w-12 mb-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-400'}`} />
            <h3 className={`text-lg font-medium mb-2 ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>No users found</h3>
            <p className={`${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
              {searchQuery ? "Try adjusting your search terms" : "No users available at the moment"}
            </p>
          </div>
        ) : (
          // USERS GRID
          // Responsive grid layout for user cards
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredUsers.map((user) => (
              <div
                key={user._id}
                className={`rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}
              >
                {/* USER PROFILE HEADER */}
                {/* Gradient background with profile picture */}
                <div className={`relative h-32 rounded-t-lg ${isDarkMode ? 'bg-gradient-to-r from-blue-600 to-purple-700' : 'bg-gradient-to-r from-blue-500 to-purple-600'}`}>
                  <img
                    src={user.profilePicture || "/default-profile.png"}
                    alt={user.username}
                    className="absolute -bottom-8 left-4 w-16 h-16 rounded-full border-4 border-white object-cover"
                  />
                </div>

                {/* USER PROFILE CONTENT */}
                <div className="pt-12 p-6">
                  {/* USER BASIC INFO */}
                  <div className="mb-4">
                    {/* USERNAME */}
                    <h3 className={`text-lg font-semibold mb-1 ${isDarkMode ? 'text-gray-200' : 'text-gray-900'} flex flex-wrap items-center gap-2`}>
                      {user.username}
                      <VerifiedBadge role={user.role} isDarkMode={isDarkMode} />
                    </h3>
                    
                    {/* PROFESSIONAL HEADLINE */}
                    {user.headline && (
                      <p className={`text-sm mb-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>{user.headline}</p>
                    )}
                    
                    {/* LOCATION INFO */}
                    {user.location && (
                      <div className={`flex items-center text-sm mb-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        <MapPin className="w-4 h-4 mr-1" />
                        {user.location}
                      </div>
                    )}
                    
                    {/* CURRENT JOB INFO */}
                    {/* Display most recent experience if available */}
                    {user.experience && user.experience.length > 0 && (
                      <div className={`flex items-center text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        <Briefcase className="w-4 h-4 mr-1" />
                        {user.experience[0].title} at {user.experience[0].company}
                      </div>
                    )}
                  </div>

                  {/* BIO PREVIEW */}
                  {/* Truncated bio with ellipsis for long text */}
                  {user.bio && (
                    <p className={`text-sm mb-4 line-clamp-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      {user.bio.length > 100 ? `${user.bio.substring(0, 100)}...` : user.bio}
                    </p>
                  )}

                  {/* ACTION BUTTONS */}
                  {/* Quick actions for user interaction */}
                  <div className="flex space-x-2">
                    {/* VIEW PROFILE BUTTON */}
                    <Link
                      to={`/profile/${user._id}`}
                      className={`flex-1 text-center py-2 px-3 rounded-md transition-colors text-sm font-medium ${
                        isDarkMode 
                          ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      View Profile
                    </Link>
                    
                    {/* VIDEO CALL BUTTON */}
                    <button
                      onClick={() => handleStartVideoCall(user._id, user.username)}
                      disabled={callingUserId === user._id}
                      className={`p-2 rounded-md transition-colors ${
                        callingUserId === user._id
                          ? 'bg-green-400 text-white cursor-wait'
                          : isDarkMode 
                            ? 'bg-green-600 hover:bg-green-700 text-white' 
                            : 'bg-green-600 hover:bg-green-700 text-white'
                      }`}
                      title={callingUserId === user._id ? "Ringing this user" : "Start Video Call"}
                    >
                      <Video className="w-4 h-4" />
                    </button>
                    
                    {/* MESSAGE BUTTON */}
                    <button
                      onClick={() => navigate(`/messages/${user._id}`)}
                      className={`p-2 rounded-md transition-colors ${
                        isDarkMode 
                          ? 'bg-gray-600 hover:bg-gray-700 text-white' 
                          : 'bg-gray-600 hover:bg-gray-700 text-white'
                      }`}
                      title="Send Message"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
