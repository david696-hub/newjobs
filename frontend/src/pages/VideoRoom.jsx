// VIDEO ROOM PAGE - WebRTC video conferencing interface
// This component provides video conferencing functionality with room sharing and user management
// Features: room joining/leaving, link sharing, display name management, WebRTC integration
import { useState, useEffect } from "react"; // React hooks for state management and side effects
import { useLocation } from "react-router-dom";
import { useParams, useNavigate } from "react-router-dom"; // React Router for URL parameters and navigation
import VideoRoomComponent from "../components/ModernVideoRoom"; // WebRTC video room component
import { Copy, Share2 } from "lucide-react"; // Icons for copy and share functionality
import { useDarkMode } from "../contexts/DarkModeContext"; // Dark mode context
import React from 'react';

// Small UI badge for connection status
function StatusBadge({ status }) {
  const map = {
    disconnected: { text: 'Disconnected', className: 'bg-red-500' },
    connecting: { text: 'Connecting', className: 'bg-yellow-500' },
    connected: { text: 'Connected', className: 'bg-green-500' },
    error: { text: 'Error', className: 'bg-gray-700' },
  };
  const s = map[status] || map.disconnected;
  return (
    <span className={`${s.className} text-white text-xs px-2 py-1 rounded`}>{s.text}</span>
  );
}

