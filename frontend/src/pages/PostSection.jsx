// POST SECTION COMPONENT - Social media post creation and display
// This component handles post creation with media uploads and displays all posts with management features
// Features: text posts, image/video uploads, post deletion, user authentication, media display
import { useState, useEffect } from "react"; // React hooks for state management and side effects
import api from "../api"; // API client for HTTP requests to backend
import { useDarkMode } from "../contexts/DarkModeContext"; // Dark mode context
import VerifiedBadge from "../components/VerifiedBadge";
import { getBackendOrigin } from "../config/realtime";

export default function PostSection() {
  const backendOrigin = getBackendOrigin();

  // COMPONENT STATE MANAGEMENT
  const [posts, setPosts] = useState([]); // Array of all posts from backend
  const [content, setContent] = useState(""); // Text content for new post
  const [image, setImage] = useState(null); // Selected image file for upload
  const [video, setVideo] = useState(null); // Selected video file for upload
  const [user, setUser] = useState(null); // Current logged-in user information
  const { isDarkMode } = useDarkMode(); // Dark mode state
  
  // AUTHENTICATION
  const token = localStorage.getItem("token"); // JWT token retrieved once for efficiency

  // FETCH CURRENT USER DATA
  // This effect runs when component mounts to get logged-in user information
  useEffect(() => {
    if (!token) return; // Skip if no authentication token
    
    // GET /auth/me - Retrieve current user's profile information
    api
      .get("/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setUser(res.data)) // Set user data for post ownership checks
      .catch((err) => console.error("Error fetching user:", err));
  }, [token]); // Re-run if token changes

  // FETCH POSTS FUNCTION
  // Retrieves all posts from the backend API
  const fetchPosts = () => {
    if (!token) return; // Skip if no authentication token
    
    // GET /posts - Retrieve all posts for the social feed
    api
      .get("/posts", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setPosts(res.data)) // Set posts array
      .catch((err) => console.error("Error fetching posts:", err));
  };

  // INITIAL POSTS LOADING
  // This effect runs when component mounts to load existing posts
  useEffect(() => {
    fetchPosts(); // Load posts on component mount
  }, [token]); // Re-run if token changes

  // POST SUBMISSION HANDLER
  // Handles new post creation with text content and optional media files
  const handleSubmit = async (e) => {
    e.preventDefault();
    // Validate that post has some content (text, image, or video)
    if (!content && !image && !video) return;

    // PREPARE MULTIPART FORM DATA
    // Required for file uploads (images and videos)
    const formData = new FormData();
    formData.append("content", content); // Post text content
    if (image) formData.append("image", image); // Optional image file
    if (video) formData.append("video", video); // Optional video file

    try {
      // POST /posts - Create new post with multipart/form-data
      const res = await api.post("/posts", formData, {
        headers: {
          Authorization: `Bearer ${token}`, // JWT authentication
          "Content-Type": "multipart/form-data", // Required for file uploads
        },
      });

      // UPDATE UI WITH NEW POST
      // Add new post to beginning of posts array for chronological order
      setPosts([res.data, ...posts]);
      
      // RESET FORM FIELDS
      // Clear form after successful submission
      setContent(""); // Clear text content
      setImage(null); // Clear selected image
      setVideo(null); // Clear selected video
    } catch (err) {
      console.error("Error posting:", err.response?.data || err.message);
    }
  };

  // POST DELETION HANDLER
  // Allows post owners to delete their own posts
  const handleDeletePost = async (postId) => {
    // CONFIRMATION DIALOG
    // Prevent accidental deletions with user confirmation
    if (!window.confirm("Are you sure you want to delete this post?")) return;
    
    try {
      // DELETE /posts/:id - Remove post from backend
      await api.delete(`/posts/${postId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      // REFRESH POSTS LIST
      // Reload posts to reflect deletion (could be optimized with local state update)
      fetchPosts();
    } catch (err) {
      console.error("Error deleting post:", err.response?.data || err.message);
    }
  };

  return (
    // POST SECTION CONTAINER
    // Main container with modern styling and spacing
    <div className={`rounded-xl shadow-md p-6 mb-6 ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
      {/* POST CREATION FORM */}
      {/* Form for creating new posts with text and media uploads */}
      <form onSubmit={handleSubmit} className="mb-6 space-y-3">
        {/* TEXT CONTENT INPUT */}
        {/* Multi-line textarea for post content */}
        <textarea
          className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none ${
            isDarkMode 
              ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' 
              : 'bg-white border-gray-300 text-gray-900'
          }`}
          rows="3"
          placeholder="What's on your mind?"
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        
        {/* MEDIA UPLOAD INPUTS */}
        {/* File inputs for image and video uploads */}
        <div className="flex space-x-4">
          {/* IMAGE UPLOAD */}
          <input 
            type="file" 
            accept="image/*" 
            onChange={(e) => setImage(e.target.files[0])}
            className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}
          />
          {/* VIDEO UPLOAD */}
          <input 
            type="file" 
            accept="video/mp4" 
            onChange={(e) => setVideo(e.target.files[0])}
            className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}
          />
        </div>
        
        {/* SUBMIT BUTTON */}
        <button 
          type="submit" 
          className={`mt-3 px-4 py-2 rounded-lg transition-colors ${
            isDarkMode 
              ? 'bg-blue-600 hover:bg-blue-700 text-white' 
              : 'bg-blue-600 hover:bg-blue-700 text-white'
          }`}
        >
          Post
        </button>
      </form>

      {/* POSTS DISPLAY SECTION */}
      {/* Container for displaying all posts */}
      <div className="space-y-6">
        {posts.length === 0 ? (
          // EMPTY STATE
          // Message displayed when no posts exist
          <p className={`${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>No posts yet.</p>
        ) : (
          // POSTS LIST
          // Map through posts array to render each post
          posts.map((post) => (
            <div key={post._id} className={`p-4 border rounded-lg shadow-sm relative ${
              isDarkMode 
                ? 'bg-gray-700 border-gray-600' 
                : 'bg-gray-50 border-gray-200'
            }`}>
              {/* POST TEXT CONTENT */}
              {/* Display post text if it exists */}
              {post.content && <p className={`mb-2 ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>{post.content}</p>}

              {/* POST IMAGE DISPLAY */}
              {/* Display uploaded image with proper styling */}
              {post.image && (
                <img
                  src={`${backendOrigin}${post.image}`}
                  alt="Post"
                  className="rounded-lg mb-2 max-h-60 object-cover w-full"
                />
              )}

              {/* POST VIDEO DISPLAY */}
              {/* Display uploaded video with controls */}
              {post.video && (
                <video controls className="rounded-lg w-full max-h-72 mb-2">
                  <source 
                    src={`${backendOrigin}${post.video}`} 
                    type="video/mp4" 
                  />
                </video>
              )}

              {/* POST METADATA */}
              {/* Display post author and creation date */}
              <p className={`text-sm mt-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} flex flex-wrap items-center gap-2`}>
                Posted by {post.postedBy?.username || "Unknown"}
                <VerifiedBadge role={post.postedBy?.role} isDarkMode={isDarkMode} />
                on {new Date(post.createdAt).toLocaleDateString()}
              </p>

              {/* DELETE BUTTON */}
              {/* Only visible to post owner for post management */}
              {post.postedBy?._id === user?._id && (
                <button
                  onClick={() => handleDeletePost(post._id)}
                  className={`absolute top-2 right-2 transition-colors ${
                    isDarkMode 
                      ? 'text-red-400 hover:text-red-300' 
                      : 'text-red-500 hover:text-red-700'
                  }`}
                >
                  Delete
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
