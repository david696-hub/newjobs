import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";
import VerifiedBadge from "../components/VerifiedBadge";

export default function InboxPage() {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();

  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }
    fetchConversations();
  }, [token, navigate]);

  const fetchConversations = async () => {
    try {
      setLoading(true);
      const res = await api.get("/messages/conversations/list");
      setConversations(res.data);
    } catch (err) {
      console.error("Error fetching conversations:", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredConversations = conversations.filter(conv =>
    conv.partner.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    conv.lastMessage.text.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatTime = (date) => {
    const now = new Date();
    const messageDate = new Date(date);
    const diffInHours = (now - messageDate) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return messageDate.toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } else if (diffInHours < 168) { // 7 days
      return messageDate.toLocaleDateString([], { weekday: 'short' });
    } else {
      return messageDate.toLocaleDateString([], { 
        month: 'short', 
        day: 'numeric' 
      });
    }
  };

  const truncateMessage = (text, maxLength = 50) => {
    return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className={`animate-spin rounded-full h-12 w-12 border-b-2 ${isDarkMode ? 'border-blue-400' : 'border-blue-600'}`}></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className={`text-3xl font-bold mb-2 ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Messages</h1>
        <p className={`${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>Stay connected with your professional network</p>
      </div>

      {/* Search Bar */}
      <div className="mb-6">
        <div className="relative">
          <svg className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <label htmlFor="inbox-search" className="sr-only">Search conversations</label>
          <input
            id="inbox-search"
            name="q"
            type="text"
            placeholder="Search conversations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoComplete="off"
            className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
              isDarkMode 
                ? 'bg-gray-800 border-gray-600 text-gray-200 placeholder-gray-400' 
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          />
        </div>
      </div>

      {/* Conversations List */}
      <div className={`rounded-xl shadow-professional overflow-hidden ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
        {filteredConversations.length === 0 ? (
          <div className={`flex flex-col items-center justify-center py-16 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            <svg className={`w-16 h-16 mb-4 ${isDarkMode ? 'text-gray-600' : 'text-gray-300'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p className="text-lg font-medium mb-2">No conversations yet</p>
            <p className="text-sm mb-4">Start networking and connect with professionals</p>
            <Link
              to="/connections"
              className={`px-6 py-2 rounded-lg transition-colors ${
                isDarkMode 
                  ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              Browse Connections
            </Link>
          </div>
        ) : (
          <div className={`divide-y ${isDarkMode ? 'divide-gray-700' : 'divide-gray-200'}`}>
            {filteredConversations.map((conversation) => (
              <Link
                key={conversation.partner._id}
                to={`/messages/${conversation.partner._id}`}
                className={`block transition-colors ${isDarkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
              >
                <div className="p-6 flex items-center space-x-4">
                  {/* Profile Picture */}
                  <div className="relative flex-shrink-0">
                    <img
                      src={conversation.partner.profilePicture || "/default-profile.png"}
                      alt={conversation.partner.username}
                      className="w-14 h-14 rounded-full object-cover"
                    />
                    {conversation.unreadCount > 0 && (
                      <div className="absolute -top-1 -right-1 w-6 h-6 bg-blue-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
                        {conversation.unreadCount > 9 ? '9+' : conversation.unreadCount}
                      </div>
                    )}
                  </div>

                  {/* Conversation Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className={`text-lg font-semibold truncate ${isDarkMode ? 'text-gray-200' : 'text-gray-900'} flex flex-wrap items-center gap-2`}>
                        {conversation.partner.username}
                        <VerifiedBadge role={conversation.partner.role} isDarkMode={isDarkMode} />
                      </h3>
                      <span className={`text-sm flex-shrink-0 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        {formatTime(conversation.lastMessage.createdAt)}
                      </span>
                    </div>
                    
                    {conversation.partner.headline && (
                      <p className={`text-sm mb-2 truncate ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        {conversation.partner.headline}
                      </p>
                    )}
                    
                    <div className="flex items-center space-x-2">
                      <p className={`text-sm truncate ${
                        conversation.unreadCount > 0 
                          ? isDarkMode 
                            ? 'font-semibold text-gray-200' 
                            : 'font-semibold text-gray-900'
                          : isDarkMode 
                            ? 'text-gray-400' 
                            : 'text-gray-600'
                      }`}>
                        {conversation.lastMessage.sender === localStorage.getItem("userId") ? "You: " : ""}
                        {truncateMessage(conversation.lastMessage.text)}
                      </p>
                    </div>
                  </div>

                  {/* Arrow Icon */}
                  <div className="flex-shrink-0">
                    <svg className={`w-5 h-5 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="mt-8 flex justify-center">
        <Link
          to="/connections"
          className={`inline-flex items-center space-x-2 px-6 py-3 rounded-xl transition-colors shadow-sm ${
            isDarkMode 
              ? 'bg-gray-800 border border-gray-600 text-gray-200 hover:bg-gray-700' 
              : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span>Start New Conversation</span>
        </Link>
      </div>
    </div>
  );
}
