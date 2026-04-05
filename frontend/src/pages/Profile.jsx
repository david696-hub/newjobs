// This component handles user profile display, editing, and social interactions (posts, likes, comments)
import { useEffect, useRef, useState } from "react"; // React hooks for state management and side effects
import api from "../api"; // API client for HTTP requests to backend
import { useNavigate, useParams, Link } from "react-router-dom"; // React Router for navigation and URL parameters
import { useDarkMode } from "../contexts/DarkModeContext"; // Dark mode context
import { processPostContent } from "../utils/meetingLinkUtils"; // Meeting link processing utility
import VerifiedBadge from "../components/VerifiedBadge";

export default function Profile() {
  // COMPONENT STATE MANAGEMENT
  // State variables to manage user profile data, posts, new post creation, and editing sections
  const [user, setUser] = useState(null); // Current user's profile data from backend
  const [posts, setPosts] = useState([]); // Array of posts created by this user
  const [newPost, setNewPost] = useState({ content: "", image: null, video: null }); // New post creation form data
  
  // SECTION-SPECIFIC EDITING STATE
  // Each profile section can be edited independently (modern UX pattern)
  const [editingSections, setEditingSections] = useState({
    basic: false,        // Basic info: name, headline, location, profile/cover pictures
    about: false,        // About section: bio/description
    videoBio: false,     // Video bio upload and display
    experience: false,   // Work experience entries
    education: false,    // Education entries
    socialLinks: false   // Social media links (LinkedIn, GitHub, Twitter, website)
  });
  
  const [formData, setFormData] = useState({}); // Form data for profile updates (mirrors user object)
  
  // SOCIAL INTERACTION STATE
  // State variables to manage comments and likes for each post
  const [commentTexts, setCommentTexts] = useState({}); // Comment input text for each post (postId -> text)
  const [showComments, setShowComments] = useState({}); // Comment visibility toggle for each post (postId -> boolean)
  const [preview, setPreview] = useState({ imageUrl: "", videoUrl: "" });
  const videoBioRef = useRef(null);
  
  // OPTIONS MENU STATE (kebab menu)
  const [showOptions, setShowOptions] = useState(false);
  
  // NAVIGATION AND ROUTING
  // React Router navigation function
  const navigate = useNavigate(); // React Router navigation function

  // AUTHENTICATION AND USER IDENTIFICATION
  // Retrieved from localStorage where auth data is stored after login
  const token = localStorage.getItem("token"); // JWT token for API authentication
  const loggedInUserId = localStorage.getItem("userId"); // Current logged-in user's ID
  const { id } = useParams(); // Profile ID from URL params (/profile/:id)
  const profileId = id || loggedInUserId; // Use URL param or default to logged-in user
  const isOwner = loggedInUserId === profileId; // Check if viewing own profile (enables editing)

  // DARK MODE CONTEXT
  const { isDarkMode } = useDarkMode(); // Dark mode state
  const surfaceClass = isDarkMode ? "bg-gray-800 text-gray-200" : "bg-white text-gray-900";
  const panelClass = `${surfaceClass} shadow-professional`;
  const softSurfaceClass = isDarkMode ? "bg-gray-700 border-gray-600" : "bg-gray-50 border-gray-200";
  const softBgClass = isDarkMode ? "bg-gray-700" : "bg-gray-50";
  const iconBgClass = isDarkMode ? "bg-gray-700" : "bg-gray-100";

  // FETCH USER PROFILE DATA
  // This effect runs when component mounts and when profileId changes
  useEffect(() => {
    // Redirect to login if user is not authenticated
    if (!token) {
      navigate("/");
      return;
    }
    
    // FETCH USER PROFILE FROM BACKEND
    // GET /users/:id - Retrieve user profile data
    api
      .get(`/users/${profileId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        console.log("User data received:", res.data);
        console.log("Video bio URL:", res.data.videoBio);
        setUser(res.data); // Set user profile data
        setFormData(res.data); // Initialize form data with current user data
      })
      .catch((err) => {
        console.error("Error fetching user:", err);
        // Handle user not found error
        if (err.response?.status === 404) {
          console.log("User not found");
        }
        // Redirect to dashboard on error
        navigate("/dashboard");
      });
  }, [profileId]); // Re-run when profileId changes

  // FETCH USER POSTS FUNCTION
  // Retrieves all posts created by the profile user
  const fetchPosts = () => {
    if (!profileId) return;
    
    // GET /posts/user/:userId - Retrieve posts by specific user
    api
      .get(`/posts/user/${profileId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setPosts(res.data)) // Set posts array
      .catch((err) => console.error(err));
  };

  // FETCH POSTS ON COMPONENT MOUNT AND PROFILE CHANGE
  useEffect(() => {
    fetchPosts(); // Load posts when component mounts or profileId changes
  }, [profileId]);

  // AUTO-PLAY VIDEO BIO WHEN IN VIEW
  useEffect(() => {
    const video = videoBioRef.current;
    if (!video || !user?.videoBio) return;

    const observer = new IntersectionObserver(
      async (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          try {
            await video.play();
          } catch (err) {
            // Autoplay can be blocked; keep controls for manual play
            console.warn("Video bio autoplay blocked:", err);
          }
        } else {
          video.pause();
        }
      },
      { threshold: 0.6 }
    );

    observer.observe(video);
    return () => observer.disconnect();
  }, [user?.videoBio, editingSections.videoBio]);

  // POST CREATION HANDLER
  // Handles new post submission with text content and optional media files
  const handlePostSubmit = async (e) => {
    e.preventDefault();
    // Validate that post has some content
    if (!newPost.content && !newPost.image && !newPost.video) return;

    // PREPARE MULTIPART FORM DATA
    // Required for file uploads (images/videos)
    const formPayload = new FormData();
    formPayload.append("content", newPost.content); // Post text content
    if (newPost.image) formPayload.append("image", newPost.image); // Optional image file
    if (newPost.video) formPayload.append("video", newPost.video); // Optional video file

    try {
      // POST /posts - Create new post with multipart/form-data
      await api.post("/posts", formPayload, {
        headers: { 
          "Content-Type": "multipart/form-data", // Required for file uploads
          Authorization: `Bearer ${token}` 
        },
      });
      
      // RESET FORM AND REFRESH POSTS
      setNewPost({ content: "", image: null, video: null }); // Clear form
      if (preview.imageUrl) URL.revokeObjectURL(preview.imageUrl);
      if (preview.videoUrl) URL.revokeObjectURL(preview.videoUrl);
      setPreview({ imageUrl: "", videoUrl: "" });
      fetchPosts(); // Reload posts to show new post
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || err.message || "Failed to post");
    }
  };

  const handleImageChange = (file) => {
    if (preview.imageUrl) URL.revokeObjectURL(preview.imageUrl);
    if (!file) {
      setNewPost((p) => ({ ...p, image: null }));
      setPreview((p) => ({ ...p, imageUrl: "" }));
      return;
    }
    setNewPost((p) => ({ ...p, image: file }));
    setPreview((p) => ({ ...p, imageUrl: URL.createObjectURL(file) }));
  };

  const handleVideoChange = (file) => {
    if (preview.videoUrl) URL.revokeObjectURL(preview.videoUrl);
    if (!file) {
      setNewPost((p) => ({ ...p, video: null }));
      setPreview((p) => ({ ...p, videoUrl: "" }));
      return;
    }
    setNewPost((p) => ({ ...p, video: file }));
    setPreview((p) => ({ ...p, videoUrl: URL.createObjectURL(file) }));
  };

  const clearPreview = (kind) => {
    if (kind === "image") {
      if (preview.imageUrl) URL.revokeObjectURL(preview.imageUrl);
      setPreview((p) => ({ ...p, imageUrl: "" }));
      setNewPost((p) => ({ ...p, image: null }));
    }
    if (kind === "video") {
      if (preview.videoUrl) URL.revokeObjectURL(preview.videoUrl);
      setPreview((p) => ({ ...p, videoUrl: "" }));
      setNewPost((p) => ({ ...p, video: null }));
    }
  };

  // SECTION EDITING TOGGLE FUNCTION
  // Enables/disables editing mode for specific profile sections
  const toggleSectionEdit = (section) => {
    setEditingSections(prev => ({
      ...prev,
      [section]: !prev[section] // Toggle the specific section's editing state
    }));
  };

  // PROFILE UPDATE FOR SPECIFIC SECTION
  // Handles form submission for each profile section
  const handleSectionUpdate = async (section) => {
    try {
      // PREPARE FORM DATA FOR UPDATE
      const formPayload = new FormData();
      
      // Map section to fields
      const sectionFields = {
        basic: ["username", "headline", "location"],
        about: ["bio"],
        videoBio: [], // Video bio only uses file upload, no regular fields
        experience: ["experience"],
        education: ["education"],
        socialLinks: ["socialLinks"]
      };

      // Add relevant fields for this section
      sectionFields[section].forEach((field) => {
        if (formData[field] !== undefined) {
          formPayload.append(
            field,
            typeof formData[field] === "object" ? JSON.stringify(formData[field]) : formData[field]
          );
        }
      });

      // Add files if updating basic info
      if (section === 'basic') {
        if (formData.profilePictureFile) formPayload.append("profilePicture", formData.profilePictureFile);
        if (formData.coverPictureFile) formPayload.append("coverPicture", formData.coverPictureFile);
      }

      // Add video file if updating video bio
      if (section === 'videoBio' && formData.videoBioFile) {
        formPayload.append("videoBio", formData.videoBioFile);
      }

      // PUT /users/:id - Update user profile data
      const res = await api.put(`/users/${loggedInUserId}`, formPayload, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
      });
      
      setUser(res.data); // Update user profile data
      setEditingSections(prev => ({ ...prev, [section]: false })); // Disable editing for this section
    } catch (err) {
      console.error(err);
      alert("Failed to update profile");
    }
  };

  // ADD EXPERIENCE ENTRY
  // Adds a new experience entry to the form data
  const addExperience = () => {
    setFormData({
      ...formData,
      experience: [...(formData.experience || []), { title: "", company: "", duration: "" }],
    });
  };

  // ADD EDUCATION ENTRY
  // Adds a new education entry to the form data
  const addEducation = () => {
    setFormData({
      ...formData,
      education: [...(formData.education || []), { school: "", degree: "", year: "" }],
    });
  };

  // UPDATE ARRAY FIELD
  // Updates a specific field in an array (experience, education)
  const updateArrayField = (section, index, field, value) => {
    const updated = [...formData[section]];
    updated[index][field] = value;
    setFormData({ ...formData, [section]: updated });
  };

  // REMOVE ARRAY FIELD
  // Removes a specific field from an array (experience, education)
  const removeArrayField = (section, index) => {
    const updated = formData[section].filter((_, i) => i !== index);
    setFormData({ ...formData, [section]: updated });
  };

  // HANDLE LOGOUT
  // Logs out the user and redirects to login page
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userId");
    navigate("/");
  };

  // DELETE ACCOUNT (owner only)
  const handleDeleteAccount = async () => {
    if (!isOwner) return;
    const confirmed = window.confirm(
      "This will permanently delete your account and all associated data (posts, jobs, messages). This action cannot be undone. Continue?"
    );
    if (!confirmed) return;
    try {
      await api.delete(`/users/${loggedInUserId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      // Clear auth and redirect
      localStorage.removeItem("token");
      localStorage.removeItem("userId");
      navigate("/");
    } catch (err) {
      console.error("Delete account error:", err.response?.data || err.message);
      alert(err.response?.data?.message || "Failed to delete account");
    }
  };

  // TOGGLE LIKE
  // Toggles like for a specific post
  const handleLike = async (postId) => {
    try {
      // POST /posts/:id/like - Toggle like for a post
      const response = await api.post(`/posts/${postId}/like`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // UPDATE POST LIKES
      setPosts(posts.map(post => 
        post._id === postId 
          ? { ...post, likes: response.data.likes, likesCount: response.data.likesCount }
          : post
      ));
    } catch (err) {
      console.error("Error toggling like:", err.response?.data || err.message);
    }
  };

  // ADD COMMENT
  // Adds a new comment to a specific post
  const handleAddComment = async (postId) => {
    const text = commentTexts[postId];
    if (!text || text.trim() === "") return;

    try {
      // POST /posts/:id/comment - Add a new comment to a post
      const response = await api.post(`/posts/${postId}/comment`, { text }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // UPDATE POST COMMENTS
      setPosts(posts.map(post => 
        post._id === postId 
          ? { ...post, comments: [...post.comments, response.data.comment] }
          : post
      ));
      
      // CLEAR COMMENT INPUT
      setCommentTexts({ ...commentTexts, [postId]: "" });
    } catch (err) {
      console.error("Error adding comment:", err.response?.data || err.message);
    }
  };

  // TOGGLE COMMENTS VISIBILITY
  // Toggles comment visibility for a specific post
  const toggleComments = (postId) => {
    setShowComments({ ...showComments, [postId]: !showComments[postId] });
  };

  // LIKE/UNLIKE COMMENT
  // Toggles like for a specific comment
  const handleCommentLike = async (postId, commentId) => {
    try {
      // POST /posts/:id/comment/:id/like - Toggle like for a comment
      const response = await api.post(`/posts/${postId}/comment/${commentId}/like`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // UPDATE COMMENT LIKES
      setPosts(posts.map(post => 
        post._id === postId 
          ? {
              ...post, 
              comments: post.comments.map(comment => 
                comment._id === commentId 
                  ? { ...comment, likes: response.data.likes }
                  : comment
              )
            }
          : post
      ));
    } catch (err) {
      console.error("Error toggling comment like:", err.response?.data || err.message);
    }
  };

  // DELETE COMMENT
  // Deletes a specific comment from a post
  const handleDeleteComment = async (postId, commentId) => {
    if (!window.confirm("Are you sure you want to delete this comment?")) return;
    
    try {
      // DELETE /posts/:id/comment/:id - Delete a comment from a post
      await api.delete(`/posts/${postId}/comment/${commentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // UPDATE POST COMMENTS
      setPosts(posts.map(post => 
        post._id === postId 
          ? { ...post, comments: post.comments.filter(comment => comment._id !== commentId) }
          : post
      ));
    } catch (err) {
      console.error("Error deleting comment:", err.response?.data || err.message);
    }
  };

  if (!user) return <p className="text-center mt-10">Loading...</p>;

  return (
    // PROFILE PAGE JSX
    // Render profile page with sections, posts, and social interactions
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8" style={{ background: "var(--bg)", color: "var(--text)" }}>
      {/* Profile Header */}
      <div className={`mx-auto max-w-6xl ${panelClass} rounded-[28px] mb-6 overflow-hidden border ui-border`}>
        <div className={`h-48 ${isDarkMode ? 'bg-gray-700' : 'bg-gradient-to-r from-blue-500 to-purple-600'} relative`}>
          <img
            src={user.coverPicture || "/default-cover.jpg"}
            alt="Cover"
            className="h-48 w-full object-cover"
          />
          {editingSections.basic && (
            <div className="absolute top-4 right-4">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFormData({ ...formData, coverPictureFile: e.target.files[0] })}
                className={` ${isDarkMode ? 'bg-gray-700/80 text-gray-100' : 'bg-white/90'} backdrop-blur-sm p-2 rounded-lg text-sm`}
              />
            </div>
          )}
          <div className="absolute -bottom-16 left-8">
            <div className="relative">
              <img
                src={user.profilePicture || "/default-profile.png"}
                alt="Profile"
                className="w-32 h-32 rounded-full border-4 border-white object-cover shadow-lg"
              />
              {editingSections.basic && (
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setFormData({ ...formData, profilePictureFile: e.target.files[0] })
                  }
                  className={`absolute bottom-2 right-2 ${isDarkMode ? 'bg-gray-700 text-gray-100' : 'bg-white'} p-1 rounded-full shadow-lg text-xs`}
                />
              )}
            </div>
          </div>
          {/* Edit & Options (owner only) */}
          {isOwner && (
            <div className="absolute top-4 right-4 flex items-center space-x-2">
              {/* Edit basic info */}
              <button
                onClick={() => toggleSectionEdit('basic')}
                className={` ${isDarkMode ? 'bg-gray-700/20 hover:bg-gray-700/30' : 'bg-white/20 hover:bg-white/30'} p-2 rounded-full transition-all duration-200`}
                title="Edit basic info"
              >
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </button>

              {/* Options (kebab) */}
              <div className="relative">
                <button
                  onClick={() => setShowOptions((v) => !v)}
                  className={` ${isDarkMode ? 'bg-gray-700/20 hover:bg-gray-700/30' : 'bg-white/20 hover:bg-white/30'} p-2 rounded-full transition-all duration-200`}
                  title="More options"
                >
                  <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M6 10a2 2 0 11-4 0 2 2 0 014 0zm6 0a2 2 0 11-4 0 2 2 0 014 0zm6 0a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </button>
                {showOptions && (
                  <div className={`absolute right-0 mt-2 w-48 rounded-lg shadow-lg py-1 z-20 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
                    <button
                      onClick={handleDeleteAccount}
                      className={`w-full text-left px-4 py-2 flex items-center space-x-2 ${isDarkMode ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'}` }
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      <span>Delete Account</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <div className={`pt-20 pb-8 px-8 ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className={`text-3xl font-bold ${isDarkMode ? 'text-gray-200' : 'text-gray-900'} mb-2 flex flex-wrap items-center gap-2`}>
                {editingSections.basic ? (
                  <input
                    value={formData.username || user.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className={`border-2 rounded-lg px-3 py-2 text-2xl font-bold focus:outline-none ${
                      isDarkMode
                        ? 'bg-gray-700 text-gray-100 border-gray-600 focus:border-blue-400'
                        : 'bg-white text-gray-900 border-blue-300 focus:border-blue-500'
                    }`}
                    placeholder="Your name"
                  />
                ) : (
                  user.username
                )}
                {!editingSections.basic && (
                  <VerifiedBadge role={user?.role} isDarkMode={isDarkMode} />
                )}
              </h2>
              <p className={`text-lg ${isDarkMode ? 'text-gray-400' : 'text-gray-700'} mb-1`}>
                {editingSections.basic ? (
                  <input
                    value={formData.headline || user.headline || ""}
                    onChange={(e) => setFormData({ ...formData, headline: e.target.value })}
                    className={`border-2 rounded-lg px-3 py-2 w-full focus:outline-none ${
                      isDarkMode
                        ? 'bg-gray-700 text-gray-100 border-gray-600 focus:border-blue-400'
                        : 'bg-white text-gray-900 border-blue-300 focus:border-blue-500'
                    }`}
                    placeholder="Professional headline"
                  />
                ) : (
                  user.headline || "Add a professional headline"
                )}
              </p>
              <p className={`text-gray-500 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} flex items-center space-x-4`}>
                {editingSections.basic ? (
                  <input
                    value={formData.location || user.location || ""}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className={`border-2 rounded-lg px-3 py-2 focus:outline-none ${
                      isDarkMode
                        ? 'bg-gray-700 text-gray-100 border-gray-600 focus:border-blue-400'
                        : 'bg-white text-gray-900 border-blue-300 focus:border-blue-500'
                    }`}
                    placeholder="Location"
                  />
                ) : (
                  <>
                    <span>{user.location || "Location not set"}</span>
                    <span>-</span>
                    <span>{user.connections || 0} connections</span>
                  </>
                )}
              </p>
            </div>
          </div>
          {editingSections.basic && (
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => handleSectionUpdate('basic')}
                className="btn-primary"
              >
                Save Changes
              </button>
              <button
                onClick={() => toggleSectionEdit('basic')}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* About */}
      <div className={`${panelClass} p-2 max-w-4xl mx-auto `}>
        <div className="flex items-center justify-between ">
          <h3 className={`text-xl font-semibold ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>About</h3>
          {isOwner && (
            <button
              onClick={() => toggleSectionEdit('about')}
              className="p-1 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
          )}
        </div>
        {editingSections.about ? (
          <div className="space-y-4">
            <textarea
              className={`w-full border-2 ${isDarkMode ? 'border-gray-600 bg-gray-700 text-gray-200 placeholder-gray-400' : 'border-gray-200 bg-white text-gray-900 placeholder-gray-500'} focus:border-blue-500 rounded-lg p-4 resize-none focus:outline-none`}
              rows={4}
              value={formData.bio || user.bio || ""}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              placeholder="Tell us about yourself, your experience, and what you're passionate about..."
            />
            <div className="flex space-x-3">
              <button
                onClick={() => handleSectionUpdate('about')}
                className="btn-primary"
              >
                Save
              </button>
              <button
                onClick={() => toggleSectionEdit('about')}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <p className={`${isDarkMode ? 'text-white' : 'text-gray-700'} leading-relaxed`}>
            {user.bio || (
              <span className={`text-gray-400 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'} italic`}>
                {isOwner ? "Click the edit icon to add your bio" : "No bio added yet"}
              </span>
            )}
          </p>
        )}
      </div>

      {/* Video Bio */}
      <div className={`${panelClass} p-4 max-w-4xl mx-auto `}>
        <div className="flex items-center justify-between mb-4">
          <h3 className={`text-xl font-semibold ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Video Bio</h3>
          {isOwner && (
            <button
              onClick={() => toggleSectionEdit('videoBio')}
              className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
          )}
        </div>
        
        {editingSections.videoBio ? (
          <div className="space-y-4">
            <div className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${isDarkMode ? 'border-gray-600 hover:border-blue-600 bg-gray-800' : 'border-gray-300 hover:border-blue-400 bg-white'}`}>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setFormData({ ...formData, videoBioFile: e.target.files[0] })}
                className="w-full"
                id="video-upload"
              />
              <label htmlFor="video-upload" className="cursor-pointer">
                <svg className="mx-auto h-12 w-12 text-gray-400 mb-2" stroke="currentColor" viewBox="0 0 48 48">
                  <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <p className={`${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>Upload a video bio to introduce yourself</p>
              </label>
            </div>
            {user && user.videoBio && (
              <video
                ref={videoBioRef}
                controls
                muted
                playsInline
                preload="metadata"
                className="w-full h-auto max-h-[480px] object-contain bg-black rounded-lg shadow-lg"
              >
                <source src={user.videoBio} type="video/mp4" />
              </video>
            )}
            <div className="flex space-x-3">
              <button
                onClick={() => handleSectionUpdate('videoBio')}
                className="btn-primary"
              >
                Save Video
              </button>
              <button
                onClick={() => toggleSectionEdit('videoBio')}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : user && user.videoBio ? (
          <video
            ref={videoBioRef}
            controls
            muted
            playsInline
            preload="metadata"
            className="w-full h-auto max-h-[480px] object-contain bg-black rounded-lg shadow-lg"
            onError={(e) => {
              console.error("Video load error:", e);
            }}
          >
            <source src={user.videoBio} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        ) : (
          <div className="text-center py-8">
            <svg className="mx-auto h-16 w-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <p className={`text-gray-400 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'} italic`}>
              {isOwner ? "Click the edit icon to add a video bio" : "No video bio uploaded yet"}
            </p>
          </div>
        )}
      </div>

      {/* Experience */}
      <div className={`${panelClass} p-4 max-w-4xl mx-auto`}>
        <div className="flex items-center justify-between ">
          <h3 className={`text-xl font-semibold ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Experience</h3>
          {isOwner && (
            <button
              onClick={() => toggleSectionEdit('experience')}
              className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
          )}
        </div>
        {editingSections.experience ? (
          <div className="space-y-6">
            {(formData.experience || user.experience || []).map((exp, idx) => (
              <div key={idx} className={`rounded-lg p-4 border-2 ${softSurfaceClass}`}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    className="w-full border-2 border-gray-300 focus:border-blue-500 rounded-lg px-3 py-2 focus:outline-none"
                    placeholder="Job Title"
                    value={exp.title || ""}
                    onChange={(e) => updateArrayField("experience", idx, "title", e.target.value)}
                  />
                  <input
                    className="w-full border-2 border-gray-300 focus:border-blue-500 rounded-lg px-3 py-2 focus:outline-none"
                    placeholder="Company"
                    value={exp.company || ""}
                    onChange={(e) => updateArrayField("experience", idx, "company", e.target.value)}
                  />
                </div>
                <input
                  className="w-full border-2 border-gray-300 focus:border-blue-500 rounded-lg px-3 py-2 mt-4 focus:outline-none"
                  placeholder="Duration (e.g., Jan 2020 - Present)"
                  value={exp.duration || ""}
                  onChange={(e) => updateArrayField("experience", idx, "duration", e.target.value)}
                />
                <button 
                  onClick={() => removeArrayField("experience", idx)} 
                  className="mt-3 text-red-500 hover:text-red-700 text-sm font-medium flex items-center space-x-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span>Remove</span>
                </button>
              </div>
            ))}
            <button 
              onClick={addExperience} 
              className="w-full border-2 border-dashed border-gray-300 hover:border-blue-400 rounded-lg p-4 text-gray-600 hover:text-blue-600 transition-colors flex items-center justify-center space-x-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span>Add Experience</span>
            </button>
            <div className="flex space-x-3 pt-4">
              <button
                onClick={() => handleSectionUpdate('experience')}
                className="btn-primary"
              >
                Save Experience
              </button>
              <button
                onClick={() => toggleSectionEdit('experience')}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : user.experience && user.experience.length > 0 ? (
          <div className="space-y-4">
            {user.experience.map((exp, idx) => (
              <div key={idx} className="border-l-4 border-blue-500 pl-4 py-2">
                <h4 className={`font-semibold text-lg ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>{exp.title}</h4>
                <p className="text-blue-600 font-medium">{exp.company}</p>
                <p className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} mt-1`}>{exp.duration}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <svg className="mx-auto h-16 w-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 002-2h-4a2 2 0 00-2-2v2m8 0V6a2 2 0 012 2v6a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002 2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            <p className={`text-gray-400 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'} italic`}>
              {isOwner ? "Click the edit icon to add your work experience" : "No experience added yet"}
            </p>
          </div>
        )}
      </div>

      {/* Education */}
      <div className={`${panelClass} p-4 max-w-4xl mx-auto`}>
        <div className="flex items-center justify-between mb-6">
          <h3 className={`text-xl font-semibold ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Education</h3>
          {isOwner && (
            <button
              onClick={() => toggleSectionEdit('education')}
              className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
          )}
        </div>
        {editingSections.education ? (
          <div className="space-y-6">
            {(formData.education || user.education || []).map((edu, idx) => (
              <div key={idx} className={`rounded-lg p-4 border-2 ${softSurfaceClass}`}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    className="w-full border-2 border-gray-300 focus:border-blue-500 rounded-lg px-3 py-2 focus:outline-none"
                    placeholder="School/University"
                    value={edu.school || ""}
                    onChange={(e) => updateArrayField("education", idx, "school", e.target.value)}
                  />
                  <input
                    className="w-full border-2 border-gray-300 focus:border-blue-500 rounded-lg px-3 py-2 focus:outline-none"
                    placeholder="Degree/Program"
                    value={edu.degree || ""}
                    onChange={(e) => updateArrayField("education", idx, "degree", e.target.value)}
                  />
                </div>
                <input
                  className="w-full border-2 border-gray-300 focus:border-blue-500 rounded-lg px-3 py-2 mt-4 focus:outline-none"
                  placeholder="Year (e.g., 2018-2022)"
                  value={edu.year || ""}
                  onChange={(e) => updateArrayField("education", idx, "year", e.target.value)}
                />
                <button 
                  onClick={() => removeArrayField("education", idx)} 
                  className="mt-3 text-red-500 hover:text-red-700 text-sm font-medium flex items-center space-x-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span>Remove</span>
                </button>
              </div>
            ))}
            <button 
              onClick={addEducation} 
              className="w-full border-2 border-dashed border-gray-300 hover:border-blue-400 rounded-lg p-4 text-gray-600 hover:text-blue-600 transition-colors flex items-center justify-center space-x-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span>Add Education</span>
            </button>
            <div className="flex space-x-3 pt-4">
              <button
                onClick={() => handleSectionUpdate('education')}
                className="btn-primary"
              >
                Save Education
              </button>
              <button
                onClick={() => toggleSectionEdit('education')}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : user.education && user.education.length > 0 ? (
          <div className="space-y-4">
            {user.education.map((edu, idx) => (
              <div key={idx} className="border-l-4 border-green-500 pl-4 py-2">
                <h4 className={`font-semibold text-lg ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>{edu.school}</h4>
                <p className="text-green-600 font-medium">{edu.degree}</p>
                <p className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} mt-1`}>{edu.year}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <svg className="mx-auto h-16 w-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a4 4 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
            </svg>
            <p className={`text-gray-400 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'} italic`}>
              {isOwner ? "Click the edit icon to add your education" : "No education added yet"}
            </p>
          </div>
        )}
      </div>

      {/* Social Links */}
      <div className={`${panelClass} p-4 max-w-4xl mx-auto mb-1`}>
        <div className="flex items-center justify-between mb-6">
          <h3 className={`text-xl font-semibold ${isDarkMode ? 'text-gray-200' : 'text-gray-900'}`}>Social Links</h3>
          {isOwner && (
            <button
              onClick={() => toggleSectionEdit('socialLinks')}
              className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
          )}
        </div>
        {editingSections.socialLinks ? (
          <div className="space-y-4">
            {["linkedin", "github", "twitter", "website"].map((key) => (
              <div key={key} className="flex items-center space-x-3">
                <div className={`flex-shrink-0 w-8 h-8 flex items-center justify-center ${iconBgClass} rounded-lg`}>
                  {key === 'linkedin' && (
                    <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                    </svg>
                  )}
                  {key === 'github' && (
                    <svg className="w-5 h-5 text-gray-800" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                    </svg>
                  )}
                  {key === 'twitter' && (
                    <svg className="w-5 h-5 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
                    </svg>
                  )}
                  {key === 'website' && (
                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9 3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                    </svg>
                  )}
                </div>
                <input
                  type="url"
                  placeholder={`${key.charAt(0).toUpperCase() + key.slice(1)} URL`}
                  value={formData.socialLinks?.[key] || user.socialLinks?.[key] || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      socialLinks: { ...formData.socialLinks, [key]: e.target.value },
                    })
                  }
                  className={`flex-1 border-2 rounded-lg px-3 py-2 focus:outline-none ${
                    isDarkMode
                      ? 'bg-gray-700 text-gray-100 border-gray-600 focus:border-blue-400'
                      : 'bg-white text-gray-900 border-gray-300 focus:border-blue-500'
                  }`}
                />
              </div>
            ))}
            <div className="flex space-x-3 pt-4">
              <button
                onClick={() => handleSectionUpdate('socialLinks')}
                className="btn-primary"
              >
                Save Links
              </button>
              <button
                onClick={() => toggleSectionEdit('socialLinks')}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {["linkedin", "github", "twitter", "website"].map((key) => {
              const url = user.socialLinks?.[key];
              return url ? (
                <a
                  key={key}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center space-x-2 p-3 rounded-lg transition-colors group ${
                    isDarkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-50 hover:bg-gray-100'
                  }`}
                >
                  <div className="flex-shrink-0">
                    {key === 'linkedin' && (
                      <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                      </svg>
                    )}
                    {key === 'github' && (
                      <svg className="w-5 h-5 text-gray-800" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                      </svg>
                    )}
                    {key === 'twitter' && (
                      <svg className="w-5 h-5 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
                      </svg>
                    )}
                    {key === 'website' && (
                      <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9 3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                      </svg>
                    )}
                  </div>
                  <span className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>{key}</span>
                </a>
              ) : null;
            })}
            {!Object.values(user.socialLinks || {}).some(url => url) && (
              <div className="col-span-full text-center py-8">
                <svg className="mx-auto h-16 w-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <p className={`text-gray-400 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'} italic`}>
                  {isOwner ? "Click the edit icon to add your social links" : "No social links added yet"}
                </p>
              </div>
            )}
          </div>
        )}
      </div>


      {/* Create Post */}
      {isOwner && (
        <div className={`ui-card p-6 max-w-4xl mx-auto mb-6`}>
          <form onSubmit={handlePostSubmit} className="space-y-4">
            <textarea
              className={`w-full border p-2 rounded ${
                isDarkMode 
                  ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                  : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
              }`}
              placeholder="Start a post..."
              value={newPost.content}
              onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
              rows={3}
            />
            <div className="flex space-x-4">
              {/* Image Upload Button */}
              <label className={`flex items-center space-x-2 px-4 py-2 text-green-600 border border-green-200 rounded-lg cursor-pointer transition-colors ${
                isDarkMode 
                  ? 'bg-gray-700 hover:bg-gray-600' 
                  : 'bg-green-50 hover:bg-green-100'
              }`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-sm font-medium">Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageChange(e.target.files[0])}
                  className="hidden"
                />
              </label>

              {/* Video Upload Button */}
              <label className={`flex items-center space-x-2 px-4 py-2 text-purple-600 border border-purple-200 rounded-lg cursor-pointer transition-colors ${
                isDarkMode 
                  ? 'bg-gray-700 hover:bg-gray-600' 
                  : 'bg-purple-50 hover:bg-purple-100'
              }`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <span className="text-sm font-medium">Video</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => handleVideoChange(e.target.files[0])}
                  className="hidden"
                />
              </label>
            </div>
            {(preview.imageUrl || preview.videoUrl) && (
              <div className="flex flex-col gap-3">
                {preview.imageUrl && (
                  <div className="relative">
                    <img src={preview.imageUrl} alt="Preview" className="w-full max-h-80 object-cover rounded" />
                    <button type="button" onClick={() => clearPreview("image")} className="absolute top-2 right-2 px-2 py-1 text-xs rounded bg-black/60 text-white">
                      Remove
                    </button>
                  </div>
                )}
                {preview.videoUrl && (
                  <div className="relative">
                    <video controls className="w-full max-h-80 object-cover rounded bg-black">
                      <source src={preview.videoUrl} />
                    </video>
                    <button type="button" onClick={() => clearPreview("video")} className="absolute top-2 right-2 px-2 py-1 text-xs rounded bg-black/60 text-white">
                      Remove
                    </button>
                  </div>
                )}
              </div>
            )}
            <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors">
              Post
            </button>
          </form>
        </div>
      )}

      {/* Posts */}
      <div className={`max-w-4xl mx-auto space-y-4 mb-6`}>
        {posts.length === 0 ? (
          <p className={`text-center ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>No posts yet</p>
        ) : (
          posts.map((post) => (
            <div key={post._id} className="ui-card p-5 flex flex-col gap-2">
              {post.content && (
                <div className={`${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                  {processPostContent(post.content)}
                </div>
              )}
              {post.image && (
                <img
                  src={post.image}
                  alt="Post"
                  className="w-full max-h-96 object-cover rounded"
                />
              )}
              {post.video && (
                <video
                  controls
                  className="w-full max-h-[400px] object-cover rounded bg-black"
                  preload="metadata"
                  onError={(e) => console.error("Post video load error:", e)}
                >
                  <source src={post.video} type="video/mp4" />
                  <source src={post.video} type="video/webm" />
                  <source src={post.video} type="video/ogg" />
                  Your browser does not support the video tag.
                </video>
              )}
              <div className={`flex justify-between text-sm mt-1 ${
                isDarkMode ? 'text-gray-400' : 'text-gray-500'
              }`}>
                <span className="flex flex-wrap items-center gap-2">
                  Posted by{" "}
                  <Link
                    to={`/profile/${post.postedBy?._id}`}
                    className={`hover:underline font-medium ${
                      isDarkMode ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-800'
                    }`}
                  >
                    {post.postedBy?.username}
                  </Link>
                  <VerifiedBadge role={post.postedBy?.role} isDarkMode={isDarkMode} />
                </span>
                <span>{new Date(post.createdAt).toLocaleString()}</span>
              </div>

              {/* Like and Comment Actions */}
              <div className={`flex items-center justify-between pt-3 border-t mt-3 ${
                isDarkMode ? 'border-gray-700' : 'border-gray-100'
              }`}>
                <div className="flex items-center space-x-4">
                  <button
                    onClick={() => handleLike(post._id)}
                    className={`flex items-center space-x-1 px-3 py-1 rounded-full transition-colors ${
                      post.likes?.some(like => like._id === user?._id)
                        ? isDarkMode 
                          ? 'text-blue-400 bg-blue-900/30 hover:bg-blue-900/50' 
                          : 'text-blue-600 bg-blue-50 hover:bg-blue-100'
                        : isDarkMode 
                          ? 'text-gray-400 hover:bg-gray-600' 
                          : 'text-gray-500 hover:bg-gray-100'
                    }`}
                  >
                    <svg className="w-5 h-5" fill={post.likes?.some(like => like._id === user?._id) ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                    <span className="text-sm">{post.likes?.length || 0}</span>
                  </button>

                  <button
                    onClick={() => toggleComments(post._id)}
                    className={`flex items-center space-x-1 px-3 py-1 rounded-full transition-colors ${
                      isDarkMode 
                        ? 'text-gray-400 hover:bg-gray-600' 
                        : 'text-gray-500 hover:bg-gray-100'
                    }`}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    <span className="text-sm">{post.comments?.length || 0}</span>
                  </button>
                </div>
              </div>

              {/* Comments Section */}
              {showComments[post._id] === true && (
                <div className={`mt-4 pt-3 border-t ${isDarkMode ? 'border-gray-700' : 'border-gray-100'}`}>
                  {/* Add Comment */}
                  <div className="flex space-x-2 mb-3">
                    <input
                      type="text"
                      placeholder="Write a comment..."
                      value={commentTexts[post._id] || ""}
                      onChange={(e) => setCommentTexts({ ...commentTexts, [post._id]: e.target.value })}
                      onKeyPress={(e) => e.key === 'Enter' && handleAddComment(post._id)}
                      className={`flex-1 px-3 py-2 border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDarkMode 
                          ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                          : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                      }`}
                    />
                    <button
                      onClick={() => handleAddComment(post._id)}
                      className="px-4 py-2 bg-blue-600 text-white rounded-full text-sm hover:bg-blue-700 transition-colors"
                    >
                      Post
                    </button>
                  </div>

                  {/* Comments List */}
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {post.comments?.map((comment, idx) => (
                      <div key={idx} className="flex space-x-2">
                        <div className={`flex-1 rounded-lg px-3 py-2 ${softBgClass}`}>
                          <div className="flex items-center justify-between">
                            <span className={`font-medium text-sm ${isDarkMode ? 'text-gray-200' : 'text-gray-900'} flex flex-wrap items-center gap-2`}>
                              {comment.user?.username}
                              <VerifiedBadge role={comment.user?.role} isDarkMode={isDarkMode} />
                            </span>
                            <div className="flex items-center space-x-2">
                              <span className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{new Date(comment.createdAt).toLocaleString()}</span>
                              {(comment.user?._id === user?._id || post.postedBy?._id === user?._id) && (
                                <button
                                  onClick={() => handleDeleteComment(post._id, comment._id)}
                                  className="text-red-500 hover:text-red-700 text-xs"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                          <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>{comment.text}</p>
                          
                          {/* Comment Like Button */}
                          <div className="flex items-center mt-2">
                            <button
                              onClick={() => handleCommentLike(post._id, comment._id)}
                              className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs transition-colors ${
                                comment.likes?.some(like => like._id === user?._id || like === user?._id)
                                  ? isDarkMode 
                                    ? 'text-red-400 bg-red-900/30 hover:bg-red-900/50' 
                                    : 'text-red-600 bg-red-50 hover:bg-red-100'
                                  : isDarkMode 
                                    ? 'text-gray-400 hover:bg-gray-600' 
                                    : 'text-gray-500 hover:bg-gray-100'
                              }`}
                            >
                              <svg className="w-3 h-3" fill={comment.likes?.some(like => like._id === user?._id || like === user?._id) ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                              </svg>
                              <span>{comment.likes?.length || 0}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
