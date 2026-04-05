// MESSAGE PAGE COMPONENT - Real-time messaging interface
import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../api";
import io from "socket.io-client";
import { useDarkMode } from "../contexts/DarkModeContext";
import { processMessageContent } from "../utils/meetingLinkUtils";
import VerifiedBadge from "../components/VerifiedBadge";
import { getBackendOrigin } from "../config/realtime";

export default function MessagePage() {
  const { userId } = useParams();
  const navigate = useNavigate();

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [chatPartner, setChatPartner] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const token = localStorage.getItem("token");
  const currentUserId = localStorage.getItem("userId");
  const currentUserProfile = localStorage.getItem("profilePicture") || "/default-profile.png";

  // Helper to consistently extract sender id (handles populated sender objects from the API)
  const getSenderId = (msg) => {
    if (!msg) return null;
    const s = msg.sender;
    if (!s) return null;
    if (typeof s === 'string') return s;
    if (typeof s === 'object') return s._id || s.id || String(s);
    return String(s);
  };

  const { isDarkMode } = useDarkMode();

  // SOCKET.IO SETUP
  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }

    socketRef.current = io(getBackendOrigin(), {
      auth: { token },
    });

    socketRef.current.on("connect", () => {
      console.log("🔌 Socket connected");
      socketRef.current.emit("join", currentUserId);
    });

    socketRef.current.on("newMessage", (message) => {
      // Normalize the message structure to match API response format
      const normalizedMessage = {
        ...message,
        sender: (message.sender && typeof message.sender === 'object') ? (message.sender._id || message.sender.id) : message.sender,
        receiver: (message.receiver && typeof message.receiver === 'object') ? (message.receiver._id || message.receiver.id) : message.receiver,
      };

      const senderId = getSenderId(normalizedMessage);
      const receiverId = normalizedMessage.receiver && (typeof normalizedMessage.receiver === 'object' ? (normalizedMessage.receiver._id || normalizedMessage.receiver.id) : String(normalizedMessage.receiver));

      // Only add messages from others (not from current user, as those are already added via API response)
      if (senderId !== currentUserId && ((senderId === userId && receiverId === currentUserId) || (senderId === currentUserId && receiverId === userId))) {
        setMessages(prev => prev.some(msg => String(msg._id) === String(normalizedMessage._id)) ? prev : [...prev, normalizedMessage]);
      }
    });

    socketRef.current.on("userTyping", ({ userId: typingUserId, isTyping }) => {
      if (typingUserId === userId) setIsTyping(isTyping);
    });

    socketRef.current.on("onlineUsers", (users) => setOnlineUsers(users));

    return () => socketRef.current?.disconnect();
  }, [token, userId, currentUserId, navigate]);

  // SCROLL TO BOTTOM
  useEffect(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), [messages]);

  // FETCH DATA
  useEffect(() => {
    if (userId && token) {
      fetchMessages();
      fetchChatPartner();
    }
  }, [userId, token]);

  useEffect(() => { if (token) fetchConversations(); }, [token]);

  const fetchMessages = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/messages/${userId}`);
      // Normalize sender/receiver ids for consistent comparisons in the UI
      const msgs = Array.isArray(res.data) ? res.data : [];
      const normalized = msgs.map(m => ({
        ...m,
        sender: (m.sender && typeof m.sender === 'object') ? (m.sender._id || m.sender.id) : m.sender,
        receiver: (m.receiver && typeof m.receiver === 'object') ? (m.receiver._id || m.receiver.id) : m.receiver,
      }));
      setMessages(normalized);
    } catch (err) {
      console.error("Error fetching messages:", err);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchChatPartner = async () => {
    try {
      const res = await api.get(`/users/${userId}`);
      setChatPartner(res.data);
    } catch (err) {
      console.error("Error fetching chat partner:", err);
    }
  };

  const fetchConversations = async () => {
    try {
      const res = await api.get("/messages/conversations/list");
      setConversations(res.data);
    } catch (err) {
      console.error("Error fetching conversations:", err);
    }
  };

  // SEND MESSAGE
  const sendMessage = async () => {
    if (!newMessage.trim()) return;

    const tempId = `tmp-${Date.now()}`;
    const tempMessage = {
      _id: tempId,
      _temp: true,
      text: newMessage,
      sender: currentUserId,
      receiver: userId,
      createdAt: new Date().toISOString(),
      status: 'sending'
    };

    setMessages(prev => [...prev, tempMessage]);
    const messageText = newMessage;
    setNewMessage("");

    try {
      const res = await api.post("/messages", { receiver: userId, text: messageText });
      setMessages(prev => prev.map(msg => (String(msg._id) === tempId ? res.data : msg)));
      socketRef.current?.emit("sendMessage", res.data);
    } catch (err) {
      console.error("Error sending message:", err);
      setMessages(prev => prev.map(msg => (String(msg._id) === tempId ? { ...msg, status: 'failed' } : msg)));
    }
  };

  // HANDLE TYPING
  const handleTyping = (e) => {
    setNewMessage(e.target.value);
    socketRef.current?.emit("typing", { receiverId: userId, isTyping: true });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socketRef.current?.emit("typing", { receiverId: userId, isTyping: false });
    }, 1000);
  };

  const formatTime = date => new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const formatSidebarTime = date => {
    const now = new Date(), messageDate = new Date(date);
    const diffInHours = (now - messageDate) / (1000 * 60 * 60);
    if (diffInHours < 24) return messageDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (diffInHours < 168) return messageDate.toLocaleDateString([], { weekday: 'short' });
    return messageDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const truncateMessage = (text, maxLength = 30) => text.length > maxLength ? text.substring(0, maxLength) + "..." : text;

  const isOnline = onlineUsers.includes(userId);

  if (loading) {
    return (
      <div className={`flex items-center justify-center h-screen ${isDarkMode ? 'bg-gray-900' : 'bg-gray-100'}`}>
        <div className={`animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600`}></div>
      </div>
    );
  }

  return (
    <div className={`flex h-screen ${isDarkMode ? 'bg-gray-900' : 'bg-gray-50'}`}>
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-80' : 'w-0'} transition-all duration-300 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} border-r flex flex-col overflow-hidden`}>
        {/* Sidebar Header & Search */}
        <div className={`p-4 border-b ${isDarkMode ? 'border-gray-700' : 'border-gray-200'}`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-lg font-semibold ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Messages</h2>
            <button onClick={() => navigate("/inbox")} className={`text-sm font-medium ${isDarkMode ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'}`}>View All</button>
          </div>
          <div className="relative">
            <input
              type="text"
              placeholder="Search conversations..."
              className={`w-full pl-8 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900'}`}
            />
            <svg className={`absolute left-2.5 top-2.5 w-4 h-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className={`p-4 text-center ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              <p className="text-sm">No conversations yet</p>
            </div>
          ) : (
            conversations.map(conv => (
              <div
                key={conv.partner._id}
                onClick={() => navigate(`/messages/${conv.partner._id}`)}
                className={`p-4 border-b cursor-pointer transition-colors ${conv.partner._id === userId ? (isDarkMode ? 'bg-blue-900 border-blue-700' : 'bg-blue-50 border-blue-200') : (isDarkMode ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-100 hover:bg-gray-50')}`}
              >
                <div className="flex items-center space-x-3">
                  <div className="relative flex-shrink-0">
                    <img src={conv.partner.profilePicture || "/default-profile.png"} alt={conv.partner.username} className="w-10 h-10 rounded-full object-cover" />
                    {onlineUsers.includes(conv.partner._id) && <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>}
                    {conv.unreadCount > 0 && <div className="absolute -top-1 -right-1 w-5 h-5 bg-blue-600 text-white text-xs font-bold rounded-full flex items-center justify-center">{conv.unreadCount > 9 ? '9+' : conv.unreadCount}</div>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className={`text-sm font-medium truncate ${isDarkMode ? 'text-gray-200' : 'text-gray-900'} flex flex-wrap items-center gap-2`}>
                        {conv.partner.username}
                        <VerifiedBadge role={conv.partner.role} isDarkMode={isDarkMode} />
                      </h3>
                      <span className={`text-xs flex-shrink-0 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{formatSidebarTime(conv.lastMessage.createdAt)}</span>
                    </div>
                    <p className={`text-xs truncate ${conv.unreadCount > 0 ? (isDarkMode ? 'font-medium text-gray-200' : 'font-medium text-gray-900') : (isDarkMode ? 'text-gray-400' : 'text-gray-600')}`}>
                      {conv.lastMessage.sender === currentUserId ? "You: " : ""}{truncateMessage(conv.lastMessage.text)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Chat Header */}
        <div className={`border-b px-6 py-4 flex items-center justify-between shadow-sm ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center space-x-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className={`p-2 rounded-full transition-colors lg:hidden ${isDarkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`}>
              <svg className={`w-5 h-5 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>

            {chatPartner && (
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <img src={chatPartner.profilePicture || "/default-profile.png"} alt={chatPartner.username} className="w-10 h-10 rounded-full object-cover" />
                  {isOnline && <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/profile/${chatPartner._id}`} className={`font-semibold transition-colors ${isDarkMode ? 'text-gray-200 hover:text-blue-400' : 'text-gray-900 hover:text-blue-600'}`}>{chatPartner.username}</Link>
                    <VerifiedBadge role={chatPartner.role} isDarkMode={isDarkMode} />
                  </div>
                  <p className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{isOnline ? "Online" : "Offline"}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Messages Area */}
        <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${isDarkMode ? 'bg-gray-900' : 'bg-gray-50'}`}>
          {messages.length === 0 ? (
            <div className={`flex flex-col items-center justify-center h-full ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              <p className="text-sm">No messages yet</p>
            </div>
          ) : messages.map((msg, index) => {
            const isOwn = msg.sender === currentUserId;
            const showAvatar = index === 0 || messages[index - 1].sender !== msg.sender;
            return (
              <div key={`${msg._id}-${index}`} className={`flex items-end w-full ${isOwn ? 'justify-end' : 'justify-start'}`}>
                {/* Left-side avatar for incoming messages */}
                {!isOwn && showAvatar && (
                  <img src={chatPartner?.profilePicture || "/default-profile.png"} alt={chatPartner?.username} className="w-8 h-8 rounded-full object-cover mr-2" />
                )}

                <div className={`max-w-xs lg:max-w-md ${isOwn ? 'ml-2 text-right' : 'mr-2 text-left'}`}>
                  <div className={`inline-block px-4 py-2 rounded-2xl shadow-sm ${isOwn ? 'bg-blue-600 text-white rounded-br-md rounded-bl-md' : isDarkMode ? 'bg-gray-700 text-gray-200 rounded-bl-md rounded-br-md' : 'bg-white border border-gray-200 text-gray-900 rounded-bl-md rounded-br-md'}`}>
                    {processMessageContent(msg.text)}
                  </div>
                  <div className={`flex items-center mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
                    <span className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{formatTime(msg.createdAt)}</span>
                  </div>
                </div>

                {/* Right-side avatar for outgoing messages */}
                {isOwn && showAvatar && (
                  <img src={currentUserProfile} alt="You" className="w-8 h-8 rounded-full object-cover ml-2" />
                )}
              </div>
            );
          })}
          {isTyping && (
            <div className="flex items-end space-x-2">
              <img src={chatPartner?.profilePicture || "/default-profile.png"} alt={chatPartner?.username} className="w-8 h-8 rounded-full object-cover" />
              <div className={`rounded-2xl rounded-bl-md px-4 py-2 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-200'}`}>
                <div className="flex space-x-1">
                  <div className={`w-2 h-2 rounded-full animate-bounce ${isDarkMode ? 'bg-gray-400' : 'bg-gray-500'}`}></div>
                  <div className={`w-2 h-2 rounded-full animate-bounce ${isDarkMode ? 'bg-gray-400' : 'bg-gray-500'}`} style={{ animationDelay: '0.1s' }}></div>
                  <div className={`w-2 h-2 rounded-full animate-bounce ${isDarkMode ? 'bg-gray-400' : 'bg-gray-500'}`} style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className={`border-t px-4 py-4 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
          <div className="flex items-end space-x-3">
            <label htmlFor="message-textarea" className="sr-only">Type a message</label>
            <textarea
              id="message-textarea"
              name="message"
              autoComplete="off"
              value={newMessage}
              onChange={handleTyping}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder="Type a message..."
              className={`flex-1 resize-none border rounded-2xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent max-h-32 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900'}`}
              rows={1}
              style={{ minHeight: '44px' }}
            />
            <button onClick={sendMessage} disabled={!newMessage.trim()} className={`p-3 rounded-full transition-all ${newMessage.trim() ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg' : isDarkMode ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