export default function VideoRoomPage() {
  // ROUTE PARAMETERS AND NAVIGATION
  const { roomId } = useParams(); // Extract room ID from URL parameters
  const navigate = useNavigate(); // React Router navigation function
  
  // COMPONENT STATE MANAGEMENT
  const [displayName, setDisplayName] = useState(""); // User's display name for video room
  const [joined, setJoined] = useState(false); // Whether user has joined the video room
  const [copySuccess, setCopySuccess] = useState(false); // Success state for copy link feedback
  const [connectionStatus, setConnectionStatus] = useState("disconnected");

  // DARK MODE CONTEXT
  const { isDarkMode } = useDarkMode(); // Dark mode state

  // AUTHENTICATION AND USER SETUP
  // This effect runs when component mounts to verify authentication and set user info
  useEffect(() => {
    // AUTHENTICATION CHECK
    // Verify user is logged in before allowing video room access
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/"); // Redirect to login if not authenticated
      return;
    }

    // USER DISPLAY NAME SETUP
    // Set default display name from stored username
    const username = localStorage.getItem("username");
    const userId = localStorage.getItem("userId");
    setDisplayName(username || userId || "User"); // Use username, userId, or fallback
  }, [navigate]);

  // JOIN ROOM HANDLER
  // Handles user joining the video room with validation
  const handleJoinRoom = () => {
    if (displayName.trim()) { // Validate display name is not empty
      setJoined(true); // Set joined state to render video room component
    }
  };

  // Auto-join when `?autojoin=1` is present in URL (used for call flow)
  const location = useLocation();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const auto = params.get("autojoin");
    if (auto === "1" && displayName.trim()) {
      setJoined(true);
    }
  }, [location.search, displayName]);

  // LEAVE ROOM HANDLER
  // Handles user leaving the video room and navigation
  const handleLeaveRoom = () => {
    setJoined(false); // Reset joined state
    navigate("/dashboard"); // Navigate back to dashboard
  };

  // COPY ROOM LINK HANDLER
  // Copies room link to clipboard with fallback for older browsers
  const copyRoomLink = async () => {
    const roomLink = `${window.location.origin}/video-room/${roomId || "general"}`;
    
    try {
      // MODERN CLIPBOARD API
      // Use modern clipboard API for better user experience
      await navigator.clipboard.writeText(roomLink);
      setCopySuccess(true); // Show success feedback
      setTimeout(() => setCopySuccess(false), 2000); // Hide feedback after 2 seconds
    } catch (err) {
      console.error("Failed to copy link:", err);
      
      // FALLBACK FOR OLDER BROWSERS
      // Use legacy method for browsers without clipboard API support
      const textArea = document.createElement("textarea");
      textArea.value = roomLink;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopySuccess(true); // Show success feedback
      setTimeout(() => setCopySuccess(false), 2000); // Hide feedback after 2 seconds
    }
  };

  // SHARE ROOM HANDLER
  // Uses native share API with fallback to copy functionality
  const shareRoom = async () => {
    const roomLink = `${window.location.origin}/video-room/${roomId || "general"}`;
    
    // NATIVE SHARE API CHECK
    // Use native share API if available (mobile devices)
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join Video Room: ${roomId || "general"}`, // Share title
          text: "Join me in this video conference room", // Share description
          url: roomLink, // Room URL
        });
      } catch (err) {
        console.error("Error sharing:", err);
        copyRoomLink(); // Fallback to copy if share fails
      }
    } else {
      copyRoomLink(); // Fallback to copy if share API not available
    }
  };

  // PRE-JOIN ROOM INTERFACE
  // Render join room form if user hasn't joined yet
  if (!joined) {
    return (
      // JOIN ROOM CONTAINER
      // Centered form for room joining with user input
      <div className={`min-h-screen flex items-center justify-center ${isDarkMode ? 'bg-gray-900' : 'bg-gray-100'}`}>
        <div className={`p-8 rounded-lg shadow-md max-w-md w-full ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
          {/* FORM TITLE */}
          <h2 className={`text-2xl font-bold mb-6 text-center ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Join Video Room</h2>
          
          <div className="space-y-4">
            {/* ROOM ID DISPLAY */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                Room ID: {roomId || "general"}
              </label>
            </div>
            
            {/* DISPLAY NAME INPUT */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode 
                    ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' 
                    : 'bg-white border-gray-300 text-gray-900'
                }`}
                placeholder="Enter your name"
              />
            </div>
            
            {/* JOIN ROOM BUTTON */}
            <button
              onClick={handleJoinRoom}
              disabled={!displayName.trim()} // Disable if no display name
              className={`w-full py-2 px-4 rounded-md transition-colors ${
                !displayName.trim()
                  ? isDarkMode
                    ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                    : 'bg-gray-400 text-gray-600 cursor-not-allowed'
                  : isDarkMode
                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              Join Room
            </button>
            
            {/* SHARE AND COPY BUTTONS */}
            <div className="flex space-x-2">
              <button
                onClick={shareRoom}
                className={`flex-1 py-2 px-4 rounded-md transition-colors flex items-center justify-center space-x-2 ${
                  isDarkMode 
                    ? 'bg-green-600 hover:bg-green-700 text-white' 
                    : 'bg-green-600 hover:bg-green-700 text-white'
                }`}
              >
                <Share2 className="w-4 h-4" />
                <span>Share Room</span>
              </button>
              <button
                onClick={copyRoomLink}
                className={`flex-1 py-2 px-4 rounded-md transition-colors flex items-center justify-center space-x-2 ${
                  isDarkMode 
                    ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                <Copy className="w-4 h-4" />
                <span>{copySuccess ? "Copied!" : "Copy Link"}</span>
              </button>
            </div>

            <div className={`rounded-md border px-3 py-2 text-sm ${isDarkMode ? 'border-gray-700 bg-gray-900 text-gray-300' : 'border-gray-200 bg-gray-50 text-gray-600'}`}>
              `http://localhost` works for local camera access. Use HTTPS or ngrok for non-localhost devices.
            </div>
            
            {/* CANCEL BUTTON */}
            <button
              onClick={() => navigate("/dashboard")}
              className={`w-full py-2 px-4 rounded-md transition-colors ${
                isDarkMode 
                  ? 'bg-gray-600 hover:bg-gray-700 text-gray-200' 
                  : 'bg-gray-300 hover:bg-gray-400 text-gray-700'
              }`}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  // VIDEO ROOM INTERFACE
  // Render video room component if user has joined
  return (
    // VIDEO ROOM CONTAINER
    // Full-screen video room interface with controls
    <div className={`min-h-screen p-4 ${isDarkMode ? 'bg-gray-900' : 'bg-gray-100'}`}>
      <div className="max-w-6xl mx-auto">
        <div className={`rounded-lg shadow-md p-6 ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
          {/* VIDEO ROOM HEADER */}
          <div className="flex justify-between items-center mb-6">
            <h1 className={`text-2xl font-bold ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Video Room: {roomId || "general"}</h1>
            <div className="ml-4">
              <StatusBadge status={connectionStatus} />
            </div>
            
            {/* VIDEO ROOM CONTROLS */}
            <div className="flex items-center space-x-3">
              <button
                onClick={shareRoom}
                className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
                  isDarkMode 
                    ? 'bg-green-600 hover:bg-green-700 text-white' 
                    : 'bg-green-600 hover:bg-green-700 text-white'
                }`}
              >
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </button>
              <button
                onClick={copyRoomLink}
                className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
                  isDarkMode 
                    ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                <Copy className="w-4 h-4" />
                <span>{copySuccess ? "Copied!" : "Copy Link"}</span>
              </button>
              <button
                onClick={handleLeaveRoom}
                className={`px-4 py-2 rounded transition-colors ${
                  isDarkMode 
                    ? 'bg-red-600 hover:bg-red-700 text-white' 
                    : 'bg-red-500 hover:bg-red-600 text-white'
                }`}
              >
                Leave Room
              </button>
            </div>
          </div>
          
          {/* VIDEO ROOM COMPONENT */}
          <VideoRoomComponent 
            roomId={roomId || "general"} 
            displayName={displayName}
            onStatusChange={(s) => setConnectionStatus(s)}
          />
        </div>
      </div>
    </div>
  );
}
