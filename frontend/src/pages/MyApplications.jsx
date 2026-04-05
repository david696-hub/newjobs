import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase, CalendarDays, ChevronRight, FileText, MapPin } from "lucide-react";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";

const statusColors = {
  applied: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  screen: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  interview: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  offer: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  hired: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300",
  rejected: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  withdrawn: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300",
};

export default function MyApplications() {
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/jobs/applications/me");
        setApplications(res.data?.items || []);
      } catch (err) {
        console.error("Failed to load applications", err);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const stats = useMemo(() => {
    return {
      total: applications.length,
      active: applications.filter((item) => !["rejected", "withdrawn", "hired"].includes(item.status)).length,
      interviews: applications.filter((item) => item.status === "interview").length,
      offers: applications.filter((item) => item.status === "offer").length,
    };
  }, [applications]);

  if (loading) {
    return (
      <div className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="ui-card p-8">
            <div className="h-8 w-56 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="mt-4 h-4 w-80 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            {[...Array(4)].map((_, index) => (
              <div key={index} className="ui-card p-6">
                <div className="h-4 w-20 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="mt-4 h-8 w-12 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen px-4 py-8 sm:px-6 lg:px-8 ${isDarkMode ? "text-slate-100" : "text-slate-900"}`}>
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="ui-card overflow-hidden p-0">
          <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
            <div className="p-8 sm:p-10">
              <span className="inline-flex items-center rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                Application Tracker
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">My Applications</h1>
              <p className={`mt-3 max-w-2xl text-sm sm:text-base ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
                Review every submission, monitor progress, and jump back into roles that are still moving.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => navigate("/jobs")}
                  className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-blue-700"
                >
                  Browse Jobs
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => navigate("/profile")}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Update Profile
                </button>
              </div>
            </div>
            <div className="border-t border-slate-200/80 bg-slate-50/80 p-8 dark:border-slate-800 dark:bg-slate-900/60 lg:border-l lg:border-t-0">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <StatCard label="Total" value={stats.total} />
                <StatCard label="Active" value={stats.active} />
                <StatCard label="Interviews" value={stats.interviews} />
                <StatCard label="Offers" value={stats.offers} />
              </div>
            </div>
          </div>
        </section>

        {applications.length === 0 ? (
          <section className="ui-card p-12 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
              <Briefcase className="h-8 w-8" />
            </div>
            <h2 className="mt-6 text-2xl font-bold">No applications yet</h2>
            <p className={`mx-auto mt-3 max-w-md text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
              When you apply to a role, it will appear here with its status history, cover letter, and screening responses.
            </p>
            <button
              onClick={() => navigate("/jobs")}
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-blue-700"
            >
              Find Jobs
            </button>
          </section>
        ) : (
          <div className="space-y-5">
            {applications.map((application) => (
              <section key={application._id} className="ui-card overflow-hidden p-0">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 p-6 dark:border-slate-800">
                  <div className="space-y-3">
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight">{application.jobId?.title || "Job deleted"}</h2>
                      <div className={`mt-2 flex flex-wrap items-center gap-4 text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
                        <span className="inline-flex items-center gap-2">
                          <Briefcase className="h-4 w-4" />
                          {application.jobId?.company || "Unknown company"}
                        </span>
                        {application.jobId?.location && (
                          <span className="inline-flex items-center gap-2">
                            <MapPin className="h-4 w-4" />
                            {application.jobId.location}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-2">
                          <CalendarDays className="h-4 w-4" />
                          Applied {new Date(application.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold capitalize ${statusColors[application.status] || statusColors.withdrawn}`}>
                      {application.status}
                    </div>
                  </div>

                  {application.jobId?._id && (
                    <button
                      onClick={() => navigate(`/jobs/${application.jobId._id}`)}
                      className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      View Job
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid gap-6 p-6 lg:grid-cols-[1.15fr_0.85fr]">
                  <div className="space-y-5">
                    {application.coverLetter && (
                      <div className="rounded-3xl border border-slate-200/80 bg-white/70 p-5 dark:border-slate-800 dark:bg-slate-900/60">
                        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                          <FileText className="h-4 w-4 text-blue-500" />
                          Cover Letter
                        </div>
                        <p className={`whitespace-pre-wrap text-sm leading-7 ${isDarkMode ? "text-slate-300" : "text-slate-700"}`}>
                          {application.coverLetter}
                        </p>
                      </div>
                    )}

                    {application.screeningResponses?.length > 0 && (
                      <div className="rounded-3xl border border-slate-200/80 bg-white/70 p-5 dark:border-slate-800 dark:bg-slate-900/60">
                        <h3 className="text-sm font-semibold">Screening Answers</h3>
                        <div className="mt-4 space-y-3">
                          {application.screeningResponses.map((response, index) => (
                            <div key={`${response.question}-${index}`} className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
                              <p className="font-medium">{response.question}</p>
                              <p className={`mt-2 text-sm ${isDarkMode ? "text-slate-300" : "text-slate-700"}`}>
                                {response.answer || "No answer provided"}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-5">
                    <div className="rounded-3xl border border-slate-200/80 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-900/60">
                      <h3 className="text-sm font-semibold">Status Timeline</h3>
                      {application.statusHistory?.length > 0 ? (
                        <div className="mt-4 space-y-3">
                          {application.statusHistory.map((entry, index) => (
                            <div key={`${entry.status}-${index}-${entry.changedAt}`} className="flex items-start gap-3">
                              <div className="mt-1 h-2.5 w-2.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                              <div>
                                <div className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusColors[entry.status] || statusColors.withdrawn}`}>
                                  {entry.status}
                                </div>
                                <p className={`mt-2 text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
                                  {new Date(entry.changedAt).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className={`mt-3 text-sm ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
                          No status history has been recorded yet.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white/80 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/60">
      <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{label}</div>
      <div className="mt-3 text-3xl font-extrabold tracking-tight">{value}</div>
    </div>
  );
}
