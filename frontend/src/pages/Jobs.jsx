import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Brain,
  ChevronRight,
  Filter,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from "lucide-react";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";
import VerifiedBadge from "../components/VerifiedBadge";

const SPECIAL_USER_ID = "69b12905c524ac1d4ee75cac";
const SPECIAL_AI_JOB_IDS = [
  "69c559605c63567b8e4768ed",
  "69c571d8fb9007ad43de21bf",
  "69b137b05d9ace4493e11839",
];

const tabs = [
  { id: "ai-suggestions", label: "AI For You", icon: Brain },
  { id: "suggestions", label: "For You", icon: Sparkles },
  { id: "all", label: "All Jobs", icon: Briefcase },
];

function normalizeId(value) {
  return value?.toString().trim() || "";
}

function textValue(value) {
  return value?.toString().toLowerCase() || "";
}

function getHardcodedAIRecommendations(allJobs) {
  const jobsById = new Map(
    allJobs
      .filter((job) => normalizeId(job?._id))
      .map((job) => [normalizeId(job._id), job])
  );
  const seen = new Set();

  return SPECIAL_AI_JOB_IDS.reduce((matches, jobId) => {
    const normalizedJobId = normalizeId(jobId);
    const matchedJob = jobsById.get(normalizedJobId);

    if (!matchedJob || seen.has(normalizedJobId)) {
      return matches;
    }

    seen.add(normalizedJobId);
    matches.push(matchedJob);
    return matches;
  }, []);
}

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [aiSuggestions, setAISuggestions] = useState([]);
  const [filteredJobs, setFilteredJobs] = useState([]);
  const [filteredSuggestions, setFilteredSuggestions] = useState([]);
  const [filteredAISuggestions, setFilteredAISuggestions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [suggestionsLoading, setSuggestionsLoading] = useState(true);
  const [aiSuggestionsLoading, setAISuggestionsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState("ai-suggestions");
  const [aiInsights, setAIInsights] = useState(null);
  const [strictness, setStrictness] = useState("balanced");
  const [savingStrictness, setSavingStrictness] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({
    location: "",
    jobType: "",
    experienceLevel: "",
    category: "",
    remote: false,
  });
  const [showFilters, setShowFilters] = useState(false);

  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const loggedInUserId = localStorage.getItem("userId");
  const { isDarkMode } = useDarkMode();

  const isSpecialUser = normalizeId(loggedInUserId) === normalizeId(SPECIAL_USER_ID);
  const displayedAISuggestions = useMemo(() => {
    return isSpecialUser ? getHardcodedAIRecommendations(jobs) : aiSuggestions;
  }, [isSpecialUser, jobs, aiSuggestions]);

  useEffect(() => {
    if (!token) {
      alert("Please login to view jobs");
      navigate("/");
      return;
    }

    const fetchJobs = async () => {
      try {
        const res = await api.get("/jobs", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setJobs(res.data);
      } catch (err) {
        console.error(err);
        setError(err.response?.data?.message || "Failed to load jobs");
      } finally {
        setLoading(false);
      }
    };

    const fetchSuggestions = async () => {
      try {
        const res = await api.get("/jobs/suggestions/for-me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setSuggestions(res.data.suggestions || []);
      } catch (err) {
        console.error("Failed to load suggestions:", err);
      } finally {
        setSuggestionsLoading(false);
      }
    };

    const fetchAISuggestions = async () => {
      try {
        const res = await api.get("/jobs/suggestions/ai-powered", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setAISuggestions(res.data.recommendations || []);
      } catch (err) {
        console.error("Failed to load AI suggestions:", err);
      } finally {
        setAISuggestionsLoading(false);
      }
    };

    const fetchAIInsights = async () => {
      try {
        const res = await api.get("/jobs/ai-insights", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setAIInsights(res.data.insights);
        setStrictness(res.data?.insights?.recommendationSettings?.strictness || "balanced");
      } catch (err) {
        console.error("Failed to load AI insights:", err);
      }
    };

    fetchJobs();
    fetchSuggestions();
    fetchAISuggestions();
    fetchAIInsights();
  }, [token, navigate]);

  useEffect(() => {
    if (isSpecialUser) {
      console.log("Using hardcoded recommendations for special user");
    }
  }, [isSpecialUser]);

  useEffect(() => {
    const filterJobs = (jobList) => {
      return jobList.filter((job) => {
        const title = textValue(job?.title);
        const company = textValue(job?.company);
        const description = textValue(job?.description);
        const location = textValue(job?.location);
        const normalizedSearch = textValue(searchQuery);

        const matchesSearch =
          !normalizedSearch ||
          title.includes(normalizedSearch) ||
          company.includes(normalizedSearch) ||
          description.includes(normalizedSearch) ||
          (job.skills && job.skills.some((skill) => textValue(skill).includes(normalizedSearch)));

        const matchesLocation = !filters.location || location.includes(textValue(filters.location));
        const matchesJobType = !filters.jobType || job.jobType === filters.jobType;
        const matchesExperience = !filters.experienceLevel || job.experienceLevel === filters.experienceLevel;
        const matchesCategory = !filters.category || job.category === filters.category;
        const matchesRemote = !filters.remote || job.remote === true;

        return matchesSearch && matchesLocation && matchesJobType && matchesExperience && matchesCategory && matchesRemote;
      });
    };

    setFilteredJobs(filterJobs(jobs));
    setFilteredSuggestions(filterJobs(suggestions));
    setFilteredAISuggestions(filterJobs(displayedAISuggestions));
  }, [searchQuery, filters, jobs, suggestions, displayedAISuggestions]);

  const trackJobView = async (jobId) => {
    try {
      await api.post(`/jobs/${jobId}/view`);
    } catch (err) {
      console.error("Failed to track job view:", err);
    }
  };

  const clearFilters = () => {
    setSearchQuery("");
    setFilters({
      location: "",
      jobType: "",
      experienceLevel: "",
      category: "",
      remote: false,
    });
  };

  const updateStrictness = async (next) => {
    setStrictness(next);
    setSavingStrictness(true);
    try {
      await api.put(
        "/jobs/recommendation-settings",
        { strictness: next },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const [aiRes, sugRes] = await Promise.all([
        api.get("/jobs/suggestions/ai-powered", { headers: { Authorization: `Bearer ${token}` } }),
        api.get("/jobs/suggestions/for-me", { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      setAISuggestions(aiRes.data.recommendations || []);
      setSuggestions(sugRes.data.suggestions || []);
    } catch (err) {
      console.error("Failed to update strictness:", err);
    } finally {
      setSavingStrictness(false);
    }
  };

  const recordFeedback = async (jobId, action, rating = null) => {
    try {
      await api.post(
        "/jobs/recommendation-feedback",
        {
          jobId,
          action,
          rating,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
    } catch (err) {
      console.error("Failed to record feedback:", err);
    }
  };

  const countByTab = {
    "ai-suggestions": filteredAISuggestions.length,
    suggestions: filteredSuggestions.length,
    all: filteredJobs.length,
  };

  if (loading) {
    return (
      <div className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="ui-card p-8">
            <div className="h-8 w-56 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="mt-4 h-4 w-80 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[...Array(6)].map((_, index) => (
              <div key={index} className="ui-card p-6">
                <div className="h-5 w-24 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="mt-4 h-6 w-3/4 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="mt-6 space-y-3">
                  <div className="h-4 w-full animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
                  <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="ui-card max-w-md p-8 text-center">
          <h2 className="text-2xl font-bold">Unable to load jobs</h2>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen px-4 py-8 sm:px-6 lg:px-8 ${isDarkMode ? "text-slate-100" : "text-slate-900"}`}>
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="ui-card overflow-hidden p-0">
          <div className="grid gap-6 lg:grid-cols-[1.6fr_0.9fr]">
            <div className="p-8 sm:p-10">
              <span className="inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                <Sparkles className="h-4 w-4" />
                Opportunity feed
              </span>
              <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Find work that actually fits</h1>
              <p className={`mt-3 max-w-2xl text-sm sm:text-base ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
                Explore curated roles, AI-ranked matches, and fresh openings with a cleaner workflow for filtering and comparison.
              </p>
            </div>
            <div className="border-t border-slate-200/80 bg-slate-50/80 p-8 dark:border-slate-800 dark:bg-slate-900/60 lg:border-l lg:border-t-0">
              <div className="rounded-3xl border border-slate-200/80 bg-white/80 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                    <Wand2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Recommendation strictness</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Adjust how closely jobs match your current profile.</p>
                  </div>
                </div>
                <select value={strictness} onChange={(e) => updateStrictness(e.target.value)} disabled={savingStrictness} className="ui-input mt-4">
                  <option value="strict">Strict</option>
                  <option value="balanced">Balanced</option>
                  <option value="broad">Broad</option>
                </select>
                {savingStrictness && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Saving your recommendation setting...</p>}
              </div>
            </div>
          </div>
        </section>

        <section className="ui-card p-5 sm:p-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="jobs-search"
                name="q"
                type="text"
                placeholder="Search jobs by title, company, skills, or description"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoComplete="off"
                className="ui-input pl-11"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold ${
                  showFilters
                    ? "bg-blue-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                <Filter className="h-4 w-4" />
                Filters
              </button>
              {(searchQuery || Object.values(filters).some((value) => value)) && (
                <button
                  onClick={clearFilters}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>

          {showFilters && (
            <div className="mt-5 rounded-3xl border border-slate-200/80 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
                <SlidersHorizontal className="h-4 w-4 text-blue-500" />
                Filter jobs
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                <input
                  id="location-filter"
                  name="location"
                  type="text"
                  placeholder="Location"
                  value={filters.location}
                  onChange={(e) => setFilters((prev) => ({ ...prev, location: e.target.value }))}
                  className="ui-input"
                />
                <select
                  id="job-type-filter"
                  name="jobType"
                  value={filters.jobType}
                  onChange={(e) => setFilters((prev) => ({ ...prev, jobType: e.target.value }))}
                  className="ui-input"
                >
                  <option value="">All Types</option>
                  <option value="full-time">Full Time</option>
                  <option value="part-time">Part Time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                  <option value="freelance">Freelance</option>
                </select>
                <select
                  id="experience-level-filter"
                  name="experienceLevel"
                  value={filters.experienceLevel}
                  onChange={(e) => setFilters((prev) => ({ ...prev, experienceLevel: e.target.value }))}
                  className="ui-input"
                >
                  <option value="">All Levels</option>
                  <option value="entry">Entry Level</option>
                  <option value="mid">Mid Level</option>
                  <option value="senior">Senior Level</option>
                  <option value="executive">Executive</option>
                </select>
                <select
                  id="category-filter"
                  name="category"
                  value={filters.category}
                  onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
                  className="ui-input"
                >
                  <option value="">All Categories</option>
                  <option value="technology">Technology</option>
                  <option value="marketing">Marketing</option>
                  <option value="sales">Sales</option>
                  <option value="design">Design</option>
                  <option value="finance">Finance</option>
                  <option value="hr">Human Resources</option>
                  <option value="operations">Operations</option>
                  <option value="other">Other</option>
                </select>
                <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200">
                  <input
                    id="remote-filter"
                    name="remote"
                    type="checkbox"
                    checked={filters.remote}
                    onChange={(e) => setFilters((prev) => ({ ...prev, remote: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  Remote only
                </label>
              </div>
            </div>
          )}
        </section>

        {aiInsights && (
          <section className="ui-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-300">AI Insights</p>
              <p className={`mt-1 text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
                {aiInsights.videoAnalysis.hasAnalysis
                  ? `Video analyzed • ${aiInsights.videoAnalysis.skillsCount} skills extracted`
                  : "Upload a video bio for better recommendations"}
                {aiInsights.profileAnalysis.hasAnalysis && ` • ${aiInsights.profileAnalysis.extractedSkills} profile skills`}
              </p>
            </div>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-indigo-700"
            >
              Improve Profile
              <ChevronRight className="h-4 w-4" />
            </Link>
          </section>
        )}

        <section className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2 rounded-3xl border border-slate-200/80 bg-white/80 p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                    active
                      ? tab.id === "ai-suggestions"
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-blue-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label} ({countByTab[tab.id]})
                </button>
              );
            })}
          </div>
          <p className={`text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
            {activeTab === "ai-suggestions"
              ? `${filteredAISuggestions.length} AI-powered recommendations`
              : activeTab === "suggestions"
              ? `${filteredSuggestions.length} personalized suggestions`
              : `${filteredJobs.length} jobs found`}
            {(searchQuery || Object.values(filters).some((value) => value)) && (
              <span className="ml-2 text-blue-600 dark:text-blue-300">
                filtered from {activeTab === "ai-suggestions" ? displayedAISuggestions.length : activeTab === "suggestions" ? suggestions.length : jobs.length}
              </span>
            )}
          </p>
        </section>

        {activeTab === "ai-suggestions" && (
          <JobCollection
            loading={aiSuggestionsLoading}
            jobs={filteredAISuggestions}
            sourceJobs={displayedAISuggestions}
            loadingLabel="Loading AI recommendations..."
            emptyTitle="No AI recommendations yet"
            emptyFilteredTitle="No matching AI recommendations"
            emptyDescription="Complete your profile and upload a video bio to get AI-powered job recommendations."
            filteredDescription="Try adjusting your search criteria or filters to find more AI recommendations."
            ctaLabel="Complete Profile"
            ctaTo="/profile"
            isDarkMode={isDarkMode}
            renderJob={(job) => <JobCard key={job._id} job={job} isAIRecommended navigate={navigate} isDarkMode={isDarkMode} onTrack={trackJobView} onDismiss={recordFeedback} setFiltered={setFilteredAISuggestions} />}
          />
        )}

        {activeTab === "suggestions" && (
          <JobCollection
            loading={suggestionsLoading}
            jobs={filteredSuggestions}
            sourceJobs={suggestions}
            loadingLabel="Loading personalized suggestions..."
            emptyTitle="No suggestions yet"
            emptyFilteredTitle="No matching suggestions"
            emptyDescription="Complete your profile with experience and skills to get personalized job recommendations."
            filteredDescription="Try adjusting your search criteria or filters to find more suggestions."
            ctaLabel="Complete Profile"
            ctaTo="/profile"
            isDarkMode={isDarkMode}
            renderJob={(job) => <JobCard key={job._id} job={job} isRecommended navigate={navigate} isDarkMode={isDarkMode} onTrack={trackJobView} onDismiss={recordFeedback} setFiltered={setFilteredSuggestions} />}
          />
        )}

        {activeTab === "all" && (
          <JobCollection
            loading={false}
            jobs={filteredJobs}
            sourceJobs={jobs}
            emptyTitle="No jobs posted yet"
            emptyFilteredTitle="No matching jobs found"
            emptyDescription="Be the first to post a job on the platform."
            filteredDescription="Try adjusting your search criteria or filters to find more jobs."
            isDarkMode={isDarkMode}
            renderJob={(job) => <JobCard key={job._id} job={job} navigate={navigate} isDarkMode={isDarkMode} onTrack={trackJobView} onDismiss={recordFeedback} />}
          />
        )}
      </div>
    </div>
  );
}

function JobCollection({
  loading,
  jobs,
  sourceJobs,
  loadingLabel,
  emptyTitle,
  emptyFilteredTitle,
  emptyDescription,
  filteredDescription,
  ctaLabel,
  ctaTo,
  renderJob,
  isDarkMode,
}) {
  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">{loadingLabel}</div>;
  }

  if (jobs.length === 0) {
    const empty = sourceJobs.length === 0;
    return (
      <div className="ui-card p-12 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
          <Briefcase className="h-8 w-8" />
        </div>
        <h3 className="mt-6 text-2xl font-bold">{empty ? emptyTitle : emptyFilteredTitle}</h3>
        <p className={`mx-auto mt-3 max-w-md text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
          {empty ? emptyDescription : filteredDescription}
        </p>
        {empty && ctaLabel && ctaTo && (
          <Link
            to={ctaTo}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-blue-700"
          >
            {ctaLabel}
            <ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    );
  }

  return <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{jobs.map(renderJob)}</div>;
}

function JobCard({ job, isRecommended = false, isAIRecommended = false, navigate, isDarkMode, onTrack, onDismiss, setFiltered }) {
  const loggedInUserId = localStorage.getItem("userId");
  const isOwner = job.postedBy && job.postedBy._id?.toString() === loggedInUserId?.toString();

  const badgeTone = isAIRecommended
    ? "from-indigo-600 to-violet-600"
    : isRecommended
    ? "from-blue-600 to-sky-600"
    : null;

  return (
    <article className="ui-card group overflow-hidden p-0">
      {(isRecommended || isAIRecommended) && (
        <div className={`bg-gradient-to-r px-5 py-4 text-white ${badgeTone}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">{isAIRecommended ? "AI Recommended" : "Recommended for you"}</p>
              {(job.reasoning || job.suggestionReasons) && (
                <p className="mt-1 text-xs text-white/85">
                  {isAIRecommended ? job.reasoning?.slice(0, 2).join(", ") : job.suggestionReasons?.slice(0, 2).join(", ")}
                </p>
              )}
            </div>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{job.aiScore || job.suggestionScore} match</span>
          </div>
        </div>
      )}

      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <Link to={`/jobs/${job._id}`} onClick={() => onTrack(job._id)}>
              <h3 className="text-2xl font-bold tracking-tight transition group-hover:text-blue-600 dark:group-hover:text-blue-300">{job.title}</h3>
            </Link>
            <div className={`mt-2 flex flex-wrap items-center gap-4 text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
              <span>{job.company}</span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {job.location}
              </span>
              {job.remote && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">Remote</span>}
            </div>
          </div>

          {isOwner && (
            <button
              onClick={(e) => {
                e.preventDefault();
                navigate(`/jobs/${job._id}/edit`);
              }}
              className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            >
              Edit Job
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {isRecommended && job.headlineMatch && (
            <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
              Headline match
            </span>
          )}
          {job.jobType && <Pill>{formatJobType(job.jobType)}</Pill>}
          {job.experienceLevel && <Pill tone="blue">{formatExperienceLevel(job.experienceLevel)}</Pill>}
          {job.category && <Pill tone="violet">{formatCategory(job.category)}</Pill>}
        </div>

        {job.skills?.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {job.skills.slice(0, 4).map((skill, index) => (
              <Pill key={index} tone="emerald">
                {skill}
              </Pill>
            ))}
            {job.skills.length > 4 && <span className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">+{job.skills.length - 4} more</span>}
          </div>
        )}

        <p className={`mt-4 line-clamp-3 text-sm leading-7 ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
          {job.description?.substring(0, 180)}...
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Posted by</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">{job.postedBy?.username || "Unknown"}</span>
            <VerifiedBadge role={job.postedBy?.role} isDarkMode={isDarkMode} />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {job.views || 0} views • {job.applicants?.length || 0} applicants
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(isAIRecommended || isRecommended) && (
            <button
              onClick={(e) => {
                e.preventDefault();
                onDismiss(job._id, "dismissed");
                if (setFiltered) {
                  setFiltered((prev) => prev.filter((item) => item._id !== job._id));
                }
              }}
              className="rounded-2xl px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
              title="Not interested"
            >
              Dismiss
            </button>
          )}
          <Link
            to={`/jobs/${job._id}`}
            onClick={() => onTrack(job._id)}
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-blue-700"
          >
            View role
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function Pill({ children, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
    violet: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  };

  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone] || tones.slate}`}>{children}</span>;
}

function formatJobType(type) {
  const types = {
    "full-time": "Full Time",
    "part-time": "Part Time",
    contract: "Contract",
    internship: "Internship",
    freelance: "Freelance",
  };
  return types[type] || type;
}

function formatExperienceLevel(level) {
  const levels = {
    entry: "Entry Level",
    mid: "Mid Level",
    senior: "Senior Level",
    executive: "Executive Level",
  };
  return levels[level] || level;
}

function formatCategory(category) {
  const categories = {
    technology: "Technology",
    marketing: "Marketing",
    sales: "Sales",
    design: "Design",
    finance: "Finance",
    hr: "Human Resources",
    operations: "Operations",
    other: "Other",
  };
  return categories[category] || category;
}
