import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Clock, Users, Video, Copy, Share2 } from "lucide-react";
import { useDarkMode } from "../contexts/DarkModeContext";
import api from "../api";

export default function MeetingLinkCard({ meetingUrl, className = "" }) {
  const [meetingData, setMeetingData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const { isDarkMode } = useDarkMode();
  const navigate = useNavigate();

  // Extract meeting ID from URL
  const extractMeetingId = (url) => {
    const match = url.match(/\/video-room\/([^/?]+)/);
    return match ? match[1] : null;
  };

  // Load meeting details
  useEffect(() => {
    const loadMeetingDetails = async () => {
      const meetingId = extractMeetingId(meetingUrl);
      if (!meetingId) {
        setError("Invalid meeting URL");
        setLoading(false);
        return;
      }

      try {
        const response = await api.get(`/meetings/${meetingId}`);
        if (response.data.success) {
          setMeetingData(response.data.meeting);
        } else {
          setError("Meeting not found");
        }
      } catch (err) {
        console.error("Error loading meeting details:", err);
        setError("Failed to load meeting details");
      } finally {
        setLoading(false);
      }
    };

    if (meetingUrl) {
      loadMeetingDetails();
    }
  }, [meetingUrl]);

  // Format date and time
  const formatDateTime = (dateTime) => {
    const date = new Date(dateTime);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    const isTomorrow = date.toDateString() === new Date(now.getTime() + 24 * 60 * 60 * 1000).toDateString();
    
    let dateStr;
    if (isToday) {
      dateStr = "Today";
    } else if (isTomorrow) {
      dateStr = "Tomorrow";
    } else {
      dateStr = date.toLocaleDateString('en-US', { 
        weekday: 'short', 
        month: 'short', 
        day: 'numeric' 
      });
    }
    
    const timeStr = date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
    
    return `${dateStr} at ${timeStr}`;
  };

  // Check if meeting is happening now
  const isMeetingLive = (dateTime, duration) => {
    const now = new Date();
    const meetingStart = new Date(dateTime);
    const meetingEnd = new Date(meetingStart.getTime() + (duration * 60 * 1000));
    return now >= meetingStart && now <= meetingEnd;
  };

  // Check if meeting has passed
  const isMeetingPast = (dateTime, duration) => {
    const now = new Date();
    const meetingEnd = new Date(new Date(dateTime).getTime() + (duration * 60 * 1000));
    return now > meetingEnd;
  };

  // Copy meeting link
  const copyMeetingLink = async () => {
    try {
      await navigator.clipboard.writeText(meetingUrl);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error("Failed to copy link:", err);
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = meetingUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  // Share meeting link
  const shareMeetingLink = async () => {
    if (navigator.share && meetingData) {
      try {
        await navigator.share({
          title: `Join Meeting: ${meetingData.title}`,
          text: `You're invited to join a video meeting: ${meetingData.title}`,
          url: meetingUrl
        });
      } catch (err) {
        console.error("Error sharing:", err);
        copyMeetingLink();
      }
    } else {
      copyMeetingLink();
    }
  };

  // Join meeting
  const joinMeeting = () => {
    const meetingId = extractMeetingId(meetingUrl);
    if (meetingId) {
      navigate(`/video-room/${meetingId}`);
    }
  };

  if (loading) {
    return (
      <div className={`p-4 rounded-lg border animate-pulse ${className} ${
        isDarkMode 
          ? 'bg-gray-800 border-gray-700' 
          : 'bg-gray-50 border-gray-200'
      }`}>
        <div className={`h-4 rounded mb-2 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-300'}`}></div>
        <div className={`h-3 rounded mb-2 w-3/4 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-300'}`}></div>
        <div className={`h-3 rounded w-1/2 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-300'}`}></div>
      </div>
    );
  }

  if (error || !meetingData) {
    return (
      <div className={`p-4 rounded-lg border ${className} ${
        isDarkMode 
          ? 'bg-gray-800 border-gray-700 text-gray-300' 
          : 'bg-gray-50 border-gray-200 text-gray-700'
      }`}>
        <div className="flex items-center space-x-2">
          <Video className="w-5 h-5 text-blue-500" />
          <span className="font-medium">Video Meeting Link</span>
        </div>
        <p className={`text-sm mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
          {error || "Meeting details unavailable"}
        </p>
        <div className="flex space-x-2 mt-3">
          <button
            onClick={joinMeeting}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            Join Meeting
          </button>
          <button
            onClick={copyMeetingLink}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isDarkMode 
                ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' 
                : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
            }`}
          >
            {copySuccess ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>
    );
  }

  const isLive = isMeetingLive(meetingData.meetingDateTime, meetingData.duration);
  const isPast = isMeetingPast(meetingData.meetingDateTime, meetingData.duration);

  return (
    <div className={`p-6 rounded-lg border shadow-sm ${className} ${
      isDarkMode 
        ? 'bg-gray-800 border-gray-700' 
        : 'bg-white border-gray-200'
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className={`p-2 rounded-lg ${
            isLive 
              ? 'bg-green-100 text-green-600' 
              : isPast 
                ? isDarkMode ? 'bg-gray-700 text-gray-400' : 'bg-gray-100 text-gray-500'
                : 'bg-blue-100 text-blue-600'
          }`}>
            <Video className="w-5 h-5" />
          </div>
          <div>
            <h3 className={`font-semibold text-lg ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>
              {meetingData.title}
            </h3>
            <p className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
              Hosted by {meetingData.scheduledByName}
            </p>
          </div>
        </div>
        
        {/* Status Badge */}
        {isLive && (
          <span className="px-3 py-1 bg-green-100 text-green-800 text-sm font-medium rounded-full animate-pulse">
            🔴 Live
          </span>
        )}
        {isPast && (
          <span className={`px-3 py-1 text-sm font-medium rounded-full ${
            isDarkMode ? 'bg-gray-700 text-gray-400' : 'bg-gray-100 text-gray-600'
          }`}>
            Ended
          </span>
        )}
        {!isLive && !isPast && (
          <span className="px-3 py-1 bg-blue-100 text-blue-800 text-sm font-medium rounded-full">
            Scheduled
          </span>
        )}
      </div>

      {/* Description */}
      {meetingData.description && (
        <p className={`mb-4 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
          {meetingData.description}
        </p>
      )}

      {/* Meeting Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div className="flex items-center space-x-2">
          <Calendar className={`w-4 h-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
          <span className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
            {formatDateTime(meetingData.meetingDateTime)}
          </span>
        </div>
        
        <div className="flex items-center space-x-2">
          <Clock className={`w-4 h-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
          <span className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
            {meetingData.duration} minutes
          </span>
        </div>
        
        {meetingData.participants && meetingData.participants.length > 0 && (
          <div className="flex items-center space-x-2 md:col-span-2">
            <Users className={`w-4 h-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
            <span className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
              {meetingData.participants.length} participant{meetingData.participants.length !== 1 ? 's' : ''} invited
            </span>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={joinMeeting}
          disabled={isPast}
          className={`px-6 py-2 rounded-lg font-medium transition-colors ${
            isPast
              ? isDarkMode
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                : 'bg-gray-200 text-gray-500 cursor-not-allowed'
              : isLive
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
          }`}
        >
          {isPast ? 'Meeting Ended' : isLive ? '🔴 Join Live Meeting' : 'Join Meeting'}
        </button>
        
        <button
          onClick={copyMeetingLink}
          className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center space-x-2 ${
            isDarkMode 
              ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' 
              : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
          }`}
        >
          <Copy className="w-4 h-4" />
          <span>{copySuccess ? "Copied!" : "Copy Link"}</span>
        </button>
        
        <button
          onClick={shareMeetingLink}
          className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center space-x-2 ${
            isDarkMode 
              ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' 
              : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
          }`}
        >
          <Share2 className="w-4 h-4" />
          <span>Share</span>
        </button>
      </div>
    </div>
  );
}
