import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Briefcase,
  CalendarDays,
  ChevronRight,
  ImagePlus,
  MessageSquare,
  PlaySquare,
  Sparkles,
  ThumbsUp,
} from "lucide-react";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";
import { processPostContent } from "../utils/meetingLinkUtils";
import MeetingLinkCard from "../components/MeetingLinkCard";
import VerifiedBadge from "../components/VerifiedBadge";

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [recommendedJobs, setRecommendedJobs] = useState([]);
  const [newPost, setNewPost] = useState({ content: "", image: null, video: null });
  const [commentTexts, setCommentTexts] = useState({});
  const [showComments, setShowComments] = useState({});
  const [preview, setPreview] = useState({ imageUrl: "", videoUrl: "" });

  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const { isDarkMode } = useDarkMode();

  useEffect(() => {
    if (!token) return navigate("/");
    api
      .get("/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        if (res.data?.role === "employer") {
          navigate("/employer");
          return;
        }
        setUser(res.data);
      })
      .catch(() => {
        localStorage.removeItem("token");
        navigate("/");
      });
  }, [token, navigate]);

  const fetchPosts = () => {
    api
      .get("/posts", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setPosts(res.data))
      .catch((err) => console.error(err));
  };
  useEffect(() => {
    if (token) fetchPosts();
  }, [token]);

  useEffect(() => {
    api
      .get("/jobs", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setJobs(res.data))
      .catch((err) => console.error(err));
  }, [token]);

  useEffect(() => {
    if (!token || !user) return;
    api
      .get("/jobs/suggestions/for-me", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setRecommendedJobs(res.data || []))
      .catch((err) => console.error("Error fetching recommendations:", err.response?.data || err.message));
  }, [token, user]);

  const handlePostSubmit = async (e) => {
    e.preventDefault();
    if (!newPost.content && !newPost.image && !newPost.video) return;

    const formData = new FormData();
    formData.append("content", newPost.content);
    if (newPost.image) formData.append("image", newPost.image);
    if (newPost.video) formData.append("video", newPost.video);

    try {
      await api.post("/posts", formData, {
        headers: { "Content-Type": "multipart/form-data", Authorization: `Bearer ${token}` },
      });
      setNewPost({ content: "", image: null, video: null });
      if (preview.imageUrl) URL.revokeObjectURL(preview.imageUrl);
      if (preview.videoUrl) URL.revokeObjectURL(preview.videoUrl);
      setPreview({ imageUrl: "", videoUrl: "" });
      fetchPosts();
    } catch (err) {
      console.error("Error posting:", err.response?.data || err.message);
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

  const handleDeletePost = async (postId) => {
    if (!window.confirm("Are you sure you want to delete this post?")) return;
    try {
      await api.delete(`/posts/${postId}`, { headers: { Authorization: `Bearer ${token}` } });
      fetchPosts();
    } catch (err) {
      console.error("Error deleting post:", err.response?.data || err.message);
    }
  };

  const handleLike = async (postId) => {
    try {
      const response = await api.post(`/posts/${postId}/like`, {}, { headers: { Authorization: `Bearer ${token}` } });
      setPosts(posts.map((post) => (post._id === postId ? { ...post, likes: response.data.likes, likesCount: response.data.likesCount } : post)));
    } catch (err) {
      console.error("Error toggling like:", err.response?.data || err.message);
    }
  };

  const handleAddComment = async (postId) => {
    const text = commentTexts[postId];
    if (!text?.trim()) return;
    try {
      const response = await api.post(`/posts/${postId}/comment`, { text }, { headers: { Authorization: `Bearer ${token}` } });
      setPosts(posts.map((post) => (post._id === postId ? { ...post, comments: [...post.comments, response.data.comment] } : post)));
      setCommentTexts({ ...commentTexts, [postId]: "" });
    } catch (err) {
      console.error("Error adding comment:", err.response?.data || err.message);
    }
  };

  const toggleComments = (postId) => {
    setShowComments({ ...showComments, [postId]: !showComments[postId] });
  };

  const handleCommentLike = async (postId, commentId) => {
    try {
      const response = await api.post(`/posts/${postId}/comment/${commentId}/like`, {}, { headers: { Authorization: `Bearer ${token}` } });
      setPosts(
        posts.map((post) =>
          post._id === postId
            ? {
                ...post,
                comments: post.comments.map((comment) => (comment._id === commentId ? { ...comment, likes: response.data.likes } : comment)),
              }
            : post
        )
      );
    } catch (err) {
      console.error("Error toggling comment like:", err.response?.data || err.message);
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    if (!window.confirm("Are you sure you want to delete this comment?")) return;
    try {
      await api.delete(`/posts/${postId}/comment/${commentId}`, { headers: { Authorization: `Bearer ${token}` } });
      setPosts(posts.map((post) => (post._id === postId ? { ...post, comments: post.comments.filter((c) => c._id !== commentId) } : post)));
    } catch (err) {
      console.error("Error deleting comment:", err.response?.data || err.message);
    }
  };

  return (
    <div className={`min-h-screen px-4 py-8 sm:px-6 lg:px-8 ${isDarkMode ? "text-slate-100" : "text-slate-900"}`}>
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="ui-card overflow-hidden p-0">
          <div className="grid gap-6 lg:grid-cols-[1.5fr_0.95fr]">
            <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-500 p-8 text-white sm:p-10">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/90">
                <Sparkles className="h-4 w-4" />
                Personalized feed
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight">Welcome back{user?.username ? `, ${user.username}` : ""}</h1>
              <p className="mt-3 max-w-2xl text-sm text-blue-50 sm:text-base">
                Share updates, follow industry conversations, and keep a pulse on roles that match your profile.
              </p>
            </div>
            <div className="grid gap-4 p-6 sm:p-8">
              <QuickStat label="Posts in feed" value={posts.length} />
              <QuickStat label="Recommended jobs" value={recommendedJobs.length} />
              <QuickStat label="Recent jobs" value={jobs.length} />
            </div>
          </div>
        </section>

        {!user && <p className="text-center text-sm text-slate-500 dark:text-slate-400">Loading your dashboard...</p>}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.85fr)]">
          <div className="space-y-6">
            <section className="ui-card p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">Create a Post</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Share updates, wins, or opportunities with your network.</p>
                </div>
              </div>
              <form onSubmit={handlePostSubmit} className="space-y-4">
                <textarea
                  id="post-content"
                  name="content"
                  value={newPost.content}
                  onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
                  placeholder="What's on your mind?"
                  className="ui-input min-h-[132px]"
                  rows="3"
                  autoComplete="off"
                />
                <div className="flex flex-wrap gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <ImagePlus className="h-4 w-4" />
                    Photo
                    <input id="post-image" name="image" type="file" accept="image/*" onChange={(e) => handleImageChange(e.target.files[0])} className="hidden" />
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-700 hover:bg-violet-100 dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-300">
                    <PlaySquare className="h-4 w-4" />
                    Video
                    <input id="post-video" name="video" type="file" accept="video/*" onChange={(e) => handleVideoChange(e.target.files[0])} className="hidden" />
                  </label>
                </div>
                {(preview.imageUrl || preview.videoUrl) && (
                  <div className="grid gap-3">
                    {preview.imageUrl && (
                      <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800">
                        <img src={preview.imageUrl} alt="Preview" className="max-h-80 w-full object-cover" />
                        <button type="button" onClick={() => clearPreview("image")} className="absolute right-3 top-3 rounded-full bg-slate-950/70 px-3 py-1 text-xs font-semibold text-white">
                          Remove
                        </button>
                      </div>
                    )}
                    {preview.videoUrl && (
                      <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800">
                        <video controls className="max-h-80 w-full bg-black object-cover">
                          <source src={preview.videoUrl} />
                        </video>
                        <button type="button" onClick={() => clearPreview("video")} className="absolute right-3 top-3 rounded-full bg-slate-950/70 px-3 py-1 text-xs font-semibold text-white">
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <button type="submit" className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-blue-700">
                  Publish Post
                </button>
              </form>
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">Recent Posts</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Stay updated with what your network is sharing.</p>
                </div>
              </div>

              {posts.length === 0 ? (
                <div className="ui-card p-10 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    <MessageSquare className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 text-xl font-bold">No posts found</h3>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Your feed will populate here when people begin sharing updates.</p>
                </div>
              ) : (
                posts.map((post) => (
                  <article key={post._id} className="ui-card p-6">
                    {post.postedBy?._id === user?._id && (
                      <div className="mb-3 flex justify-end">
                        <button onClick={() => handleDeletePost(post._id)} className="rounded-full px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                          Delete
                        </button>
                      </div>
                    )}

                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">
                        {post.postedBy?.username?.charAt(0).toUpperCase() || "U"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link to={`/profile/${post.postedBy?._id}`} className="font-semibold hover:text-blue-600 dark:hover:text-blue-300">
                            {post.postedBy?.username || "Unknown User"}
                          </Link>
                          <VerifiedBadge role={post.postedBy?.role} isDarkMode={isDarkMode} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{new Date(post.createdAt).toLocaleString()}</p>
                      </div>
                    </div>

                    {post.content && <div className="mt-4 leading-7 text-slate-700 dark:text-slate-300">{processPostContent(post.content)}</div>}
                    {post.image && <img src={post.image} alt="Post" className="mt-4 max-h-[420px] w-full rounded-3xl object-cover" />}
                    {post.video && (
                      <video controls className="mt-4 max-h-[420px] w-full rounded-3xl bg-black object-cover">
                        <source src={post.video} type="video/mp4" />
                        Your browser does not support video.
                      </video>
                    )}
                    {post.meetingLink && <div className="mt-4"><MeetingLinkCard meetingLink={post.meetingLink} /></div>}

                    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
                      <button
                        onClick={() => handleLike(post._id)}
                        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
                          post.likes?.some((like) => like._id === user?._id)
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        }`}
                      >
                        <ThumbsUp className="h-4 w-4" />
                        {post.likes?.length || 0}
                      </button>

                      <button
                        onClick={() => toggleComments(post._id)}
                        className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        <MessageSquare className="h-4 w-4" />
                        {post.comments?.length || 0}
                      </button>
                    </div>

                    {showComments[post._id] && (
                      <div className="mt-4 rounded-3xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                        <div className="flex flex-col gap-3 sm:flex-row">
                          <input
                            id={`comment-input-${post._id}`}
                            name="comment"
                            type="text"
                            placeholder="Write a comment..."
                            value={commentTexts[post._id] || ""}
                            onChange={(e) => setCommentTexts({ ...commentTexts, [post._id]: e.target.value })}
                            onKeyPress={(e) => e.key === "Enter" && handleAddComment(post._id)}
                            className="ui-input flex-1"
                            autoComplete="off"
                          />
                          <button onClick={() => handleAddComment(post._id)} className="rounded-2xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700">
                            Post
                          </button>
                        </div>

                        <div className="mt-4 space-y-3">
                          {post.comments?.map((comment) => (
                            <div key={comment._id} className="rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-950/60">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                                  {comment.user?.username}
                                  <VerifiedBadge role={comment.user?.role} isDarkMode={isDarkMode} />
                                </div>
                                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                                  <span>{new Date(comment.createdAt).toLocaleString()}</span>
                                  {(comment.user?._id === user?._id || post.postedBy?._id === user?._id) && (
                                    <button onClick={() => handleDeleteComment(post._id, comment._id)} className="font-semibold text-rose-600">
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{comment.text}</p>

                              <button
                                onClick={() => handleCommentLike(post._id, comment._id)}
                                className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                                  comment.likes?.some((like) => like._id === user?._id || like === user?._id)
                                    ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                                    : "bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                }`}
                              >
                                <ThumbsUp className="h-3.5 w-3.5" />
                                {comment.likes?.length || 0}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                ))
              )}
            </section>
          </div>

          <aside className="space-y-6">
            {recommendedJobs.length > 0 && (
              <JobListCard title="Recommended For You" description="Roles aligned to your profile and recent activity." jobs={recommendedJobs} isDarkMode={isDarkMode} />
            )}
            <JobListCard title="Recent Jobs" description="Fresh opportunities across the platform." jobs={jobs} isDarkMode={isDarkMode} />
          </aside>
        </div>
      </div>
    </div>
  );
}

function QuickStat({ label, value }) {
  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white/80 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/60">
      <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{label}</div>
      <div className="mt-3 text-3xl font-extrabold tracking-tight">{value}</div>
    </div>
  );
}

function JobListCard({ title, description, jobs, isDarkMode }) {
  return (
    <section className="ui-card p-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
          <Briefcase className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{description}</p>
        </div>
      </div>

      {jobs.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-700">
          <p className="text-sm text-slate-500 dark:text-slate-400">No jobs found right now.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.slice(0, 5).map((job) => (
            <article key={job._id} className="rounded-3xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold">{job.title}</h3>
                  <p className={`mt-1 text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>{job.company}</p>
                </div>
                <Link to={`/jobs/${job._id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-300 dark:hover:text-blue-200">
                  View
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
              <div className={`mt-3 flex flex-wrap items-center gap-4 text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {job.location}
                </span>
                <span className="inline-flex items-center gap-2">
                  Posted by {job.postedBy?.username}
                  <VerifiedBadge role={job.postedBy?.role} isDarkMode={isDarkMode} />
                </span>
              </div>
            </article>
          ))}
          {jobs.length > 5 && (
            <Link to="/jobs" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-300 dark:hover:text-blue-200">
              Browse all jobs
              <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
