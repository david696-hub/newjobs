import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Briefcase,
  CalendarDays,
  FileText,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";
import VerifiedBadge from "../components/VerifiedBadge";
import Modal from "../components/ui/Modal";

export default function JobDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [existingApplication, setExistingApplication] = useState(null);
  const [applicationError, setApplicationError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [applicationForm, setApplicationForm] = useState({
    coverLetter: "",
    screeningResponses: [],
    cvFile: null,
  });

  const userId = localStorage.getItem("userId");
  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!token) {
      alert("Please login to view job details");
      navigate("/");
      return;
    }

    const load = async () => {
      try {
        const jobRes = await api.get(`/jobs/${id}`);
        setJob(jobRes.data);

        try {
          const applicationRes = await api.get(`/jobs/${id}/application`);
          setExistingApplication(applicationRes.data);
          setApplicationForm({
            coverLetter: applicationRes.data.coverLetter || "",
            screeningResponses: applicationRes.data.screeningResponses || [],
            cvFile: null,
          });
        } catch (err) {
          if (err.response?.status !== 404) {
            console.error("Failed to load application", err);
          }
        }

        try {
          await api.post(`/jobs/${id}/view`);
        } catch (err) {
          console.log("View tracking failed:", err);
        }
      } catch (err) {
        console.error(err);
        alert("Job not found");
        navigate("/jobs");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id, navigate, token]);

  const deadline = useMemo(() => formatDeadline(job?.deadline), [job?.deadline]);
  const salary = useMemo(() => formatSalary(job?.salary), [job?.salary]);
  const isOwner = job?.postedBy && job.postedBy._id?.toString() === userId?.toString();
  const alreadyApplied = Boolean(existingApplication && existingApplication.status !== "withdrawn");

  const openApplyModal = async () => {
    setApplicationError("");
    setSubmitSuccess(false);
    setShowApplyModal(true);

    if (!profile) {
      setProfileLoading(true);
      try {
        const res = await api.get("/auth/me");
        setProfile(res.data);
        setApplicationForm((prev) => ({
          ...prev,
          screeningResponses:
            prev.screeningResponses.length > 0
              ? prev.screeningResponses
              : (job?.screeningQuestions || []).map((question) => ({
                  question: question.question,
                  answer: "",
                  required: question.required !== false,
                })),
        }));
      } catch (err) {
        console.error("Failed to load profile", err);
        setApplicationError("We could not load your profile details.");
      } finally {
        setProfileLoading(false);
      }
    } else if (!existingApplication) {
      setApplicationForm((prev) => ({
        ...prev,
        screeningResponses: (job?.screeningQuestions || []).map((question) => ({
          question: question.question,
          answer: "",
          required: question.required !== false,
        })),
      }));
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this job?")) return;

    try {
      await api.delete(`/jobs/${id}`);
      alert("Job deleted");
      navigate("/jobs");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete job");
    }
  };

  const handleEdit = () => {
    navigate(`/jobs/${id}/edit`);
  };

  const updateScreeningAnswer = (question, answer) => {
    setApplicationForm((prev) => ({
      ...prev,
      screeningResponses: prev.screeningResponses.map((response) =>
        response.question === question ? { ...response, answer } : response
      ),
    }));
  };

  const handleApplySubmit = async (event) => {
    event.preventDefault();
    setApplying(true);
    setApplicationError("");

    try {
      const requiresCv = !profile?.cv && !applicationForm.cvFile;
      if (requiresCv) {
        setApplicationError("Please upload your CV to continue.");
        setApplying(false);
        return;
      }

      const missingRequired = applicationForm.screeningResponses.some(
        (response) => response.required !== false && !response.answer?.trim()
      );
      if (missingRequired) {
        setApplicationError("Please answer all required screening questions.");
        setApplying(false);
        return;
      }

      const formData = new FormData();
      formData.append("coverLetter", applicationForm.coverLetter || "");
      formData.append("screeningResponses", JSON.stringify(applicationForm.screeningResponses));
      if (applicationForm.cvFile) {
        formData.append("cv", applicationForm.cvFile);
      }

      const res = await api.post(`/jobs/${id}/apply`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setExistingApplication(res.data.application);
      if (applicationForm.cvFile) {
        setProfile((prev) => (prev ? { ...prev, cv: res.data.application?.cv || prev.cv } : prev));
      }
      setSubmitSuccess(true);
    } catch (err) {
      console.error(err);
      if (err.response?.data?.application) {
        setExistingApplication(err.response.data.application);
      }
      setApplicationError(err.response?.data?.message || "Failed to apply");
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">Loading job details...</div>;
  }
  if (!job) return null;

  return (
    <div className={`min-h-screen px-4 py-8 sm:px-6 lg:px-8 ${isDarkMode ? "text-slate-100" : "text-slate-900"}`}>
      <div className="mx-auto max-w-6xl space-y-6">
        <button
          onClick={() => navigate("/jobs")}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Jobs
        </button>

        <section className="ui-card overflow-hidden p-0">
          <div className="border-b border-slate-200/80 bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-500 p-8 text-white dark:border-slate-800">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div className="max-w-3xl">
                <div className="flex flex-wrap gap-2">
                  {job.jobType && <Badge>{formatJobType(job.jobType)}</Badge>}
                  {job.experienceLevel && <Badge>{formatExperienceLevel(job.experienceLevel)}</Badge>}
                  {job.category && <Badge>{formatCategory(job.category)}</Badge>}
                  {job.status === "active" && <Badge>Active</Badge>}
                </div>
                <h1 className="mt-5 text-4xl font-extrabold tracking-tight">{job.title}</h1>
                <p className="mt-2 text-lg text-blue-50">{job.company}</p>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-blue-100">
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    {job.location}
                  </span>
                  {job.remote && (
                    <span className="rounded-full bg-white/15 px-3 py-1 font-semibold text-white">Remote available</span>
                  )}
                  <span className="inline-flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    {job.applicants?.length || 0} applicants
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    {job.views || 0} views
                  </span>
                </div>
              </div>

              <div className="grid min-w-[220px] gap-4 rounded-3xl bg-white/10 p-5 backdrop-blur">
                {salary && <Metric label="Salary Range" value={salary} />}
                {deadline && <Metric label="Deadline" value={`${deadline.formatted}${deadline.isExpired ? " (Expired)" : ""}`} danger={deadline.isExpired} />}
              </div>
            </div>
          </div>

          <div className="grid gap-6 p-6 lg:grid-cols-[1.35fr_0.85fr]">
            <div className="space-y-6">
              <DetailCard title="Job Description" icon={FileText}>
                <div className={`${isDarkMode ? "text-slate-300" : "text-slate-700"} space-y-4 leading-7`}>
                  {job.description.split("\n").map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              </DetailCard>

              {job.skills?.length > 0 && (
                <DetailCard title="Required Skills" icon={Sparkles}>
                  <div className="flex flex-wrap gap-2">
                    {job.skills.map((skill, index) => (
                      <span
                        key={index}
                        className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </DetailCard>
              )}

              {job.screeningQuestions?.length > 0 && (
                <DetailCard title="Application Questions" icon={Briefcase}>
                  <div className="space-y-3">
                    {job.screeningQuestions.map((question, index) => (
                      <div key={`${question.question}-${index}`} className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
                        <p className="font-medium">{question.question}</p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {question.required !== false ? "Required question" : "Optional question"}
                        </p>
                      </div>
                    ))}
                  </div>
                </DetailCard>
              )}
            </div>

            <div className="space-y-6">
              <DetailCard title="Posted By" icon={Users}>
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 text-lg font-bold text-white">
                    {job.postedBy?.username?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {job.postedBy?.username}
                      <VerifiedBadge role={job.postedBy?.role} isDarkMode={isDarkMode} />
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{job.postedBy?.email}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                  Posted on{" "}
                  {new Date(job.createdAt).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              </DetailCard>

              <DetailCard title="Role Snapshot" icon={CalendarDays}>
                <div className="space-y-4 text-sm">
                  <InfoRow label="Location" value={job.location} />
                  <InfoRow label="Remote" value={job.remote ? "Yes" : "No"} />
                  <InfoRow label="Views" value={job.views || 0} />
                  <InfoRow label="Applicants" value={job.applicants?.length || 0} />
                  {salary && <InfoRow label="Salary" value={salary} />}
                </div>
              </DetailCard>

              <div className="ui-panel p-5">
                {isOwner ? (
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={handleEdit}
                      className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-sm font-semibold text-white hover:-translate-y-0.5 hover:bg-amber-600"
                    >
                      Edit Job
                    </button>
                    <button
                      onClick={handleDelete}
                      className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white hover:-translate-y-0.5 hover:bg-rose-700"
                    >
                      Delete Job
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      onClick={openApplyModal}
                      disabled={alreadyApplied || applying || (deadline && deadline.isExpired)}
                      className={`w-full rounded-2xl px-5 py-3 text-sm font-semibold text-white ${
                        alreadyApplied
                          ? "cursor-not-allowed bg-slate-400 dark:bg-slate-700"
                          : deadline && deadline.isExpired
                          ? "cursor-not-allowed bg-rose-500"
                          : "bg-emerald-600 hover:-translate-y-0.5 hover:bg-emerald-700"
                      }`}
                    >
                      {alreadyApplied
                        ? "Application Submitted"
                        : applying
                        ? "Submitting..."
                        : deadline && deadline.isExpired
                        ? "Application Deadline Passed"
                        : "Apply Now"}
                    </button>
                    {alreadyApplied && (
                      <button
                        onClick={() => navigate("/applications")}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Track Status
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      <Modal
        open={showApplyModal}
        onClose={() => {
          setShowApplyModal(false);
          setSubmitSuccess(false);
        }}
        title={submitSuccess ? "Application Submitted" : `Apply to ${job.title}`}
      >
        {submitSuccess ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
              Your application has been submitted successfully. You can track its status at any time.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => navigate("/applications")}
                className="rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Track Status
              </button>
              <button
                onClick={() => {
                  setShowApplyModal(false);
                  setSubmitSuccess(false);
                }}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleApplySubmit} className="space-y-5">
            {profileLoading ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Loading your profile...</p>
            ) : (
              <>
                <section className="rounded-3xl border border-slate-200/80 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-900/60">
                  <h3 className="text-sm font-semibold">Profile Info</h3>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <ReadOnlyField label="Username" value={profile?.username} />
                    <ReadOnlyField label="Email" value={profile?.email} />
                    <ReadOnlyField label="Headline" value={profile?.headline} />
                    <ReadOnlyField label="Location" value={profile?.location} />
                    <ReadOnlyField label="LinkedIn" value={profile?.socialLinks?.linkedin} />
                    <ReadOnlyField label="GitHub" value={profile?.socialLinks?.github} />
                    <ReadOnlyField label="Website" value={profile?.socialLinks?.website} />
                  </div>
                </section>

                <section>
                  <label className="mb-2 block text-sm font-semibold">CV Upload</label>
                  {profile?.cv && (
                    <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">
                      Existing CV found. Upload a new one only if you want to replace it.
                    </p>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(event) =>
                      setApplicationForm((prev) => ({
                        ...prev,
                        cvFile: event.target.files?.[0] || null,
                      }))
                    }
                    className="ui-input"
                  />
                </section>

                <section>
                  <label className="mb-2 block text-sm font-semibold">Cover Letter</label>
                  <textarea
                    rows={5}
                    value={applicationForm.coverLetter}
                    onChange={(event) =>
                      setApplicationForm((prev) => ({
                        ...prev,
                        coverLetter: event.target.value,
                      }))
                    }
                    placeholder="Tell the employer why you are a strong fit for this role."
                    className="ui-input min-h-[140px]"
                  />
                </section>

                {job.screeningQuestions?.length > 0 && (
                  <section className="space-y-4">
                    <h3 className="text-sm font-semibold">Screening Questions</h3>
                    {applicationForm.screeningResponses.map((response, index) => (
                      <div key={`${response.question}-${index}`}>
                        <label className="mb-2 block text-sm font-medium">
                          {response.question}
                          {response.required !== false ? " *" : ""}
                        </label>
                        <textarea
                          rows={3}
                          value={response.answer}
                          onChange={(event) => updateScreeningAnswer(response.question, event.target.value)}
                          className="ui-input min-h-[110px]"
                          placeholder="Type your answer here"
                        />
                      </div>
                    ))}
                  </section>
                )}

                {applicationError && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                    {applicationError}
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={applying}
                    className="rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {applying ? "Submitting..." : "Submit Application"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowApplyModal(false)}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
}

function DetailCard({ title, icon: Icon, children }) {
  return (
    <section className="ui-panel p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
          <Icon className="h-4 w-4" />
        </div>
        <h2 className="text-lg font-bold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Metric({ label, value, danger = false }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-100">{label}</div>
      <div className={`mt-2 text-lg font-bold ${danger ? "text-rose-100" : "text-white"}`}>{value}</div>
    </div>
  );
}

function Badge({ children }) {
  return <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-white">{children}</span>;
}

function ReadOnlyField({ label, value }) {
  return (
    <div className="rounded-2xl bg-white/80 p-4 dark:bg-slate-950/60">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</p>
      <p className="mt-2 text-sm">{value || "-"}</p>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 pb-3 last:border-b-0 last:pb-0 dark:border-slate-800">
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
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

function formatSalary(salary) {
  if (!salary || (!salary.min && !salary.max)) return null;
  const currency = salary.currency || "USD";
  if (salary.min && salary.max) return `${currency} ${salary.min.toLocaleString()} - ${salary.max.toLocaleString()}`;
  if (salary.min) return `${currency} ${salary.min.toLocaleString()}+`;
  if (salary.max) return `Up to ${currency} ${salary.max.toLocaleString()}`;
  return null;
}

function formatDeadline(deadline) {
  if (!deadline) return null;
  const date = new Date(deadline);
  const now = new Date();
  return {
    formatted: date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    isExpired: date < now,
  };
}
