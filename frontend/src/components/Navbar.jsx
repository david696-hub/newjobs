import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Plus,
  MessageCircle,
  Users,
  Video,
  Brain,
  Moon,
  Sun,
  Menu,
  X,
  Shield,
  Search,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import { useDarkMode } from "../contexts/DarkModeContext";
import api from "../api";
import getSocket from "../socketClient";
import NotificationBell from "./NotificationBell";
import IncomingCallModal from "./IncomingCallModal";

const iconButtonClass =
  "group relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-surface/80 text-text-secondary shadow-sm backdrop-blur hover:-translate-y-0.5 hover:border-primary-200 hover:text-primary-600 dark:hover:border-primary-500/40 dark:hover:text-primary-300 transition-all";

const mobileNavButtonClass =
  "flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-text-primary hover:bg-surface-soft transition-colors";

export default function Navbar({ searchQuery, setSearchQuery }) {
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [notificationsCount, setNotificationsCount] = useState(0);
  const [messagesCount, setMessagesCount] = useState(0);
  const [jobsCount, setJobsCount] = useState(0);
  const [user, setUser] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [callNotice, setCallNotice] = useState("");

  const token = localStorage.getItem("token");
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const currentRole = user?.role || localStorage.getItem("role");
  const canPost = currentRole === "admin" || currentRole === "employer";
  const isEmployer = user?.role === "employer";
  const isAdmin = user?.role === "admin";
  const canRequestRole = currentRole !== "admin" && currentRole !== "employer";

  const handleMessageClick = async () => {
    try {
      const res = await api.get("/messages/conversations/list");
      const conversations = res.data || [];
      if (conversations.length > 0) {
        navigate(`/messages/${conversations[0].partner._id}`);
      } else {
        navigate("/inbox");
      }
    } catch (err) {
      console.error("Error fetching conversations:", err);
      navigate("/inbox");
    }
  };

  useEffect(() => {
    if (!token) return;

    const fetchData = async () => {
      try {
        const notifRes = await api.get(`/notifications`);
        const convoRes = await api.get(`/messages/conversations/list`);
        const jobRes = await api.get(`/jobs`);
        const userRes = await api.get(`/auth/me`);

        setNotificationsCount(notifRes?.data?.filter((n) => !n.read)?.length || 0);
        setMessagesCount(convoRes?.data?.length || 0);
        setJobsCount(jobRes?.data?.length || 0);
        const nextUser = userRes?.data || null;
        setUser(nextUser);
        if (nextUser?.role) {
          localStorage.setItem("role", nextUser.role);
        }
      } catch (err) {
        console.error("Navbar fetch error:", err);
        setNotificationsCount(0);
        setMessagesCount(0);
        setJobsCount(0);
        setUser(null);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 10000);
    const s = getSocket();

    const handleIncoming = ({ from, roomId, callerName, displayName }) => {
      setIncomingCall({
        from,
        roomId,
        callerName: callerName || displayName || from || "Caller",
      });
    };

    const handleCallDeclined = ({ displayName, from }) => {
      setCallNotice(`${displayName || from || "The other user"} declined the call.`);
    };

    const handleCallAccepted = ({ displayName, from }) => {
      setCallNotice(`${displayName || from || "The other user"} joined the call.`);
    };

    const handleRoleUpdate = ({ role }) => {
      if (role) {
        localStorage.setItem("role", role);
        setUser((prev) => (prev ? { ...prev, role } : prev));
      }
    };

    s.on("incoming-call", handleIncoming);
    s.on("call-declined", handleCallDeclined);
    s.on("call-accepted", handleCallAccepted);
    s.on("role:updated", handleRoleUpdate);

    return () => {
      s.off("incoming-call", handleIncoming);
      s.off("call-declined", handleCallDeclined);
      s.off("call-accepted", handleCallAccepted);
      s.off("role:updated", handleRoleUpdate);
      clearInterval(interval);
    };
  }, [token, navigate]);

  useEffect(() => {
    if (!callNotice) return;

    const timer = window.setTimeout(() => setCallNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [callNotice]);

  const handleAcceptIncomingCall = () => {
    if (!incomingCall) return;

    try {
      const s = getSocket();
      s.emit("call-accept", {
        to: incomingCall.from,
        roomId: incomingCall.roomId,
      });
    } catch (error) {
      console.error("Failed to acknowledge accepted call", error);
    }

    navigate(`/video-room/${incomingCall.roomId}?autojoin=1`);
    setIncomingCall(null);
  };

  const handleDeclineIncomingCall = (reason = "declined") => {
    if (!incomingCall) return;

    try {
      const s = getSocket();
      s.emit("call-decline", {
        to: incomingCall.from,
        roomId: incomingCall.roomId,
        reason,
      });
    } catch (error) {
      console.error("Failed to decline call", error);
    }

    setIncomingCall(null);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/");
  };

  return (
    <>
      <nav className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/75 backdrop-blur-xl dark:border-slate-800/70 dark:bg-slate-950/75">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          {callNotice ? (
            <div className="mb-3 rounded-2xl border border-sky-200/70 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-100">
              {callNotice}
            </div>
          ) : null}
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/dashboard"
              className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/80 px-3 py-2 shadow-sm backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/80"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-500 text-white shadow-sm">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Workspace</div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">JobPortal</h1>
              </div>
            </Link>

            <div className="hidden lg:flex min-w-[320px] flex-1">
              <label htmlFor="nav-search" className="sr-only">
                Search
              </label>
              <div className="relative w-full">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="nav-search"
                  name="q"
                  type="search"
                  placeholder="Search posts, people, or jobs"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoComplete="off"
                  className="ui-input pl-11"
                />
              </div>
            </div>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <button onClick={() => navigate("/jobs")} className={iconButtonClass} title="Jobs">
              <Briefcase className="h-5 w-5" />
              {jobsCount > 0 && <CountBadge count={jobsCount} tone="blue" />}
            </button>

            {canPost && (
              <button onClick={() => navigate("/post-job")} className={iconButtonClass} title="Post job">
                <Plus className="h-5 w-5 text-emerald-500" />
              </button>
            )}

            <button onClick={() => navigate("/ai-insights")} className={iconButtonClass} title="AI Insights">
              <Brain className="h-5 w-5 text-indigo-500" />
            </button>

            {isEmployer && (
              <button onClick={() => navigate("/employer")} className={iconButtonClass} title="Employer dashboard">
                <Briefcase className="h-5 w-5" />
              </button>
            )}

            {isAdmin && (
              <button onClick={() => navigate("/admin")} className={iconButtonClass} title="Admin dashboard">
                <Shield className="h-5 w-5 text-amber-500" />
              </button>
            )}

            <button onClick={() => navigate("/connections")} className={iconButtonClass} title="Connections">
              <Users className="h-5 w-5 text-blue-500" />
            </button>

            {canRequestRole && (
              <button onClick={() => navigate("/request-role")} className={iconButtonClass} title="Request role">
                <Plus className="h-5 w-5 text-violet-500" />
              </button>
            )}

            <button onClick={() => navigate("/video-room/general")} className={iconButtonClass} title="Video call">
              <Video className="h-5 w-5 text-fuchsia-500" />
            </button>

            <button onClick={handleMessageClick} className={iconButtonClass} title="Messages">
              <MessageCircle className="h-5 w-5 text-amber-500" />
              {messagesCount > 0 && <CountBadge count={messagesCount} tone="rose" />}
            </button>

            <div className="relative">
              <NotificationBell adminOnly={isAdmin} />
              {notificationsCount > 0 && <CountBadge count={notificationsCount} tone="blue" className="-right-1 -top-1" />}
            </div>

            <div className="relative">
              <button
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/80 px-3 py-2 shadow-sm backdrop-blur hover:border-blue-200 dark:border-slate-700/80 dark:bg-slate-900/80"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">
                  {user?.username?.charAt(0).toUpperCase() || "U"}
                </div>
                <div className="hidden text-left xl:block">
                  <div className="max-w-[140px] truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {user?.username || "Your profile"}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{currentRole || "member"}</div>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {isProfileDropdownOpen && (
                <div className="absolute right-0 mt-3 w-60 rounded-3xl border border-slate-200/80 bg-white/95 p-2 shadow-2xl backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/95">
                  <Link to="/profile" className={mobileNavButtonClass} onClick={() => setIsProfileDropdownOpen(false)}>
                    My Profile
                  </Link>
                  {canRequestRole && (
                    <Link to="/request-role" className={mobileNavButtonClass} onClick={() => setIsProfileDropdownOpen(false)}>
                      Request Role
                    </Link>
                  )}
                  <Link to="/applications" className={mobileNavButtonClass} onClick={() => setIsProfileDropdownOpen(false)}>
                    My Applications
                  </Link>
                  <button
                    onClick={() => {
                      toggleDarkMode();
                      setIsProfileDropdownOpen(false);
                    }}
                    className={mobileNavButtonClass}
                  >
                    {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    {isDarkMode ? "Light Mode" : "Dark Mode"}
                  </button>
                  <div className="my-2 border-t border-slate-200 dark:border-slate-700" />
                  <button onClick={handleLogout} className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button onClick={() => navigate("/jobs")} className={iconButtonClass} title="Jobs">
              <Briefcase className="h-5 w-5" />
              {jobsCount > 0 && <CountBadge count={jobsCount} tone="blue" />}
            </button>
            <button onClick={handleMessageClick} className={iconButtonClass} title="Messages">
              <MessageCircle className="h-5 w-5 text-amber-500" />
              {messagesCount > 0 && <CountBadge count={messagesCount} tone="rose" />}
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/80"
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <div className="mt-3 lg:hidden">
          <label htmlFor="nav-search-mobile" className="sr-only">
            Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="nav-search-mobile"
              name="q"
              type="search"
              placeholder="Search posts, people, or jobs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoComplete="off"
              className="ui-input pl-11"
            />
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="mt-4 rounded-3xl border border-slate-200/80 bg-white/90 p-3 shadow-lg backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/90 lg:hidden">
            <div className="grid grid-cols-1 gap-1">
              <button onClick={() => route(navigate, setIsMobileMenuOpen, "/jobs")} className={mobileNavButtonClass}>
                <Briefcase className="h-4 w-4" /> Jobs
              </button>
              {canPost && (
                <button onClick={() => route(navigate, setIsMobileMenuOpen, "/post-job")} className={mobileNavButtonClass}>
                  <Plus className="h-4 w-4 text-emerald-500" /> Post a Job
                </button>
              )}
              <button onClick={() => route(navigate, setIsMobileMenuOpen, "/ai-insights")} className={mobileNavButtonClass}>
                <Brain className="h-4 w-4 text-indigo-500" /> AI Insights
              </button>
              <button onClick={() => route(navigate, setIsMobileMenuOpen, "/connections")} className={mobileNavButtonClass}>
                <Users className="h-4 w-4 text-blue-500" /> Connections
              </button>
              {canRequestRole && (
                <button onClick={() => route(navigate, setIsMobileMenuOpen, "/request-role")} className={mobileNavButtonClass}>
                  <Plus className="h-4 w-4 text-violet-500" /> Request Role
                </button>
              )}
              {isEmployer && (
                <button onClick={() => route(navigate, setIsMobileMenuOpen, "/employer")} className={mobileNavButtonClass}>
                  <Briefcase className="h-4 w-4" /> Employer Dashboard
                </button>
              )}
              {isAdmin && (
                <button onClick={() => route(navigate, setIsMobileMenuOpen, "/admin")} className={mobileNavButtonClass}>
                  <Shield className="h-4 w-4 text-amber-500" /> Admin Dashboard
                </button>
              )}
              <button onClick={() => route(navigate, setIsMobileMenuOpen, "/video-room/general")} className={mobileNavButtonClass}>
                <Video className="h-4 w-4 text-fuchsia-500" /> Video Call
              </button>
              <button
                onClick={() => {
                  handleMessageClick();
                  setIsMobileMenuOpen(false);
                }}
                className={mobileNavButtonClass}
              >
                <MessageCircle className="h-4 w-4 text-amber-500" /> Messages
              </button>
              <button onClick={() => route(navigate, setIsMobileMenuOpen, "/notifications")} className={mobileNavButtonClass}>
                Notifications {notificationsCount > 0 ? `(${notificationsCount})` : ""}
              </button>
              <Link to="/profile" className={mobileNavButtonClass} onClick={() => setIsMobileMenuOpen(false)}>
                My Profile
              </Link>
              <Link to="/applications" className={mobileNavButtonClass} onClick={() => setIsMobileMenuOpen(false)}>
                My Applications
              </Link>
              <button
                onClick={() => {
                  toggleDarkMode();
                  setIsMobileMenuOpen(false);
                }}
                className={mobileNavButtonClass}
              >
                {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {isDarkMode ? "Light Mode" : "Dark Mode"}
              </button>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                Logout
              </button>
            </div>
          </div>
        )}
        </div>
      </nav>

      <IncomingCallModal
        open={Boolean(incomingCall)}
        callerName={incomingCall?.callerName}
        roomId={incomingCall?.roomId}
        onAccept={handleAcceptIncomingCall}
        onDecline={handleDeclineIncomingCall}
      />
    </>
  );
}

function CountBadge({ count, tone = "blue", className = "" }) {
  const tones = {
    blue: "bg-blue-600",
    rose: "bg-rose-500",
  };

  return (
    <span
      className={`absolute -right-1.5 -top-1.5 inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white ${tones[tone] || tones.blue} ${className}`}
    >
      {count}
    </span>
  );
}

function route(navigate, setIsMobileMenuOpen, path) {
  navigate(path);
  setIsMobileMenuOpen(false);
}
