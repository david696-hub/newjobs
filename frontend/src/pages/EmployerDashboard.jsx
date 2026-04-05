import { useEffect, useMemo, useState } from "react";
import api from "../api";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Card from "../components/ui/Card";
import VerifiedBadge from "../components/VerifiedBadge";

const PIPELINE = ["applied", "screen", "interview", "offer", "hired"];
const APPLICANT_STAGES = [...PIPELINE, "rejected"];
const NOTIFICATION_TYPES = ["job_application", "shortlist", "interview_response"];
const SAVED_VIEW_KEY = "employer_dashboard_custom_pipeline_view";

const EMPTY_SCHEDULE = {
  title: "",
  description: "",
  agenda: "",
  externalMeetingLink: "",
  date: "",
  time: "",
  duration: 45,
};

const EMPTY_FEEDBACK = {
  meetingId: "",
  summary: "",
  recommendation: "",
  notes: "",
};

const BUILT_IN_VIEWS = [
  {
    id: "all",
    label: "All Applicants",
    filters: { applicantSearch: "", stageFilter: "all", shortlistFilter: "all", skillFilter: "", scoreFilter: "all", dateFilter: "all" },
  },
  {
    id: "new",
    label: "New Applicants",
    filters: { applicantSearch: "", stageFilter: "applied", shortlistFilter: "all", skillFilter: "", scoreFilter: "all", dateFilter: "7d" },
  },
  {
    id: "interview-ready",
    label: "Interview Ready",
    filters: { applicantSearch: "", stageFilter: "screen", shortlistFilter: "all", skillFilter: "", scoreFilter: "3", dateFilter: "30d" },
  },
  {
    id: "top-rated",
    label: "Top Rated",
    filters: { applicantSearch: "", stageFilter: "all", shortlistFilter: "all", skillFilter: "", scoreFilter: "4", dateFilter: "all" },
  },
];

