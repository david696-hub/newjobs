import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";

export default function EditJob() {
  const [job, setJob] = useState({
    title: "",
    company: "",
    location: "",
    description: "",
    jobType: "",
    experienceLevel: "",
    skills: [],
    salary: "",
    remote: false,
    category: "",
    deadline: "",
    screeningQuestions: []
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const [screeningQuestionInput, setScreeningQuestionInput] = useState("");
  
  const navigate = useNavigate();
  const { id } = useParams();
  const { isDarkMode } = useDarkMode();
  const token = localStorage.getItem("token");
  const loggedInUserId = localStorage.getItem("userId");

  // Fetch job data on component mount
  useEffect(() => {
    const fetchJob = async () => {
      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const response = await api.get(`/jobs/${id}`);
        const jobData = response.data;
        
        // Check if user owns this job
        if (jobData.postedBy._id !== loggedInUserId) {
          setError("You are not authorized to edit this job");
          return;
        }

        setJob({
          title: jobData.title || "",
          company: jobData.company || "",
          location: jobData.location || "",
          description: jobData.description || "",
          jobType: jobData.jobType || "",
          experienceLevel: jobData.experienceLevel || "",
          skills: jobData.skills || [],
          salary: jobData.salary || "",
          remote: jobData.remote || false,
          category: jobData.category || "",
          deadline: jobData.deadline ? new Date(jobData.deadline).toISOString().split('T')[0] : "",
          screeningQuestions: jobData.screeningQuestions || []
        });
      } catch (err) {
        console.error("Fetch job error:", err);
        setError(err.response?.data?.message || "Failed to fetch job details");
      } finally {
        setLoading(false);
      }
    };

    fetchJob();
  }, [id, token, loggedInUserId, navigate]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setJob(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleAddSkill = () => {
    if (skillInput.trim() && !job.skills.includes(skillInput.trim())) {
      setJob(prev => ({
        ...prev,
        skills: [...prev.skills, skillInput.trim()]
      }));
      setSkillInput("");
    }
  };

  const handleRemoveSkill = (skillToRemove) => {
    setJob(prev => ({
      ...prev,
      skills: prev.skills.filter(skill => skill !== skillToRemove)
    }));
  };

  const handleAddScreeningQuestion = () => {
    const question = screeningQuestionInput.trim();
    if (!question) return;
    if (job.screeningQuestions.some((entry) => entry.question === question)) {
      setScreeningQuestionInput("");
      return;
    }
    setJob((prev) => ({
      ...prev,
      screeningQuestions: [...prev.screeningQuestions, { question, required: true }]
    }));
    setScreeningQuestionInput("");
  };

  const handleToggleScreeningRequired = (question) => {
    setJob((prev) => ({
      ...prev,
      screeningQuestions: prev.screeningQuestions.map((entry) =>
        entry.question === question ? { ...entry, required: !entry.required } : entry
      )
    }));
  };

  const handleRemoveScreeningQuestion = (question) => {
    setJob((prev) => ({
      ...prev,
      screeningQuestions: prev.screeningQuestions.filter((entry) => entry.question !== question)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const updateData = {
        title: job.title,
        company: job.company,
        location: job.location,
        description: job.description,
        jobType: job.jobType,
        experienceLevel: job.experienceLevel,
        skills: job.skills,
        salary: job.salary,
        remote: job.remote,
        category: job.category,
        deadline: job.deadline || null,
        screeningQuestions: job.screeningQuestions || []
      };

      await api.put(`/jobs/${id}`, updateData, {
        headers: { Authorization: `Bearer ${token}` }
      });

      alert("Job updated successfully!");
      navigate(`/jobs/${id}`);
    } catch (err) {
      console.error("Update job error:", err);
      setError(err.response?.data?.message || "Failed to update job");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={`flex justify-center items-center min-h-screen ${
        isDarkMode ? 'bg-gray-900' : 'bg-gray-100'
      }`}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error && !job.title) {
    return (
      <div className={`flex justify-center items-center min-h-screen ${
        isDarkMode ? 'bg-gray-900' : 'bg-gray-100'
      }`}>
        <div className={`p-6 rounded-lg shadow-md ${
          isDarkMode ? 'bg-gray-800 text-gray-200' : 'bg-white text-gray-900'
        }`}>
          <h2 className="text-xl font-bold mb-4 text-red-600">Error</h2>
          <p>{error}</p>
          <button 
            onClick={() => navigate('/jobs')}
            className="mt-4 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
          >
            Back to Jobs
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen p-6 ${
      isDarkMode ? 'bg-gray-900' : 'bg-gray-100'
    }`}>
      <div className="max-w-4xl mx-auto">
        <div className={`rounded-lg shadow-md p-8 ${
          isDarkMode ? 'bg-gray-800' : 'bg-white'
        }`}>
          <div className="flex items-center justify-between mb-6">
            <h1 className={`text-3xl font-bold ${
              isDarkMode ? 'text-gray-200' : 'text-gray-900'
            }`}>
              Edit Job Posting
            </h1>
            <button
              onClick={() => navigate(`/jobs/${id}`)}
              className={`px-4 py-2 rounded-lg transition-colors ${
                isDarkMode 
                  ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              Cancel
            </button>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="job-title" className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Job Title *
                </label>
                <input
                  id="job-title"
                  name="title"
                  type="text"
                  value={job.title}
                  onChange={handleInputChange}
                  required
                  autoComplete="off"
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                  placeholder="e.g. Senior Software Engineer"
                />
              </div>

              <div>
                <label htmlFor="job-company" className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Company *
                </label>
                <input
                  id="job-company"
                  name="company"
                  type="text"
                  value={job.company}
                  onChange={handleInputChange}
                  required
                  autoComplete="organization"
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                  placeholder="e.g. TechCorp Inc."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="job-location" className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Location *
                </label>
                <input
                  id="job-location"
                  name="location"
                  type="text"
                  value={job.location}
                  onChange={handleInputChange}
                  required
                  autoComplete="postal-code"
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                  placeholder="e.g. San Francisco, CA"
                />
              </div>

              <div>
                <label htmlFor="job-salary" className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Salary Range
                </label>
                <input
                  id="job-salary"
                  name="salary"
                  type="text"
                  value={job.salary}
                  onChange={handleInputChange}
                  autoComplete="off"
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                  placeholder="e.g. $80,000 - $120,000"
                />
              </div>
            </div>

            {/* Job Details */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label htmlFor="job-type" className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Job Type
                </label>
                <select
                  id="job-type"
                  name="jobType"
                  value={job.jobType}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600' 
                      : 'bg-white text-gray-900 border-gray-300'
                  }`}
                  autoComplete="off"
                >
                  <option value="">Select Type</option>
                  <option value="full-time">Full Time</option>
                  <option value="part-time">Part Time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                  <option value="freelance">Freelance</option>
                </select>
              </div>

              <div>
                <label htmlFor="experience-level" className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Experience Level
                </label>
                <select
                  id="experience-level"
                  name="experienceLevel"
                  value={job.experienceLevel}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600' 
                      : 'bg-white text-gray-900 border-gray-300'
                  }`}
                  autoComplete="off"
                >
                  <option value="">Select Level</option>
                  <option value="entry">Entry Level</option>
                  <option value="mid">Mid Level</option>
                  <option value="senior">Senior Level</option>
                  <option value="lead">Lead/Principal</option>
                  <option value="executive">Executive</option>
                </select>
              </div>

              <div>
                <label htmlFor="job-category" className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Category
                </label>
                <select
                  id="job-category"
                  name="category"
                  value={job.category}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600' 
                      : 'bg-white text-gray-900 border-gray-300'
                  }`}
                  autoComplete="off"
                >
                  <option value="">Select Category</option>
                  <option value="technology">Technology</option>
                  <option value="marketing">Marketing</option>
                  <option value="sales">Sales</option>
                  <option value="design">Design</option>
                  <option value="finance">Finance</option>
                  <option value="operations">Operations</option>
                  <option value="hr">Human Resources</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            {/* Remote Work and Deadline */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="remote"
                  name="remote"
                  checked={job.remote}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="remote" className={`ml-2 block text-sm ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Remote Work Available
                </label>
              </div>

              <div>
                <label htmlFor="job-deadline" className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Application Deadline
                </label>
                <input
                  id="job-deadline"
                  name="deadline"
                  type="date"
                  value={job.deadline}
                  onChange={handleInputChange}
                  autoComplete="off"
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600' 
                      : 'bg-white text-gray-900 border-gray-300'
                  }`}
                />
              </div>
            </div>

            {/* Skills */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${
                isDarkMode ? 'text-gray-300' : 'text-gray-700'
              }`}>
                Required Skills
              </label>
              <div className="flex gap-2 mb-3">
                <label htmlFor="skill-input" className="sr-only">Add skill</label>
                <input
                  id="skill-input"
                  name="skill"
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                  placeholder="Add a skill and press Enter"
                  autoComplete="off"
                  className={`flex-1 p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {job.skills.map((skill, index) => (
                  <span
                    key={index}
                    className={`inline-flex items-center px-3 py-1 rounded-full text-sm ${
                      isDarkMode 
                        ? 'bg-blue-900/50 text-blue-300' 
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      className="ml-2 text-red-500 hover:text-red-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Job Description */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${
                isDarkMode ? 'text-gray-300' : 'text-gray-700'
              }`}>
                Screening Questions
              </label>
              <div className="flex gap-2 mb-3">
                <label htmlFor="screening-question-input" className="sr-only">Add screening question</label>
                <input
                  id="screening-question-input"
                  type="text"
                  value={screeningQuestionInput}
                  onChange={(e) => setScreeningQuestionInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddScreeningQuestion())}
                  placeholder="Add a screening question"
                  autoComplete="off"
                  className={`flex-1 p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleAddScreeningQuestion}
                  className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Add
                </button>
              </div>
              <div className="space-y-2">
                {job.screeningQuestions.map((entry, index) => (
                  <div
                    key={`${entry.question}-${index}`}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${
                      isDarkMode ? 'border-gray-700 bg-gray-700/40' : 'border-gray-200 bg-gray-50'
                    }`}
                  >
                    <div>
                      <p className="font-medium">{entry.question}</p>
                      <label className="mt-1 flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={entry.required}
                          onChange={() => handleToggleScreeningRequired(entry.question)}
                        />
                        Required
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveScreeningQuestion(entry.question)}
                      className="text-sm font-semibold text-red-500 hover:text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Job Description */}
            <div>
              <label htmlFor="job-description" className={`block text-sm font-medium mb-2 ${
                isDarkMode ? 'text-gray-300' : 'text-gray-700'
              }`}>
                Job Description *
              </label>
              <textarea
                id="job-description"
                name="description"
                value={job.description}
                onChange={handleInputChange}
                required
                rows={8}
                className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  isDarkMode 
                    ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                    : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                }`}
                placeholder="Describe the job responsibilities, requirements, and company culture..."
                autoComplete="off"
              />
            </div>

            {/* Submit Button */}
            <div className="flex gap-4 pt-6">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
              >
                {saving ? "Updating Job..." : "Update Job"}
              </button>
              <button
                type="button"
                onClick={() => navigate(`/jobs/${id}`)}
                className={`px-6 py-3 rounded-lg transition-colors font-medium ${
                  isDarkMode 
                    ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' 
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
