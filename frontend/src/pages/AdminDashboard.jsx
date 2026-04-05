import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";
import VerifiedBadge from "../components/VerifiedBadge";

const initialListState = { items: [], total: 0, page: 1, pages: 1 };
const widgetStorageKey = "admin-dashboard-widgets";
const filterStorageKey = "admin-dashboard-filters";

const defaultWidgets = {
  statsOverview: true,
  roleRequestStats: true,
  pendingRoleRequests: true,
  users: true,
  jobs: true,
  posts: true,
};

const defaultSavedFilters = {
  users: [],
  jobs: [],
  posts: [],
};

const widgetLabels = {
  statsOverview: "Platform stats",
  roleRequestStats: "Role request stats",
  pendingRoleRequests: "Pending role request preview",
  users: "Users table",
  jobs: "Jobs table",
  posts: "Posts table",
};

export default function AdminDashboard() {
  const { isDarkMode } = useDarkMode();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [roleRequestStats, setRoleRequestStats] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [actionLoading, setActionLoading] = useState("");
  const [message, setMessage] = useState(null);
  const [showCustomization, setShowCustomization] = useState(false);

  const [widgets, setWidgets] = useState(() => {
    try {
      const saved = localStorage.getItem(widgetStorageKey);
      return saved ? { ...defaultWidgets, ...JSON.parse(saved) } : defaultWidgets;
    } catch {
      return defaultWidgets;
    }
  });

  const [savedFilters, setSavedFilters] = useState(() => {
    try {
      const saved = localStorage.getItem(filterStorageKey);
      return saved ? { ...defaultSavedFilters, ...JSON.parse(saved) } : defaultSavedFilters;
    } catch {
      return defaultSavedFilters;
    }
  });

  const [users, setUsers] = useState(initialListState);
  const [jobs, setJobs] = useState(initialListState);
  const [posts, setPosts] = useState(initialListState);

  const [userSearchInput, setUserSearchInput] = useState("");
  const [jobSearchInput, setJobSearchInput] = useState("");
  const [postSearchInput, setPostSearchInput] = useState("");

  const [userQuery, setUserQuery] = useState("");
  const [jobQuery, setJobQuery] = useState("");
  const [postQuery, setPostQuery] = useState("");
  const [jobStatus, setJobStatus] = useState("");

  const cardCls = useMemo(
    () =>
      `p-4 rounded shadow ${isDarkMode ? "bg-gray-800 text-gray-200" : "bg-white text-gray-900"}`,
    [isDarkMode]
  );

  const buttonBase =
    "px-3 py-1.5 rounded text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";
  const inputCls = `rounded border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
    isDarkMode
      ? "bg-gray-900 border-gray-700 text-gray-200 placeholder-gray-400"
      : "bg-white border-gray-300 text-gray-900 placeholder-gray-500"
  }`;
  const secondaryButtonCls = `${buttonBase} ${
    isDarkMode
      ? "bg-gray-700 hover:bg-gray-600 text-gray-100"
      : "bg-gray-200 hover:bg-gray-300 text-gray-900"
  }`;
  const primaryButtonCls = `${buttonBase} bg-blue-600 hover:bg-blue-700 text-white`;

  const setFeedback = (type, text) => setMessage({ type, text });

  useEffect(() => {
    localStorage.setItem(widgetStorageKey, JSON.stringify(widgets));
  }, [widgets]);

  useEffect(() => {
    localStorage.setItem(filterStorageKey, JSON.stringify(savedFilters));
  }, [savedFilters]);

  const fetchStats = async () => {
    const res = await api.get("/admin/stats");
    setStats(res.data);
  };

  const fetchUsers = async (page = users.page, search = userQuery) => {
    const res = await api.get("/admin/users", {
      params: { page, limit: 10, search: search || undefined },
    });
    setUsers(res.data);
  };

  const fetchJobs = async (page = jobs.page, search = jobQuery, status = jobStatus) => {
    const res = await api.get("/admin/jobs", {
      params: {
        page,
        limit: 10,
        search: search || undefined,
        status: status || undefined,
      },
    });
    setJobs(res.data);
  };

  const fetchPosts = async (page = posts.page, search = postQuery) => {
    const res = await api.get("/admin/posts", {
      params: { page, limit: 10, search: search || undefined },
    });
    setPosts(res.data);
  };

  const fetchRoleData = async () => {
    const [pendingRes, statsRes] = await Promise.all([
      api.get("/role-requests/pending"),
      api.get("/role-requests/stats"),
    ]);
    setPendingRequests(pendingRes.data?.requests || []);
    setRoleRequestStats(statsRes.data);
  };

  useEffect(() => {
    const role = localStorage.getItem("role");
    if (role !== "admin") {
      navigate("/dashboard");
      return;
    }

    const load = async () => {
      try {
        await Promise.all([
          fetchStats(),
          fetchUsers(1, ""),
          fetchJobs(1, "", ""),
          fetchPosts(1, ""),
          fetchRoleData(),
        ]);
      } catch (err) {
        if (err.response?.status === 403) {
          alert("Admin access required");
          navigate("/dashboard");
          return;
        }
        setFeedback("error", err.response?.data?.message || "Failed to load admin dashboard");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [navigate]);

  const handleApproveRequest = async (requestId) => {
    setActionLoading(`request-approve-${requestId}`);
    setMessage(null);
    try {
      await api.patch(`/role-requests/${requestId}/approve`);
      setPendingRequests((prev) => prev.filter((request) => request._id !== requestId));
      setRoleRequestStats((prev) => {
        if (!prev?.stats) return prev;
        return {
          ...prev,
          stats: {
            ...prev.stats,
            pending: Math.max(0, (prev.stats.pending || 0) - 1),
            approved: (prev.stats.approved || 0) + 1,
          },
        };
      });
      setFeedback("success", "Role request approved.");
      await fetchUsers(1, userQuery);
    } catch (err) {
      console.error("Approve request failed", err);
      setFeedback("error", err.response?.data?.message || "Failed to approve request");
    } finally {
      setActionLoading("");
    }
  };

  const handleRejectRequest = async (requestId) => {
    const reason = window.prompt("Enter rejection reason:");
    if (reason === null) return;
    if (!reason.trim()) {
      setFeedback("error", "Rejection reason is required.");
      return;
    }

    setActionLoading(`request-reject-${requestId}`);
    setMessage(null);
    try {
      await api.patch(`/role-requests/${requestId}/reject`, {
        rejectionReason: reason.trim(),
      });
      setPendingRequests((prev) => prev.filter((request) => request._id !== requestId));
      setRoleRequestStats((prev) => {
        if (!prev?.stats) return prev;
        return {
          ...prev,
          stats: {
            ...prev.stats,
            pending: Math.max(0, (prev.stats.pending || 0) - 1),
            rejected: (prev.stats.rejected || 0) + 1,
          },
        };
      });
      setFeedback("success", "Role request rejected.");
    } catch (err) {
      console.error("Reject request failed", err);
      setFeedback("error", err.response?.data?.message || "Failed to reject request");
    } finally {
      setActionLoading("");
    }
  };

  const handleUserRoleChange = async (user) => {
    const nextRole = user.role === "admin" ? "user" : "admin";
    const confirmed = window.confirm(
      `Change ${user.username}'s role from ${user.role || "user"} to ${nextRole}?`
    );
    if (!confirmed) return;

    setActionLoading(`user-role-${user._id}`);
    setMessage(null);
    try {
      await api.put(`/admin/users/${user._id}/role`, { role: nextRole });
      await Promise.all([fetchUsers(), fetchStats()]);
      setFeedback("success", `${user.username} is now ${nextRole}.`);
    } catch (err) {
      console.error("Role update failed", err);
      setFeedback("error", err.response?.data?.message || "Failed to update user role");
    } finally {
      setActionLoading("");
    }
  };

  const handleDeleteUser = async (user) => {
    const confirmed = window.confirm(`Delete user ${user.username}? This cannot be undone.`);
    if (!confirmed) return;

    setActionLoading(`user-delete-${user._id}`);
    setMessage(null);
    try {
      await api.delete(`/admin/users/${user._id}`);
      const nextPage = users.items.length === 1 && users.page > 1 ? users.page - 1 : users.page;
      await Promise.all([fetchUsers(nextPage), fetchStats()]);
      setFeedback("success", `${user.username} was deleted.`);
    } catch (err) {
      console.error("Delete user failed", err);
      setFeedback("error", err.response?.data?.message || "Failed to delete user");
    } finally {
      setActionLoading("");
    }
  };

  const handleJobStatusChange = async (job, status) => {
    if (job.status === status) return;

    setActionLoading(`job-status-${job._id}`);
    setMessage(null);
    try {
      await api.put(`/admin/jobs/${job._id}/status`, { status });
      await Promise.all([fetchJobs(), fetchStats()]);
      setFeedback("success", `Job status updated to ${status}.`);
    } catch (err) {
      console.error("Job status update failed", err);
      setFeedback("error", err.response?.data?.message || "Failed to update job status");
    } finally {
      setActionLoading("");
    }
  };

  const handleDeleteJob = async (job) => {
    const confirmed = window.confirm(`Delete job "${job.title}" at ${job.company}?`);
    if (!confirmed) return;

    setActionLoading(`job-delete-${job._id}`);
    setMessage(null);
    try {
      await api.delete(`/admin/jobs/${job._id}`);
      const nextPage = jobs.items.length === 1 && jobs.page > 1 ? jobs.page - 1 : jobs.page;
      await Promise.all([fetchJobs(nextPage), fetchStats()]);
      setFeedback("success", "Job deleted.");
    } catch (err) {
      console.error("Delete job failed", err);
      setFeedback("error", err.response?.data?.message || "Failed to delete job");
    } finally {
      setActionLoading("");
    }
  };

  const handleDeletePost = async (post) => {
    const snippet = post.content?.slice(0, 60) || "this post";
    const confirmed = window.confirm(`Delete post "${snippet}"?`);
    if (!confirmed) return;

    setActionLoading(`post-delete-${post._id}`);
    setMessage(null);
    try {
      await api.delete(`/admin/posts/${post._id}`);
      const nextPage = posts.items.length === 1 && posts.page > 1 ? posts.page - 1 : posts.page;
      await Promise.all([fetchPosts(nextPage), fetchStats()]);
      setFeedback("success", "Post deleted.");
    } catch (err) {
      console.error("Delete post failed", err);
      setFeedback("error", err.response?.data?.message || "Failed to delete post");
    } finally {
      setActionLoading("");
    }
  };

  const handleUserSearch = async (event) => {
    event.preventDefault();
    const value = userSearchInput.trim();
    setMessage(null);
    setUserQuery(value);
    await fetchUsers(1, value);
  };

  const handleJobSearch = async (event) => {
    event.preventDefault();
    const value = jobSearchInput.trim();
    setMessage(null);
    setJobQuery(value);
    await fetchJobs(1, value, jobStatus);
  };

  const handlePostSearch = async (event) => {
    event.preventDefault();
    const value = postSearchInput.trim();
    setMessage(null);
    setPostQuery(value);
    await fetchPosts(1, value);
  };

  const handleJobStatusFilterChange = async (nextStatus) => {
    setJobStatus(nextStatus);
    setMessage(null);
    await fetchJobs(1, jobQuery, nextStatus);
  };

  const saveCurrentFilter = (section) => {
    const name = window.prompt(`Name this ${section} filter preset:`);
    if (!name?.trim()) return;

    const filterBySection = {
      users: { search: userSearchInput.trim() },
      jobs: { search: jobSearchInput.trim(), status: jobStatus },
      posts: { search: postSearchInput.trim() },
    };

    setSavedFilters((prev) => ({
      ...prev,
      [section]: [
        ...(prev[section] || []).filter((preset) => preset.name !== name.trim()),
        { name: name.trim(), ...filterBySection[section] },
      ],
    }));
    setFeedback("success", `Saved ${section} filter "${name.trim()}".`);
  };

  const applySavedFilter = async (section, name) => {
    const preset = (savedFilters[section] || []).find((entry) => entry.name === name);
    if (!preset) return;

    if (section === "users") {
      setUserSearchInput(preset.search || "");
      setUserQuery(preset.search || "");
      await fetchUsers(1, preset.search || "");
    }

    if (section === "jobs") {
      setJobSearchInput(preset.search || "");
      setJobQuery(preset.search || "");
      setJobStatus(preset.status || "");
      await fetchJobs(1, preset.search || "", preset.status || "");
    }

    if (section === "posts") {
      setPostSearchInput(preset.search || "");
      setPostQuery(preset.search || "");
      await fetchPosts(1, preset.search || "");
    }

    setFeedback("success", `Applied ${section} filter "${name}".`);
  };

  const refreshDashboard = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await Promise.all([fetchStats(), fetchUsers(), fetchJobs(), fetchPosts(), fetchRoleData()]);
    } catch (err) {
      setFeedback("error", err.response?.data?.message || "Failed to refresh dashboard");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div
        className={`p-6 ${isDarkMode ? "bg-gray-900 text-gray-200" : "bg-gray-100 text-gray-900"}`}
      >
        <h1 className="text-2xl font-bold mb-4">Admin Dashboard</h1>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div
      className={`p-6 min-h-screen ${isDarkMode ? "bg-gray-900 text-gray-200" : "bg-gray-100 text-gray-900"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className={`text-sm mt-1 ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
            Manage users, jobs, posts, alerts, and request workflows from one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => navigate("/notifications")} className={secondaryButtonCls}>
            All Alerts
          </button>
          <button
            onClick={() => setShowCustomization((prev) => !prev)}
            className={secondaryButtonCls}
          >
            Customize Widgets
          </button>
          <button onClick={refreshDashboard} className={primaryButtonCls}>
            Refresh
          </button>
        </div>
      </div>

      {showCustomization && (
        <section className={`${cardCls} mb-6`}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-semibold">Dashboard Customization</h2>
              <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
                Toggle which widgets and sections appear on your dashboard.
              </p>
            </div>
            <button onClick={() => setWidgets(defaultWidgets)} className={secondaryButtonCls}>
              Reset Defaults
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(widgetLabels).map(([key, label]) => (
              <label
                key={key}
                className={`flex items-center justify-between rounded-lg px-4 py-3 border ${
                  isDarkMode ? "border-gray-700 bg-gray-900" : "border-gray-200 bg-gray-50"
                }`}
              >
                <span className="text-sm font-medium">{label}</span>
                <input
                  type="checkbox"
                  checked={widgets[key]}
                  onChange={() =>
                    setWidgets((prev) => ({
                      ...prev,
                      [key]: !prev[key],
                    }))
                  }
                />
              </label>
            ))}
          </div>
        </section>
      )}

      {message && (
        <div
          className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
            message.type === "success"
              ? isDarkMode
                ? "bg-green-900/50 text-green-200 border-green-700"
                : "bg-green-50 text-green-800 border-green-200"
              : isDarkMode
              ? "bg-red-900/50 text-red-200 border-red-700"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {widgets.statsOverview && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-8">
          <div className={cardCls}>
            <div className="text-sm opacity-70">Total Users</div>
            <div className="text-3xl font-semibold">{stats?.counts?.users ?? "-"}</div>
          </div>
          <div className={cardCls}>
            <div className="text-sm opacity-70">Total Jobs</div>
            <div className="text-3xl font-semibold">{stats?.counts?.jobs ?? "-"}</div>
          </div>
          <div className={cardCls}>
            <div className="text-sm opacity-70">Active Jobs</div>
            <div className="text-3xl font-semibold">{stats?.counts?.activeJobs ?? "-"}</div>
          </div>
          <div className={cardCls}>
            <div className="text-sm opacity-70">Closed Jobs</div>
            <div className="text-3xl font-semibold">{stats?.counts?.closedJobs ?? "-"}</div>
          </div>
          <div className={cardCls}>
            <div className="text-sm opacity-70">Total Posts</div>
            <div className="text-3xl font-semibold">{stats?.counts?.posts ?? "-"}</div>
          </div>
        </div>
      )}

      {widgets.roleRequestStats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className={`${cardCls} border-l-4 border-yellow-500`}>
            <div className="text-sm opacity-70">Pending Requests</div>
            <div className="text-3xl font-semibold">{roleRequestStats?.stats?.pending ?? 0}</div>
          </div>
          <div className={`${cardCls} border-l-4 border-green-500`}>
            <div className="text-sm opacity-70">Approved</div>
            <div className="text-3xl font-semibold">{roleRequestStats?.stats?.approved ?? 0}</div>
          </div>
          <div className={`${cardCls} border-l-4 border-red-500`}>
            <div className="text-sm opacity-70">Rejected</div>
            <div className="text-3xl font-semibold">{roleRequestStats?.stats?.rejected ?? 0}</div>
          </div>
          <div className={`${cardCls} border-l-4 border-blue-500`}>
            <div className="text-sm opacity-70">Total Requests</div>
            <div className="text-3xl font-semibold">{roleRequestStats?.stats?.total ?? 0}</div>
          </div>
        </div>
      )}

      {widgets.pendingRoleRequests && pendingRequests.length > 0 && (
        <section className={`${cardCls} mb-6 border-l-4 border-yellow-500`}>
          <div className="flex items-center justify-between mb-3 gap-3">
            <h2 className="text-xl font-semibold">Pending Role Requests ({pendingRequests.length})</h2>
            <button onClick={() => navigate("/admin/role-requests")} className={primaryButtonCls}>
              Manage All
            </button>
          </div>
          <div className="overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-600/30">
                  <th className="py-2 pr-4">User</th>
                  <th className="py-2 pr-4">Requested Role</th>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Reason</th>
                  <th className="py-2 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingRequests.slice(0, 5).map((request) => {
                  const approveLoading = actionLoading === `request-approve-${request._id}`;
                  const rejectLoading = actionLoading === `request-reject-${request._id}`;

                  return (
                    <tr key={request._id} className="border-b border-gray-600/10">
                      <td className="py-2 pr-4 flex items-center space-x-2">
                        <img
                          src={request.user.profilePicture || "/default-profile.png"}
                          alt={request.user.username}
                          className="w-6 h-6 rounded-full object-cover"
                        />
                        <span className="flex flex-wrap items-center gap-2">
                          {request.user.username}
                          <VerifiedBadge role={request.user.role} isDarkMode={isDarkMode} />
                        </span>
                      </td>
                      <td className="py-2 pr-4 capitalize">{request.requestedRole}</td>
                      <td className="py-2 pr-4">{new Date(request.createdAt).toLocaleDateString()}</td>
                      <td className="py-2 pr-4 max-w-xs truncate">{request.reason || "-"}</td>
                      <td className="py-2 pr-4">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleApproveRequest(request._id)}
                            disabled={approveLoading || rejectLoading}
                            className={`${buttonBase} bg-green-600 hover:bg-green-700 text-white`}
                          >
                            {approveLoading ? "Approving..." : "Approve"}
                          </button>
                          <button
                            onClick={() => handleRejectRequest(request._id)}
                            disabled={approveLoading || rejectLoading}
                            className={`${buttonBase} bg-red-600 hover:bg-red-700 text-white`}
                          >
                            {rejectLoading ? "Rejecting..." : "Reject"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {widgets.users && (
        <section className={`${cardCls} mb-6`}>
          <SectionToolbar
            title="Users"
            savedOptions={savedFilters.users}
            onApplySavedFilter={(name) => applySavedFilter("users", name)}
            onSaveCurrentFilter={() => saveCurrentFilter("users")}
            isDarkMode={isDarkMode}
            secondaryButtonCls={secondaryButtonCls}
          >
            <form onSubmit={handleUserSearch} className="flex flex-wrap gap-2">
              <input
                value={userSearchInput}
                onChange={(event) => setUserSearchInput(event.target.value)}
                placeholder="Search username or email"
                className={`${inputCls} min-w-[220px]`}
              />
              <button type="submit" className={primaryButtonCls}>
                Search
              </button>
            </form>
          </SectionToolbar>
          <div className="overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-600/30">
                  <th className="py-2 pr-4">Username</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Joined</th>
                  <th className="py-2 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.items.map((user) => {
                  const roleLoading = actionLoading === `user-role-${user._id}`;
                  const deleteLoading = actionLoading === `user-delete-${user._id}`;

                  return (
                    <tr key={user._id} className="border-b border-gray-600/10">
                      <td className="py-2 pr-4">
                        <span className="flex flex-wrap items-center gap-2">
                          {user.username}
                          <VerifiedBadge role={user.role} isDarkMode={isDarkMode} />
                        </span>
                      </td>
                      <td className="py-2 pr-4">{user.email}</td>
                      <td className="py-2 pr-4 capitalize">{user.role || "user"}</td>
                      <td className="py-2 pr-4">{new Date(user.createdAt).toLocaleDateString()}</td>
                      <td className="py-2 pr-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => handleUserRoleChange(user)}
                            disabled={roleLoading || deleteLoading}
                            className={`${buttonBase} bg-amber-500 hover:bg-amber-600 text-white`}
                          >
                            {roleLoading
                              ? "Saving..."
                              : user.role === "admin"
                              ? "Set as User"
                              : "Set as Admin"}
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user)}
                            disabled={roleLoading || deleteLoading}
                            className={`${buttonBase} bg-red-600 hover:bg-red-700 text-white`}
                          >
                            {deleteLoading ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {users.items.length === 0 && (
                  <tr>
                    <td colSpan="5" className="py-6 text-center opacity-70">
                      No users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={users.page}
            pages={users.pages}
            onPrev={() => fetchUsers(users.page - 1)}
            onNext={() => fetchUsers(users.page + 1)}
            buttonClassName={secondaryButtonCls}
          />
        </section>
      )}

      {widgets.jobs && (
        <section className={`${cardCls} mb-6`}>
          <SectionToolbar
            title="Jobs"
            savedOptions={savedFilters.jobs}
            onApplySavedFilter={(name) => applySavedFilter("jobs", name)}
            onSaveCurrentFilter={() => saveCurrentFilter("jobs")}
            isDarkMode={isDarkMode}
            secondaryButtonCls={secondaryButtonCls}
          >
            <form onSubmit={handleJobSearch} className="flex flex-wrap gap-2">
              <input
                value={jobSearchInput}
                onChange={(event) => setJobSearchInput(event.target.value)}
                placeholder="Search title, company, or location"
                className={`${inputCls} min-w-[220px]`}
              />
              <select
                value={jobStatus}
                onChange={(event) => handleJobStatusFilterChange(event.target.value)}
                className={inputCls}
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="closed">Closed</option>
                <option value="draft">Draft</option>
              </select>
              <button type="submit" className={primaryButtonCls}>
                Search
              </button>
            </form>
          </SectionToolbar>
          <div className="overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-600/30">
                  <th className="py-2 pr-4">Title</th>
                  <th className="py-2 pr-4">Company</th>
                  <th className="py-2 pr-4">Location</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Posted</th>
                  <th className="py-2 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.items.map((job) => {
                  const statusLoading = actionLoading === `job-status-${job._id}`;
                  const deleteLoading = actionLoading === `job-delete-${job._id}`;

                  return (
                    <tr key={job._id} className="border-b border-gray-600/10">
                      <td className="py-2 pr-4">{job.title}</td>
                      <td className="py-2 pr-4">{job.company}</td>
                      <td className="py-2 pr-4">{job.location}</td>
                      <td className="py-2 pr-4">
                        <select
                          value={job.status}
                          onChange={(event) => handleJobStatusChange(job, event.target.value)}
                          disabled={statusLoading || deleteLoading}
                          className={inputCls}
                        >
                          <option value="active">active</option>
                          <option value="closed">closed</option>
                          <option value="draft">draft</option>
                        </select>
                      </td>
                      <td className="py-2 pr-4">{new Date(job.createdAt).toLocaleDateString()}</td>
                      <td className="py-2 pr-4">
                        <button
                          onClick={() => handleDeleteJob(job)}
                          disabled={statusLoading || deleteLoading}
                          className={`${buttonBase} bg-red-600 hover:bg-red-700 text-white`}
                        >
                          {deleteLoading ? "Deleting..." : "Delete"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {jobs.items.length === 0 && (
                  <tr>
                    <td colSpan="6" className="py-6 text-center opacity-70">
                      No jobs found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={jobs.page}
            pages={jobs.pages}
            onPrev={() => fetchJobs(jobs.page - 1)}
            onNext={() => fetchJobs(jobs.page + 1)}
            buttonClassName={secondaryButtonCls}
          />
        </section>
      )}

      {widgets.posts && (
        <section className={cardCls}>
          <SectionToolbar
            title="Posts"
            savedOptions={savedFilters.posts}
            onApplySavedFilter={(name) => applySavedFilter("posts", name)}
            onSaveCurrentFilter={() => saveCurrentFilter("posts")}
            isDarkMode={isDarkMode}
            secondaryButtonCls={secondaryButtonCls}
          >
            <form onSubmit={handlePostSearch} className="flex flex-wrap gap-2">
              <input
                value={postSearchInput}
                onChange={(event) => setPostSearchInput(event.target.value)}
                placeholder="Search post content"
                className={`${inputCls} min-w-[220px]`}
              />
              <button type="submit" className={primaryButtonCls}>
                Search
              </button>
            </form>
          </SectionToolbar>
          <div className="overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-600/30">
                  <th className="py-2 pr-4">Content</th>
                  <th className="py-2 pr-4">Author</th>
                  <th className="py-2 pr-4">Created</th>
                  <th className="py-2 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {posts.items.map((post) => {
                  const deleteLoading = actionLoading === `post-delete-${post._id}`;

                  return (
                    <tr key={post._id} className="border-b border-gray-600/10">
                      <td className="py-2 pr-4 max-w-xl truncate">{post.content}</td>
                      <td className="py-2 pr-4">
                        <span className="flex flex-wrap items-center gap-2">
                          {post.postedBy?.username || "-"}
                          <VerifiedBadge role={post.postedBy?.role} isDarkMode={isDarkMode} />
                        </span>
                      </td>
                      <td className="py-2 pr-4">{new Date(post.createdAt).toLocaleDateString()}</td>
                      <td className="py-2 pr-4">
                        <button
                          onClick={() => handleDeletePost(post)}
                          disabled={deleteLoading}
                          className={`${buttonBase} bg-red-600 hover:bg-red-700 text-white`}
                        >
                          {deleteLoading ? "Deleting..." : "Delete"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {posts.items.length === 0 && (
                  <tr>
                    <td colSpan="4" className="py-6 text-center opacity-70">
                      No posts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={posts.page}
            pages={posts.pages}
            onPrev={() => fetchPosts(posts.page - 1)}
            onNext={() => fetchPosts(posts.page + 1)}
            buttonClassName={secondaryButtonCls}
          />
        </section>
      )}
    </div>
  );
}

function SectionToolbar({
  title,
  children,
  savedOptions,
  onApplySavedFilter,
  onSaveCurrentFilter,
  isDarkMode,
  secondaryButtonCls,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <select
          defaultValue=""
          onChange={(event) => {
            if (event.target.value) {
              onApplySavedFilter(event.target.value);
              event.target.value = "";
            }
          }}
          className={`rounded border px-3 py-2 text-sm ${
            isDarkMode
              ? "bg-gray-900 border-gray-700 text-gray-200"
              : "bg-white border-gray-300 text-gray-900"
          }`}
        >
          <option value="">Saved filters</option>
          {savedOptions.map((option) => (
            <option key={option.name} value={option.name}>
              {option.name}
            </option>
          ))}
        </select>
        <button onClick={onSaveCurrentFilter} className={secondaryButtonCls}>
          Save Filter
        </button>
      </div>
    </div>
  );
}

function Pagination({ page, pages, onPrev, onNext, buttonClassName }) {
  if (!pages || pages <= 1) return null;

  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-sm">
      <button onClick={onPrev} disabled={page <= 1} className={buttonClassName}>
        Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button onClick={onNext} disabled={page >= pages} className={buttonClassName}>
        Next
      </button>
    </div>
  );
}
