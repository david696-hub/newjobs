import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";

export default function NotificationBell({ adminOnly = false, className = "" }) {
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const wrapperRef = useRef(null);

  const visibleNotifications = adminOnly
    ? notifications.filter((notification) =>
        ["role_request", "flagged_content", "system"].includes(notification.type || "general")
      )
    : notifications;

  const unreadCount = visibleNotifications.filter((notification) => !notification.read).length;

  const fetchNotifications = async () => {
    try {
      const res = await api.get("/notifications");
      setNotifications(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch notifications", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [adminOnly]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleOpen = () => {
    setOpen((prev) => !prev);
    if (!open) {
      fetchNotifications();
    }
  };

  const markAsRead = async (notificationId) => {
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

  const markAllAsRead = async () => {
    try {
      await api.put("/notifications/mark-all-read");
      setNotifications((prev) => prev.map((notification) => ({ ...notification, read: true })));
    } catch (err) {
      console.error("Failed to mark all notifications as read", err);
    }
  };

  const handleNavigate = async (notification) => {
    if (!notification.read) {
      await markAsRead(notification._id);
    }
    setOpen(false);
    navigate(notification.link || "/notifications");
  };

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <button
        onClick={handleOpen}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900/80 dark:hover:bg-slate-800"
        title={adminOnly ? "Admin alerts" : "Notifications"}
      >
        <Bell className="h-5 w-5 text-slate-700 dark:text-slate-200" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 z-50 mt-3 w-96 max-w-[90vw] rounded-3xl border border-slate-200/80 bg-white/95 shadow-2xl backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/95"
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-slate-700/80">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">{adminOnly ? "Admin Alerts" : "Notifications"}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {unreadCount} unread
              </p>
            </div>
            <button
              onClick={markAllAsRead}
              className="text-sm font-semibold text-blue-500 hover:text-blue-600"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">Loading notifications...</div>
            ) : visibleNotifications.length === 0 ? (
              <div className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">No notifications yet.</div>
            ) : (
              visibleNotifications.slice(0, 6).map((notification) => (
                <button
                  key={notification._id}
                  onClick={() => handleNavigate(notification)}
                  className={`w-full border-b border-slate-200/70 px-5 py-4 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/70 ${
                    notification.read ? "opacity-75" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{notification.message}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {formatNotificationType(notification.type)} -{" "}
                        {new Date(notification.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {!notification.read && (
                      <span className="mt-1 h-2.5 w-2.5 rounded-full bg-blue-500 flex-shrink-0" />
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200/80 px-5 py-4 dark:border-slate-700/80">
            <button
              onClick={() => {
                setOpen(false);
                navigate("/notifications");
              }}
              className="text-sm font-semibold text-blue-500 hover:text-blue-600"
            >
              View all alerts
            </button>
            {adminOnly && (
              <button
                onClick={() => {
                  setOpen(false);
                  navigate("/admin");
                }}
                className="text-sm font-semibold text-blue-500 hover:text-blue-600"
              >
                Open dashboard
              </button>
            )}
          </div>
        </div>
      )}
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
