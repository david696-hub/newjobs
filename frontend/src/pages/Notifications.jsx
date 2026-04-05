import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";

const FILTERS = [
  { value: "all", label: "All alerts" },
  { value: "unread", label: "Unread" },
  { value: "role_request", label: "Role requests" },
  { value: "flagged_content", label: "Flagged content" },
  { value: "job_application", label: "Job applications" },
  { value: "shortlist", label: "Shortlists" },
  { value: "interview_response", label: "Interview responses" },
  { value: "system", label: "System" },
];

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("all");

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await api.get("/notifications");
      setNotifications(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Error fetching notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const filteredNotifications = useMemo(() => {
    if (activeFilter === "all") return notifications;
    if (activeFilter === "unread") return notifications.filter((notification) => !notification.read);
    return notifications.filter((notification) => notification.type === activeFilter);
  }, [activeFilter, notifications]);

  const unreadCount = notifications.filter((notification) => !notification.read).length;

  const handleMarkAsRead = async (notificationId) => {
    try {
      await api.put(`/notifications/${notificationId}/read`);
      setNotifications((prev) =>
        prev.map((notification) =>
          notification._id === notificationId ? { ...notification, read: true } : notification
        )
      );
    } catch (err) {
      console.error("Failed to mark notification as read", err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.put("/notifications/mark-all-read");
      setNotifications((prev) => prev.map((notification) => ({ ...notification, read: true })));
    } catch (err) {
      console.error("Failed to mark all notifications as read", err);
    }
  };

  if (loading) {
    return <div className="p-6 text-center text-slate-500 dark:text-slate-400">Loading notifications...</div>;
  }

  return (
    <div className={`mx-auto max-w-5xl p-6 ${isDarkMode ? "text-slate-100" : "text-slate-900"}`}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review alerts, moderation signals, and request activity in one place.
          </p>
        </div>
        <button onClick={handleMarkAllAsRead} className="rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
          Mark all as read
        </button>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            onClick={() => setActiveFilter(filter.value)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              activeFilter === filter.value
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <SummaryCard title="All alerts" value={notifications.length} />
        <SummaryCard title="Unread" value={unreadCount} />
        <SummaryCard title="Role requests" value={notifications.filter((notification) => notification.type === "role_request").length} />
      </div>

      {filteredNotifications.length === 0 ? (
        <div className="ui-card p-8 text-center text-slate-500 dark:text-slate-400">No alerts match this filter yet.</div>
      ) : (
        <div className="space-y-4">
          {filteredNotifications.map((notification) => (
            <div
              key={notification._id}
              className={`rounded-3xl border p-5 shadow-sm ${
                notification.read
                  ? "border-slate-200/80 bg-white/80 dark:border-slate-800 dark:bg-slate-950/60"
                  : "border-blue-200 bg-blue-50/80 dark:border-blue-500/30 dark:bg-blue-500/10"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{notification.message}</span>
                    {!notification.read && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">New</span>}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {formatNotificationType(notification.type)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{new Date(notification.createdAt).toLocaleString()}</p>
                  {(notification.sender?.username || notification.job?.title) && (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {notification.sender?.username ? `From: ${notification.sender.username}` : ""}
                      {notification.sender?.username && notification.job?.title ? " - " : ""}
                      {notification.job?.title ? `Job: ${notification.job.title}` : ""}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!notification.read && (
                    <button
                      onClick={() => handleMarkAsRead(notification._id)}
                      className="rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Mark read
                    </button>
                  )}
                  {notification.link && (
                    <button
                      onClick={async () => {
                        if (!notification.read) {
                          await handleMarkAsRead(notification._id);
                        }
                        navigate(notification.link);
                      }}
                      className="rounded-2xl bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                      Open
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, value }) {
  return (
    <div className="ui-card p-4">
      <div className="text-sm text-slate-500 dark:text-slate-400">{title}</div>
      <div className="mt-1 text-3xl font-semibold">{value}</div>
    </div>
  );
}

function formatNotificationType(type) {
  switch (type) {
    case "role_request":
      return "Role request";
    case "flagged_content":
      return "Flagged content";
    case "job_application":
      return "Job application";
    case "system":
      return "System";
    case "shortlist":
      return "Shortlist";
    case "interview_response":
      return "Interview response";
    default:
      return "General";
  }
}