export default function EmployerDashboard() {
  const [jobs, setJobs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [activeApplicant, setActiveApplicant] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStage, setBulkStage] = useState("screen");
  const [bulkRejectReason, setBulkRejectReason] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [detailNotes, setDetailNotes] = useState("");
  const [detailTagsInput, setDetailTagsInput] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [customView, setCustomView] = useState(null);
  const [activeViewId, setActiveViewId] = useState("all");
  const [applicantSearch, setApplicantSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [shortlistFilter, setShortlistFilter] = useState("all");
  const [skillFilter, setSkillFilter] = useState("");
  const [scoreFilter, setScoreFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [scheduleForm, setScheduleForm] = useState(EMPTY_SCHEDULE);
  const [feedbackForm, setFeedbackForm] = useState(EMPTY_FEEDBACK);
  const [scorecardForm, setScorecardForm] = useState({
    skills: "",
    communication: "",
    cultureFit: "",
    overallRecommendation: "",
    notes: "",
  });

  const userId = localStorage.getItem("userId");

  useEffect(() => {
    const raw = localStorage.getItem(SAVED_VIEW_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.id && parsed?.filters) setCustomView(parsed);
    } catch (err) {
      console.error("Failed to read saved employer view", err);
    }
  }, []);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [jobsRes, notificationsRes] = await Promise.all([api.get("/jobs"), api.get("/notifications")]);
        const mine = (jobsRes.data || []).filter(
          (job) =>
            (job.postedBy && (job.postedBy._id || job.postedBy)) &&
            String(job.postedBy._id || job.postedBy) === String(userId)
        );
        setJobs(mine);
        setNotifications(filterNotifications(notificationsRes.data || []));
      } catch (err) {
        console.error("Failed to load employer dashboard", err);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [userId]);

  const refreshNotifications = async () => {
    try {
      const res = await api.get("/notifications");
      setNotifications(filterNotifications(res.data || []));
    } catch (err) {
      console.error("Failed to refresh notifications", err);
    }
  };

  const refreshApplicants = async (jobId = selectedJob?._id, activeId = activeApplicant?._id) => {
    if (!jobId) return [];
    const res = await api.get(`/employer/jobs/${jobId}/applicants`);
    const nextApplicants = res.data.applicants || [];
    setApplicants(nextApplicants);
    if (activeId) {
      const nextActive = nextApplicants.find((applicant) => applicant._id === activeId) || null;
      setActiveApplicant(nextActive);
      if (nextActive) {
        setDetailNotes(nextActive.employerNotes || "");
        setDetailTagsInput((nextActive.employerTags || []).join(", "));
      }
    }
    return nextApplicants;
  };

  const applyView = (view) => {
    const filters = view.filters || {};
    setApplicantSearch(filters.applicantSearch || "");
    setStageFilter(filters.stageFilter || "all");
    setShortlistFilter(filters.shortlistFilter || "all");
    setSkillFilter(filters.skillFilter || "");
    setScoreFilter(filters.scoreFilter || "all");
    setDateFilter(filters.dateFilter || "all");
    setActiveViewId(view.id);
  };

  const resetFilters = () => applyView(BUILT_IN_VIEWS[0]);

  const openApplicants = async (job) => {
    try {
      const res = await api.get(`/employer/jobs/${job._id}/applicants`);
      setSelectedJob(job);
      setApplicants(res.data.applicants || []);
      setSelectedIds([]);
      setBulkStage("screen");
      setBulkRejectReason("");
      setStatusMessage("");
      if (customView) {
        applyView(customView);
      } else {
        resetFilters();
      }
      setModalOpen(true);
    } catch (err) {
      console.error("Failed to load applicants", err);
      alert(err.response?.data?.message || "Failed to load applicants");
    }
  };

  const openAnalytics = async (job) => {
    try {
      const res = await api.get(`/employer/jobs/${job._id}/analytics`);
      setSelectedJob(job);
      setAnalytics(res.data);
      setAnalyticsOpen(true);
    } catch (err) {
      console.error(err);
      alert("Failed to load analytics");
    }
  };

  const openApplicantDetail = (applicant) => {
    setActiveApplicant(applicant);
    setDetailNotes(applicant.employerNotes || "");
    setDetailTagsInput((applicant.employerTags || []).join(", "));
    setDetailOpen(true);
  };

  const openScorecard = (applicant) => {
    const scorecard = applicant.scorecard || {};
    setActiveApplicant(applicant);
    setScorecardForm({
      skills: scorecard.skills ?? "",
      communication: scorecard.communication ?? "",
      cultureFit: scorecard.cultureFit ?? "",
      overallRecommendation: scorecard.overallRecommendation ?? "",
      notes: scorecard.notes ?? "",
    });
    setScorecardOpen(true);
  };

  const toggleShortlist = async (applicant) => {
    try {
      if (applicant.shortlisted) {
        await api.post(`/employer/jobs/${selectedJob._id}/unshortlist/${applicant._id}`);
        setStatusMessage(`${applicant.username} removed from shortlist.`);
      } else {
        await api.post(`/employer/jobs/${selectedJob._id}/shortlist/${applicant._id}`);
        setStatusMessage(`${applicant.username} added to shortlist.`);
      }
      await refreshApplicants();
      await refreshNotifications();
    } catch (err) {
      console.error(err);
      alert("Action failed");
    }
  };

  const updateStatus = async (applicant, status) => {
    try {
      const rejectReason =
        status === "rejected" ? window.prompt("Add a rejection reason for internal tracking:", applicant.rejectReason || "") || "" : "";
      await api.patch(`/employer/jobs/${selectedJob._id}/applications/${applicant._id}/status`, {
        status,
        rejectReason,
      });
      setStatusMessage(`${applicant.username} moved to ${formatStage(status)}.`);
      await refreshApplicants();
      await refreshNotifications();
    } catch (err) {
      console.error(err);
      alert("Failed to update status");
    }
  };

  const saveScorecard = async () => {
    if (!activeApplicant || !selectedJob) return;
    try {
      await api.put(`/employer/jobs/${selectedJob._id}/applications/${activeApplicant._id}/scorecard`, {
        skills: scorecardForm.skills ? Number(scorecardForm.skills) : null,
        communication: scorecardForm.communication ? Number(scorecardForm.communication) : null,
        cultureFit: scorecardForm.cultureFit ? Number(scorecardForm.cultureFit) : null,
        overallRecommendation: scorecardForm.overallRecommendation || "",
        notes: scorecardForm.notes || "",
      });
      setStatusMessage(`Scorecard saved for ${activeApplicant.username}.`);
      await refreshApplicants(selectedJob._id, activeApplicant._id);
      setScorecardOpen(false);
    } catch (err) {
      console.error(err);
      alert("Failed to save scorecard");
    }
  };

  const saveApplicantNotes = async () => {
    if (!activeApplicant || !selectedJob) return;
    setSavingNotes(true);
    try {
      await api.put(`/employer/jobs/${selectedJob._id}/applications/${activeApplicant._id}/notes`, {
        employerNotes: detailNotes,
        employerTags: detailTagsInput.split(",").map((tag) => tag.trim()).filter(Boolean),
      });
      setStatusMessage(`Notes updated for ${activeApplicant.username}.`);
      await refreshApplicants(selectedJob._id, activeApplicant._id);
    } catch (err) {
      console.error(err);
      alert("Failed to save notes");
    } finally {
      setSavingNotes(false);
    }
  };

  const bulkUpdateStatus = async (status) => {
    if (!selectedJob || selectedIds.length === 0) return;
    try {
      await api.patch(`/employer/jobs/${selectedJob._id}/applications/bulk-status`, {
        userIds: selectedIds,
        status,
        rejectReason: status === "rejected" ? bulkRejectReason : "",
      });
      setStatusMessage(`${selectedIds.length} candidates moved to ${formatStage(status)}.`);
      setSelectedIds([]);
      if (status === "rejected") setBulkRejectReason("");
      await refreshApplicants();
      await refreshNotifications();
    } catch (err) {
      console.error(err);
      alert("Bulk action failed");
    }
  };

  const bulkShortlist = async () => {
    if (!selectedJob || selectedIds.length === 0) return;
    try {
      await api.post(`/employer/jobs/${selectedJob._id}/applications/bulk-shortlist`, {
        userIds: selectedIds,
      });
      setStatusMessage(`${selectedIds.length} candidates shortlisted.`);
      await refreshApplicants();
      await refreshNotifications();
    } catch (err) {
      console.error(err);
      alert("Failed to shortlist candidates");
    }
  };

  const openScheduleBulk = () => {
    if (selectedIds.length === 0) {
      alert("Select candidates first");
      return;
    }
    setScheduleForm({
      ...EMPTY_SCHEDULE,
      title: selectedJob ? `Interview - ${selectedJob.title}` : "Interview",
    });
    setScheduleOpen(true);
  };

  const submitBulkSchedule = async () => {
    if (!selectedJob) return;
    if (!scheduleForm.date || !scheduleForm.time) {
      alert("Please select a date and time");
      return;
    }
    const meetingDateTime = new Date(`${scheduleForm.date}T${scheduleForm.time}`);
    if (meetingDateTime <= new Date() || Number.isNaN(meetingDateTime.getTime())) {
      alert("Please select a future date and time");
      return;
    }
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      await api.post(`/employer/jobs/${selectedJob._id}/interviews`, {
        userIds: selectedIds,
        title: scheduleForm.title,
        description: scheduleForm.description,
        agenda: scheduleForm.agenda,
        externalMeetingLink: scheduleForm.externalMeetingLink,
        meetingDateTime: meetingDateTime.toISOString(),
        timezone,
        duration: scheduleForm.duration,
      });
      setStatusMessage(`Interview kit scheduled for ${selectedIds.length} candidates.`);
      setSelectedIds([]);
      setScheduleOpen(false);
      await refreshApplicants();
      await refreshNotifications();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to schedule interview");
    }
  };

  const openFeedbackModal = (applicant, meetingId = "") => {
    setActiveApplicant(applicant);
    setFeedbackForm({ ...EMPTY_FEEDBACK, meetingId });
    setFeedbackOpen(true);
  };

  const submitFeedback = async () => {
    if (!selectedJob || !activeApplicant) return;
    try {
      await api.post(`/employer/jobs/${selectedJob._id}/applications/${activeApplicant._id}/interview-feedback`, {
        meetingId: feedbackForm.meetingId,
        summary: feedbackForm.summary,
        recommendation: feedbackForm.recommendation,
        notes: feedbackForm.notes,
      });
      setStatusMessage(`Interview feedback saved for ${activeApplicant.username}.`);
      setFeedbackOpen(false);
      setFeedbackForm(EMPTY_FEEDBACK);
      await refreshApplicants(selectedJob._id, activeApplicant._id);
    } catch (err) {
      console.error(err);
      alert("Failed to save interview feedback");
    }
  };

  const saveCurrentView = () => {
    const view = {
      id: "custom",
      label: "My Saved View",
      filters: { applicantSearch, stageFilter, shortlistFilter, skillFilter, scoreFilter, dateFilter },
    };
    localStorage.setItem(SAVED_VIEW_KEY, JSON.stringify(view));
    setCustomView(view);
    setActiveViewId(view.id);
    setStatusMessage("Current filters saved as your custom pipeline view.");
  };

  const filteredApplicants = useMemo(() => {
    const now = new Date();
    return applicants
      .filter((applicant) => {
        const searchable = [
          applicant.username,
          applicant.email,
          applicant.headline,
          applicant.employerNotes,
          applicant.rejectReason,
          (applicant.employerTags || []).join(" "),
          (applicant.skillKeywords || []).join(" "),
          applicant.applicantProfile?.bio,
          (applicant.applicantProfile?.experience || []).map((item) => `${item.title || ""} ${item.company || ""}`).join(" "),
        ]
          .join(" ")
          .toLowerCase();
        const matchesSearch = !applicantSearch.trim() || searchable.includes(applicantSearch.trim().toLowerCase());
        const matchesStage = stageFilter === "all" || (applicant.status || "applied") === stageFilter;
        const matchesShortlist =
          shortlistFilter === "all" ||
          (shortlistFilter === "shortlisted" && applicant.shortlisted) ||
          (shortlistFilter === "not-shortlisted" && !applicant.shortlisted);
        const matchesSkill =
          !skillFilter.trim() ||
          [
            (applicant.skillKeywords || []).join(" "),
            (applicant.matchDetails?.matchedSkills || []).join(" "),
            (applicant.matchDetails?.missingSkills || []).join(" "),
          ]
            .join(" ")
            .toLowerCase()
            .includes(skillFilter.trim().toLowerCase());
        const matchesScore = scoreFilter === "all" || (Number(applicant.scorecardAverage) || 0) >= Number(scoreFilter);
        const matchesDate = matchesAppliedDate(applicant.appliedDate, dateFilter, now);
        return matchesSearch && matchesStage && matchesShortlist && matchesSkill && matchesScore && matchesDate;
      })
      .sort((left, right) => new Date(right.appliedDate || 0) - new Date(left.appliedDate || 0));
  }, [applicants, applicantSearch, stageFilter, shortlistFilter, skillFilter, scoreFilter, dateFilter]);

  const pipelineCounts = useMemo(
    () =>
      APPLICANT_STAGES.reduce((accumulator, stage) => {
        accumulator[stage] = filteredApplicants.filter((applicant) => (applicant.status || "applied") === stage).length;
        return accumulator;
      }, {}),
    [filteredApplicants]
  );

  const comparedApplicants = applicants.filter((applicant) => selectedIds.includes(applicant._id)).slice(0, 4);
  const recentNotifications = notifications.slice(0, 6);
  const views = customView ? [...BUILT_IN_VIEWS, customView] : BUILT_IN_VIEWS;

  if (loading) {
    return (
      <div className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="ui-card p-8">
            <div className="h-8 w-60 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="mt-4 h-4 w-96 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
      <div className="ui-card mb-6 overflow-hidden p-0">
        <div className="grid gap-6 lg:grid-cols-[1.5fr_0.9fr]">
          <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-blue-900 p-8 text-white">
            <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
              Talent pipeline
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight">Employer Dashboard</h2>
            <p className="mt-3 max-w-2xl text-sm text-slate-200">
              Review new applicants, compare talent, schedule interviews, and keep your hiring pipeline moving with a cleaner workspace.
            </p>
          </div>
          <div className="grid gap-4 p-6 sm:grid-cols-3 lg:grid-cols-1">
            <StatCard label="Open Jobs" value={jobs.length} />
            <StatCard label="Recent Alerts" value={recentNotifications.length} />
            <StatCard label="Selected Candidates" value={selectedIds.length} />
          </div>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-bold mb-1">Hiring Workspace</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage applications, analytics, and interview coordination without leaving this view.
          </p>
        </div>
        <Button variant="secondary" onClick={() => (window.location.href = "/post-job")}>
          Post Another Job
        </Button>
      </div>

      {recentNotifications.length > 0 && (
        <section className="ui-card mb-6 p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-lg font-semibold">Employer Notifications</h3>
              <p className="text-sm text-gray-500">
                New applicants, shortlist updates, and interview responses all stay visible here.
              </p>
            </div>
            <Button variant="secondary" onClick={() => (window.location.href = "/notifications")}>
              View All Alerts
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recentNotifications.map((notification) => (
              <div key={notification._id} className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">
                      {formatNotificationType(notification.type)}
                    </p>
                    <p className="font-medium">{notification.message}</p>
                    <p className="text-xs text-gray-500 mt-1">{formatDate(notification.createdAt, true)}</p>
                  </div>
                  {!notification.read && <span className="h-2.5 w-2.5 rounded-full bg-blue-500 mt-1" />}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {jobs.length === 0 ? (
        <div className="ui-card p-6">
          <h3 className="text-lg font-semibold mb-2">No jobs posted yet</h3>
          <p className="text-sm text-gray-600 mb-4">Create your first job to start receiving applicants.</p>
          <Button onClick={() => (window.location.href = "/post-job")}>Create Job</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {jobs.map((job) => (
            <Card key={job._id} className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h3 className="text-lg font-semibold">{job.title}</h3>
                <p className="text-sm text-gray-500">
                  {job.company} - {job.location}
                </p>
                <p className="text-xs text-gray-500 mt-1">{job.applicants?.length || 0} applicants</p>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button onClick={() => openApplicants(job)}>View Applicants</Button>
                <Button variant="secondary" onClick={() => openAnalytics(job)}>
                  Stage Analytics
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={selectedJob?.title || "Applicants"}>
        <div className="space-y-4">
          {statusMessage && (
            <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-300">
              {statusMessage}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {views.map((view) => (
              <Button key={view.id} variant={activeViewId === view.id ? "primary" : "secondary"} onClick={() => applyView(view)}>
                {view.label}
              </Button>
            ))}
            <Button variant="secondary" onClick={saveCurrentView}>
              Save Current View
            </Button>
            <Button variant="secondary" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
            {APPLICANT_STAGES.map((stage) => (
              <div key={stage} className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="text-xs uppercase tracking-wide text-gray-500">{formatStage(stage)}</div>
                <div className="text-xl font-semibold mt-1">{pipelineCounts[stage] || 0}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={applicantSearch}
              onChange={(event) => {
                setApplicantSearch(event.target.value);
                setActiveViewId("all");
              }}
              placeholder="Search applicants, notes, tags, or profile text"
              className="ui-input min-w-[220px]"
            />
            <select className="ui-input !w-auto min-w-[170px] text-sm" value={stageFilter} onChange={(event) => changeFilter(event.target.value, setStageFilter, setActiveViewId)}>
              <option value="all">All stages</option>
              {APPLICANT_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {formatStage(stage)}
                </option>
              ))}
            </select>
            <select className="ui-input !w-auto min-w-[170px] text-sm" value={shortlistFilter} onChange={(event) => changeFilter(event.target.value, setShortlistFilter, setActiveViewId)}>
              <option value="all">All applicants</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="not-shortlisted">Not shortlisted</option>
            </select>
            <input
              type="text"
              value={skillFilter}
              onChange={(event) => {
                setSkillFilter(event.target.value);
                setActiveViewId("all");
              }}
              placeholder="Filter by skill"
              className="ui-input min-w-[180px]"
            />
            <select className="ui-input !w-auto min-w-[190px] text-sm" value={scoreFilter} onChange={(event) => changeFilter(event.target.value, setScoreFilter, setActiveViewId)}>
              <option value="all">All scorecard ratings</option>
              <option value="2">2+ stars</option>
              <option value="3">3+ stars</option>
              <option value="4">4+ stars</option>
            </select>
            <select className="ui-input !w-auto min-w-[190px] text-sm" value={dateFilter} onChange={(event) => changeFilter(event.target.value, setDateFilter, setActiveViewId)}>
              <option value="all">Any application date</option>
              <option value="today">Applied today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </select>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-slate-50/80 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={() => setSelectedIds(filteredApplicants.map((applicant) => applicant._id))}>
                Select Filtered
              </Button>
              <Button variant="secondary" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
              <div className="text-sm text-gray-500">{selectedIds.length} selected</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select className="ui-input !w-auto min-w-[170px] text-sm" value={bulkStage} onChange={(event) => setBulkStage(event.target.value)}>
                {APPLICANT_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {formatStage(stage)}
                  </option>
                ))}
              </select>
              <Button onClick={() => bulkUpdateStatus(bulkStage)}>Move Selected</Button>
              <Button variant="secondary" onClick={bulkShortlist}>
                Bulk Shortlist
              </Button>
              <Button variant="danger" onClick={() => bulkUpdateStatus("rejected")}>
                Bulk Reject
              </Button>
              <Button variant="secondary" onClick={openScheduleBulk}>
                Interview Kit
              </Button>
              <Button variant="secondary" onClick={() => setCompareOpen(true)} disabled={comparedApplicants.length < 2}>
                Compare
              </Button>
            </div>
            <input
              type="text"
              value={bulkRejectReason}
              onChange={(event) => setBulkRejectReason(event.target.value)}
              placeholder="Bulk reject reason for internal tracking"
              className="ui-input"
            />
          </div>

          {filteredApplicants.length === 0 ? (
            <p>No applicants match the current filters.</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
              {APPLICANT_STAGES.filter((stage) => (stageFilter === "all" ? true : stage === stageFilter)).map((stage) => (
                <div key={stage} className="rounded-3xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="text-xs uppercase tracking-wide text-gray-500">{formatStage(stage)}</div>
                    <div className="text-sm font-medium">{pipelineCounts[stage] || 0}</div>
                  </div>
                  <div className="space-y-3">
                    {filteredApplicants.filter((applicant) => (applicant.status || "applied") === stage).map((applicant) => (
                      <div key={applicant._id} className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(applicant._id)}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(applicant._id) ? prev.filter((value) => value !== applicant._id) : [...prev, applicant._id]
                              )
                            }
                            className="mt-1"
                          />
                          <div className="flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-medium flex flex-wrap items-center gap-2">
                                {applicant.username}
                                <VerifiedBadge role={applicant.role} />
                              </div>
                              {applicant.shortlisted && (
                                <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-700">
                                  Shortlisted
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">{applicant.headline || "No headline"}</div>
                            <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-gray-500">
                              <div>Match: {Math.round(applicant.matchScore || 0)}%</div>
                              <div>Scorecard: {applicant.scorecardAverage ?? "-"}</div>
                              <div>CV: {applicant.cvStatus || "missing"}</div>
                              <div>Applied: {formatDate(applicant.appliedDate)}</div>
                            </div>
                            {applicant.employerTags?.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {applicant.employerTags.map((tag) => (
                                  <span key={tag} className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-700">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Button variant="secondary" onClick={() => openApplicantDetail(applicant)}>
                                Details
                              </Button>
                              <Button variant="secondary" onClick={() => openScorecard(applicant)}>
                                Scorecard
                              </Button>
                              <Button variant="secondary" onClick={() => window.open(`/api/employer/users/${applicant._id}/cv`, "_blank")}>
                                CV
                              </Button>
                              <Button variant={applicant.shortlisted ? "danger" : "primary"} onClick={() => toggleShortlist(applicant)}>
                                {applicant.shortlisted ? "Remove Shortlist" : "Shortlist"}
                              </Button>
                            </div>
                            <div className="mt-3">
                              <label className="block text-xs text-gray-500 mb-1">Move to stage</label>
                              <select className="ui-input text-sm" value={applicant.status || "applied"} onChange={(event) => updateStatus(applicant, event.target.value)}>
                                {APPLICANT_STAGES.map((value) => (
                                  <option key={value} value={value}>
                                    {formatStage(value)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    {(pipelineCounts[stage] || 0) === 0 && <div className="text-sm text-gray-500">No applicants in this stage.</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {detailOpen && activeApplicant && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDetailOpen(false)} />
          <aside className="absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto border-l border-slate-200/80 bg-white/95 p-6 shadow-2xl backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-xl font-semibold flex flex-wrap items-center gap-2">
                  {activeApplicant.username}
                  <VerifiedBadge role={activeApplicant.role} />
                </h3>
                <p className="text-sm text-gray-500">{activeApplicant.email}</p>
                <p className="text-sm text-gray-500">{activeApplicant.headline || "No headline"}</p>
              </div>
              <Button variant="secondary" onClick={() => setDetailOpen(false)}>
                Close
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <StatCard label="Current Stage" value={formatStage(activeApplicant.status || "applied")} />
              <StatCard label="Match Score" value={`${Math.round(activeApplicant.matchScore || 0)}%`} />
              <StatCard label="Scorecard Avg" value={activeApplicant.scorecardAverage ?? "-"} />
              <StatCard label="CV Status" value={activeApplicant.cvStatus || "missing"} />
            </div>

            <section className="rounded-3xl border border-slate-200/80 p-4 mb-4 dark:border-slate-800">
              <h4 className="font-semibold mb-3">Full Profile</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <InfoRow label="Location" value={activeApplicant.applicantProfile?.location || "-"} />
                <InfoRow label="Applied" value={formatDate(activeApplicant.appliedDate, true)} />
                <InfoRow label="LinkedIn" value={linkValue(activeApplicant.applicantProfile?.linkedin)} />
                <InfoRow label="GitHub" value={linkValue(activeApplicant.applicantProfile?.github)} />
                <InfoRow label="Website" value={linkValue(activeApplicant.applicantProfile?.website)} />
                <InfoRow label="Reject Reason" value={activeApplicant.rejectReason || "-"} />
              </div>
              <div className="mt-3">
                <div className="text-xs uppercase tracking-wide text-gray-500">Bio</div>
                <div className="mt-1 rounded-2xl bg-slate-50 p-3 text-sm whitespace-pre-wrap dark:bg-slate-900/60">
                  {activeApplicant.applicantProfile?.bio || "No bio provided."}
                </div>
              </div>
              <div className="mt-3">
                <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">Experience</div>
                {(activeApplicant.applicantProfile?.experience || []).length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900/60">No experience entries provided.</div>
                ) : (
                  <div className="space-y-2">
                    {activeApplicant.applicantProfile.experience.map((item, index) => (
                      <div key={`${item.title}-${index}`} className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900/60">
                        <div className="font-medium">{item.title || "Untitled role"}</div>
                        <div className="text-gray-600">{[item.company, item.duration].filter(Boolean).join(" - ") || "Details not provided"}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 p-4 mb-4 dark:border-slate-800">
              <h4 className="font-semibold mb-3">Resume Match</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <InfoRow label="Matched Skills" value={(activeApplicant.matchDetails?.matchedSkills || []).join(", ") || "-"} />
                <InfoRow label="Missing Skills" value={(activeApplicant.matchDetails?.missingSkills || []).join(", ") || "-"} />
                <InfoRow
                  label="Answered Required Questions"
                  value={`${activeApplicant.matchDetails?.answeredRequiredQuestions || 0} / ${activeApplicant.matchDetails?.requiredQuestions || 0}`}
                />
                <InfoRow label="Skill Keywords" value={(activeApplicant.skillKeywords || []).join(", ") || "-"} />
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 p-4 mb-4 dark:border-slate-800">
              <h4 className="font-semibold mb-3">Cover Letter</h4>
              <div className="rounded-2xl bg-slate-50 p-3 text-sm whitespace-pre-wrap dark:bg-slate-900/60">
                {activeApplicant.coverLetter || "No cover letter submitted."}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 p-4 mb-4 dark:border-slate-800">
              <h4 className="font-semibold mb-3">Screening Answers</h4>
              {(activeApplicant.screeningResponses || []).length === 0 ? (
                <div className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900/60">No screening answers submitted.</div>
              ) : (
                <div className="space-y-2">
                  {activeApplicant.screeningResponses.map((response, index) => (
                    <div key={`${response.question}-${index}`} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-900/60">
                      <p className="font-medium text-sm">{response.question}</p>
                      <p className="text-sm text-gray-600 mt-1">{response.answer || "No answer provided"}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200/80 p-4 mb-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold">Interview Kit</h4>
                <Button variant="secondary" onClick={() => openFeedbackModal(activeApplicant)}>
                  Add Feedback
                </Button>
              </div>
              {(activeApplicant.interviews || []).length === 0 ? (
                <div className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900/60">No interviews scheduled yet.</div>
              ) : (
                <div className="space-y-3">
                  {activeApplicant.interviews.map((meeting) => (
                    <div key={meeting.meetingId} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-900/60">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-medium">{meeting.title}</div>
                          <div className="text-sm text-gray-600">{formatDate(meeting.meetingDateTime, true)}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 capitalize">
                          {meeting.participantStatus || "invited"}
                        </span>
                      </div>
                      <div className="mt-2 text-sm text-gray-600 whitespace-pre-wrap">
                        {meeting.agenda || "No agenda provided."}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-3">
                        {meeting.externalMeetingLink && (
                          <a href={meeting.externalMeetingLink} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">
                            Open external link
                          </a>
                        )}
                        {meeting.roomUrl && (
                          <a href={meeting.roomUrl} className="text-sm text-blue-600 underline">
                            Open room
                          </a>
                        )}
                        <Button variant="secondary" onClick={() => openFeedbackModal(activeApplicant, meeting.meetingId)}>
                          Save Feedback
                        </Button>
                      </div>
                      {meeting.feedback && (
                        <div className="mt-3 rounded-2xl border border-slate-200/80 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="font-medium">Latest Feedback</div>
                          <div className="mt-1">{meeting.feedback.summary || "No summary recorded."}</div>
                          <div className="mt-1 text-gray-600">Recommendation: {meeting.feedback.recommendation || "-"}</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200/80 p-4 mb-4 dark:border-slate-800">
              <h4 className="font-semibold mb-3">Application Timeline</h4>
              {(activeApplicant.timeline || []).length === 0 ? (
                <div className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900/60">No timeline entries yet.</div>
              ) : (
                <div className="space-y-2">
                  {activeApplicant.timeline.map((item, index) => (
                    <div key={`${item.status}-${item.changedAt}-${index}`} className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900/60">
                      <div className="font-medium">{formatStage(item.status)}</div>
                      <div className="text-gray-600">{formatDate(item.changedAt, true)}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200/80 p-4 dark:border-slate-800">
              <h4 className="font-semibold mb-3">Candidate Notes and Tags</h4>
              <textarea
                rows="4"
                value={detailNotes}
                onChange={(event) => setDetailNotes(event.target.value)}
                placeholder="Add private notes about this candidate"
                className="ui-input min-h-[110px]"
              />
              <input
                type="text"
                value={detailTagsInput}
                onChange={(event) => setDetailTagsInput(event.target.value)}
                placeholder="Comma-separated tags, e.g. strong frontend, needs sponsorship"
                className="ui-input mt-2"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {detailTagsInput.split(",").map((tag) => tag.trim()).filter(Boolean).map((tag) => (
                  <span key={tag} className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-700">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={saveApplicantNotes} disabled={savingNotes}>
                  {savingNotes ? "Saving..." : "Save Notes"}
                </Button>
                <Button variant="secondary" onClick={() => openScorecard(activeApplicant)}>
                  Open Scorecard
                </Button>
                <Button variant="secondary" onClick={() => (window.location.href = `/profile/${activeApplicant._id}`)}>
                  Open Public Profile
                </Button>
              </div>
            </section>
          </aside>
        </div>
      )}

      <Modal open={compareOpen} onClose={() => setCompareOpen(false)} title="Candidate Comparison">
        {comparedApplicants.length < 2 ? (
          <p>Select at least two applicants to compare.</p>
        ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {comparedApplicants.map((applicant) => (
              <div key={applicant._id} className="rounded-md border p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="font-semibold flex items-center gap-2">
                    {applicant.username}
                    <VerifiedBadge role={applicant.role} />
                  </h3>
                  <span className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-700">
                    {formatStage(applicant.status || "applied")}
                  </span>
                </div>
                <p className="text-sm text-gray-500">{applicant.headline || "No headline"}</p>
                <div className="mt-3 space-y-2 text-sm">
                  <InfoRow label="Email" value={applicant.email} />
                  <InfoRow label="Location" value={applicant.applicantProfile?.location || "-"} />
                  <InfoRow label="Match Score" value={`${Math.round(applicant.matchScore || 0)}%`} />
                  <InfoRow label="Scorecard Avg" value={applicant.scorecardAverage ?? "-"} />
                  <InfoRow label="Recommendation" value={applicant.scorecard?.overallRecommendation || "-"} />
                  <InfoRow label="Matched Skills" value={(applicant.matchDetails?.matchedSkills || []).join(", ") || "-"} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal open={scorecardOpen} onClose={() => setScorecardOpen(false)} title={`Scorecard - ${activeApplicant?.username || ""}`}>
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <NumberField label="Skills (1-5)" value={scorecardForm.skills} onChange={(value) => setScorecardForm((prev) => ({ ...prev, skills: value }))} />
            <NumberField label="Communication (1-5)" value={scorecardForm.communication} onChange={(value) => setScorecardForm((prev) => ({ ...prev, communication: value }))} />
            <NumberField label="Culture Fit (1-5)" value={scorecardForm.cultureFit} onChange={(value) => setScorecardForm((prev) => ({ ...prev, cultureFit: value }))} />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Recommendation</label>
            <select className="w-full border rounded-md p-2 text-sm" value={scorecardForm.overallRecommendation} onChange={(event) => setScorecardForm((prev) => ({ ...prev, overallRecommendation: event.target.value }))}>
              <option value="">Select...</option>
              <option value="yes">Yes</option>
              <option value="maybe">Maybe</option>
              <option value="no">No</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Notes</label>
            <textarea rows="4" value={scorecardForm.notes} onChange={(event) => setScorecardForm((prev) => ({ ...prev, notes: event.target.value }))} className="w-full border rounded-md p-2 text-sm" />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setScorecardOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveScorecard}>Save Scorecard</Button>
          </div>
        </div>
      </Modal>

      <Modal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} title={`Interview Feedback - ${activeApplicant?.username || ""}`}>
        <div className="space-y-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Meeting</label>
            <select className="w-full border rounded-md p-2 text-sm" value={feedbackForm.meetingId} onChange={(event) => setFeedbackForm((prev) => ({ ...prev, meetingId: event.target.value }))}>
              <option value="">Not linked to a meeting</option>
              {(activeApplicant?.interviews || []).map((meeting) => (
                <option key={meeting.meetingId} value={meeting.meetingId}>
                  {meeting.title} - {formatDate(meeting.meetingDateTime, true)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Summary</label>
            <textarea rows="3" value={feedbackForm.summary} onChange={(event) => setFeedbackForm((prev) => ({ ...prev, summary: event.target.value }))} className="w-full border rounded-md p-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Recommendation</label>
            <select className="w-full border rounded-md p-2 text-sm" value={feedbackForm.recommendation} onChange={(event) => setFeedbackForm((prev) => ({ ...prev, recommendation: event.target.value }))}>
              <option value="">Select...</option>
              <option value="strong_yes">Strong yes</option>
              <option value="yes">Yes</option>
              <option value="maybe">Maybe</option>
              <option value="no">No</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Notes</label>
            <textarea rows="4" value={feedbackForm.notes} onChange={(event) => setFeedbackForm((prev) => ({ ...prev, notes: event.target.value }))} className="w-full border rounded-md p-2 text-sm" />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setFeedbackOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitFeedback}>Save Feedback</Button>
          </div>
        </div>
      </Modal>

      <Modal open={analyticsOpen} onClose={() => setAnalyticsOpen(false)} title={`Stage Analytics - ${selectedJob?.title || ""}`}>
        {!analytics ? (
          <p>Loading...</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              {analytics.stages.map((stage) => (
              <div key={stage} className="rounded-2xl border border-slate-200/80 p-3 dark:border-slate-800">
                  <div className="text-xs uppercase text-gray-500">{formatStage(stage)}</div>
                  <div className="text-lg font-semibold">{analytics.counts[stage] || 0}</div>
                  <div className="text-xs text-gray-500">Avg days: {analytics.avgTimeDays[stage] || 0}</div>
                  <div className="text-xs text-gray-500">Conversion: {analytics.conversionRates[stage] || 0}%</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={scheduleOpen} onClose={() => setScheduleOpen(false)} title="Interview Kit">
        <div className="space-y-3">
          <div className="text-xs text-gray-500">
            This schedules one interview event for the selected candidates and moves them into the interview stage.
          </div>
          <TextField label="Title" value={scheduleForm.title} onChange={(value) => setScheduleForm((prev) => ({ ...prev, title: value }))} />
          <TextAreaField label="Description" value={scheduleForm.description} onChange={(value) => setScheduleForm((prev) => ({ ...prev, description: value }))} rows={3} />
          <TextAreaField label="Agenda" value={scheduleForm.agenda} onChange={(value) => setScheduleForm((prev) => ({ ...prev, agenda: value }))} rows={3} />
          <TextField label="External Meeting Link" value={scheduleForm.externalMeetingLink} onChange={(value) => setScheduleForm((prev) => ({ ...prev, externalMeetingLink: value }))} />
          <div className="grid grid-cols-2 gap-2">
            <DateField label="Date" value={scheduleForm.date} onChange={(value) => setScheduleForm((prev) => ({ ...prev, date: value }))} />
            <TimeField label="Time" value={scheduleForm.time} onChange={(value) => setScheduleForm((prev) => ({ ...prev, time: value }))} />
          </div>
          <NumberField label="Duration (minutes)" value={scheduleForm.duration} onChange={(value) => setScheduleForm((prev) => ({ ...prev, duration: Number(value) || 45 }))} min="15" max="240" />
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setScheduleOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitBulkSchedule}>Schedule</Button>
          </div>
        </div>
      </Modal>
      </div>
    </div>
  );
}

function filterNotifications(notifications) {
  return notifications
    .filter((notification) => NOTIFICATION_TYPES.includes(notification.type))
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
}

function changeFilter(value, setter, setActiveViewId) {
  setter(value);
  setActiveViewId("all");
}

function matchesAppliedDate(value, filter, now) {
  if (filter === "all") return true;
  if (!value) return false;
  const applied = new Date(value);
  if (Number.isNaN(applied.getTime())) return false;
  const dayMs = 24 * 60 * 60 * 1000;
  if (filter === "today") return applied.toDateString() === now.toDateString();
  if (filter === "7d") return now - applied <= 7 * dayMs;
  if (filter === "30d") return now - applied <= 30 * dayMs;
  if (filter === "90d") return now - applied <= 90 * dayMs;
  return true;
}

function formatStage(stage) {
  return String(stage || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDate(value, withTime = false) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return withTime ? date.toLocaleString() : date.toLocaleDateString();
}

function formatNotificationType(type) {
  if (type === "job_application") return "New Applicant";
  if (type === "shortlist") return "Shortlist Update";
  if (type === "interview_response") return "Interview Response";
  return formatStage(type);
}

function linkValue(url) {
  if (!url) return "-";
  return (
    <a href={url} target="_blank" rel="noreferrer" className="text-blue-600 underline dark:text-blue-300">
      {url}
    </a>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
      <div className="text-xs uppercase tracking-[0.16em] text-slate-400">{label}</div>
      <div className="text-2xl font-extrabold mt-2 tracking-tight">{value || "-"}</div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-1 break-words">{value || "-"}</div>
    </div>
  );
}

function TextField({ label, value, onChange }) {
  return (
    <div>
      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">{label}</label>
      <input type="text" value={value} onChange={(event) => onChange(event.target.value)} className="ui-input text-sm" />
    </div>
  );
}

function TextAreaField({ label, value, onChange, rows = 4 }) {
  return (
    <div>
      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">{label}</label>
      <textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} className="ui-input text-sm min-h-[110px]" />
    </div>
  );
}

function DateField({ label, value, onChange }) {
  return (
    <div>
      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">{label}</label>
      <input type="date" value={value} onChange={(event) => onChange(event.target.value)} className="ui-input text-sm" />
    </div>
  );
}

function TimeField({ label, value, onChange }) {
  return (
    <div>
      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">{label}</label>
      <input type="time" value={value} onChange={(event) => onChange(event.target.value)} className="ui-input text-sm" />
    </div>
  );
}

function NumberField({ label, value, onChange, min = "1", max = "5" }) {
  return (
    <div>
      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">{label}</label>
      <input type="number" min={min} max={max} value={value} onChange={(event) => onChange(event.target.value)} className="ui-input text-sm" />
    </div>
  );
}
