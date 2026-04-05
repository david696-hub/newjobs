import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";

export default function AIInsightsDashboard() {
  const [insights, setInsights] = useState(null);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(false);
  const token = localStorage.getItem("token");
  const { isDarkMode } = useDarkMode();

  useEffect(() => {
    const fetchInsights = async () => {
      try {
        const res = await api.get("/jobs/ai-insights", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setInsights(res.data.insights);
        setSettings(res.data.insights.recommendationSettings);
      } catch (err) {
        console.error("Failed to load AI insights:", err);
        setError("Failed to load AI insights");
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchInsights();
  }, [token]);

  const updateSettings = async (newSettings) => {
    setUpdating(true);
    try {
      const res = await api.put("/jobs/recommendation-settings", newSettings, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSettings(res.data.settings);
    } catch (err) {
      console.error("Failed to update settings:", err);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8 text-center">
        <div className="mb-4 text-rose-600 dark:text-rose-300">{error}</div>
        <button onClick={() => window.location.reload()} className="rounded-2xl bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6">
      <div className="text-center">
        <h1 className="mb-2 text-3xl font-bold">AI Insights Dashboard</h1>
        <p className={`${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
          Understand how AI analyzes your profile and generates job recommendations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <InsightStatCard
          title="Video Analysis"
          icon="Video"
          tone="purple"
          rows={[
            { label: "Status", value: insights?.videoAnalysis.hasAnalysis ? "Analyzed" : "Pending", status: insights?.videoAnalysis.hasAnalysis ? "success" : "warning" },
            { label: "Skills Found", value: insights?.videoAnalysis.skillsCount || 0 },
            { label: "Confidence", value: `${Math.round((insights?.videoAnalysis.confidence || 0) * 100)}%` },
          ]}
        />
        <InsightStatCard
          title="Profile Analysis"
          icon="Profile"
          tone="blue"
          rows={[
            { label: "Status", value: insights?.profileAnalysis.hasAnalysis ? "Analyzed" : "Pending", status: insights?.profileAnalysis.hasAnalysis ? "success" : "warning" },
            { label: "Skills Found", value: insights?.profileAnalysis.extractedSkills || 0 },
            { label: "Specializations", value: insights?.profileAnalysis.specializations || 0 },
          ]}
        />
        <InsightStatCard
          title="Behavior Insights"
          icon="Behavior"
          tone="emerald"
          rows={[
            { label: "Categories Viewed", value: insights?.behaviorInsights.categoriesViewed || 0 },
            { label: "Job Types Applied", value: insights?.behaviorInsights.appliedJobTypes || 0 },
            { label: "Engagement Data", value: insights?.behaviorInsights.engagementData || 0 },
          ]}
        />
        <InsightStatCard
          title="Feedback"
          icon="Feedback"
          tone="amber"
          rows={[
            { label: "Total Feedback", value: insights?.feedbackCount || 0 },
            { label: "AI Enabled", value: settings?.aiEnabled ? "Yes" : "No", status: settings?.aiEnabled ? "success" : "danger" },
            { label: "Update Frequency", value: settings?.updateFrequency || "Weekly" },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="ui-card p-6">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-bold">Video Bio Analysis</h2>
            <div className="text-3xl">Video</div>
          </div>

          {insights?.videoAnalysis.hasAnalysis ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-900/60">
                <h3 className="mb-2 font-semibold">AI Summary</h3>
                <p className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
                  {insights.videoAnalysis.summary || "No summary available"}
                </p>
              </div>

              <div>
                <h3 className="mb-3 font-semibold">Analysis Details</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <DetailLine label="Skills Identified" value={insights.videoAnalysis.skillsCount} />
                  <DetailLine label="Personality Traits" value={insights.videoAnalysis.personalityTraits} />
                  <DetailLine label="Confidence Score" value={`${Math.round((insights.videoAnalysis.confidence || 0) * 100)}%`} />
                  <DetailLine
                    label="Last Analyzed"
                    value={insights.videoAnalysis.lastAnalyzed ? new Date(insights.videoAnalysis.lastAnalyzed).toLocaleDateString() : "Never"}
                  />
                </div>
              </div>
            </div>
          ) : (
            <EmptyCard
              title="No Video Bio Analysis Yet"
              description="Upload a video bio to get AI-powered insights about your skills and personality."
              ctaTo="/profile"
              ctaLabel="Upload Video Bio"
            />
          )}
        </section>

        <section className="ui-card p-6">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-bold">Profile Analysis</h2>
            <div className="text-3xl">Profile</div>
          </div>

          {insights?.profileAnalysis.hasAnalysis ? (
            <div className="space-y-4">
              <div>
                <h3 className="mb-3 font-semibold">Analysis Results</h3>
                <div className="grid grid-cols-1 gap-3 text-sm">
                  <DetailRow label="Extracted Skills" value={insights.profileAnalysis.extractedSkills} />
                  <DetailRow label="Specializations" value={insights.profileAnalysis.specializations} />
                  <DetailRow label="Confidence Score" value={`${Math.round((insights.profileAnalysis.confidence || 0) * 100)}%`} />
                  <DetailRow
                    label="Last Analyzed"
                    value={insights.profileAnalysis.lastAnalyzed ? new Date(insights.profileAnalysis.lastAnalyzed).toLocaleDateString() : "Never"}
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-blue-50 p-4 dark:bg-blue-500/10">
                <h3 className="mb-2 font-semibold text-blue-800 dark:text-blue-300">Recommendations</h3>
                <p className="text-sm text-blue-700 dark:text-blue-200">
                  Keep your experience and education updated for stronger recommendation quality.
                </p>
              </div>
            </div>
          ) : (
            <EmptyCard
              title="Profile Analysis Needed"
              description="Complete your profile to get AI insights about your professional background."
              ctaTo="/profile"
              ctaLabel="Complete Profile"
            />
          )}
        </section>
      </div>

      <section className="ui-card p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold">AI Recommendation Settings</h2>
          <div className="text-3xl">Settings</div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center">
              <input
                type="checkbox"
                checked={settings?.aiEnabled !== false}
                onChange={(e) => updateSettings({ enableAIRecommendations: e.target.checked })}
                className="mr-3 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                disabled={updating}
              />
              <span className={`${isDarkMode ? "text-slate-200" : "text-slate-700"} font-medium`}>Enable AI Recommendations</span>
            </label>
            <p className="ml-7 text-sm text-slate-500 dark:text-slate-400">Use AI analysis for personalized job recommendations.</p>
          </div>

          <Field label="Update Frequency">
            <select
              id="ai-update-frequency"
              name="updateFrequency"
              value={settings?.updateFrequency || "weekly"}
              onChange={(e) => updateSettings({ updateFrequency: e.target.value })}
              className="ui-input"
              disabled={updating}
              autoComplete="off"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            <p className="text-sm text-slate-500 dark:text-slate-400">How often to refresh your recommendations.</p>
          </Field>

          <Field label="Maximum Recommendations">
            <input
              id="ai-max-recommendations"
              name="maxRecommendations"
              type="number"
              min="5"
              max="50"
              value={settings?.maxRecommendations || 10}
              onChange={(e) => updateSettings({ maxRecommendations: parseInt(e.target.value) })}
              className="ui-input"
              disabled={updating}
              autoComplete="off"
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">Number of AI recommendations to show (5-50).</p>
          </Field>

          <Field label="Minimum Match Score">
            <input
              id="ai-min-match-score"
              name="minMatchScore"
              type="number"
              min="0"
              max="100"
              value={settings?.minMatchScore || 30}
              onChange={(e) => updateSettings({ minMatchScore: parseInt(e.target.value) })}
              className="ui-input"
              disabled={updating}
              autoComplete="off"
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">Only show jobs with match score above this threshold.</p>
          </Field>
        </div>

        {updating && (
          <div className="mt-4 text-center text-blue-600 dark:text-blue-300">
            Updating settings...
          </div>
        )}
      </section>

      <div className="flex justify-center gap-4">
        <Link to="/jobs" className="rounded-2xl bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700">
          View AI Recommendations
        </Link>
        <Link
          to="/profile"
          className="rounded-2xl border border-slate-200 bg-white px-6 py-3 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Improve Profile
        </Link>
      </div>
    </div>
  );
}

function InsightStatCard({ title, icon, tone = "blue", rows }) {
  const tones = {
    purple: "from-purple-50 to-purple-100 border-purple-200 dark:from-purple-500/10 dark:to-purple-500/5 dark:border-purple-500/20",
    blue: "from-blue-50 to-blue-100 border-blue-200 dark:from-blue-500/10 dark:to-blue-500/5 dark:border-blue-500/20",
    emerald: "from-emerald-50 to-emerald-100 border-emerald-200 dark:from-emerald-500/10 dark:to-emerald-500/5 dark:border-emerald-500/20",
    amber: "from-amber-50 to-amber-100 border-amber-200 dark:from-amber-500/10 dark:to-amber-500/5 dark:border-amber-500/20",
  };
  return (
    <div className={`rounded-3xl border bg-gradient-to-br p-6 ${tones[tone] || tones.blue}`}>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-semibold">{title}</h3>
        <div className="text-xl">{icon}</div>
      </div>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4 text-sm">
            <span className="text-slate-500 dark:text-slate-400">{row.label}:</span>
            <span
              className={`font-medium ${
                row.status === "success"
                  ? "text-emerald-600 dark:text-emerald-300"
                  : row.status === "warning"
                  ? "text-amber-600 dark:text-amber-300"
                  : row.status === "danger"
                  ? "text-rose-600 dark:text-rose-300"
                  : "text-slate-800 dark:text-slate-100"
              }`}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DetailLine({ label, value }) {
  return (
    <div>
      <span className="text-slate-500 dark:text-slate-400">{label}:</span>
      <span className="ml-2 font-medium">{value}</span>
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-900/60">
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function EmptyCard({ title, description, ctaTo, ctaLabel }) {
  return (
    <div className="py-8 text-center">
      <h3 className="mb-2 text-lg font-semibold">{title}</h3>
      <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">{description}</p>
      <Link to={ctaTo} className="inline-block rounded-2xl bg-blue-600 px-6 py-2 text-white hover:bg-blue-700">
        {ctaLabel}
      </Link>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>
      {children}
    </div>
  );
}
