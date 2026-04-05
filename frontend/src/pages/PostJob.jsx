import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";
import Button from "../components/ui/Button";

export default function PostJob() {
  const [jobData, setJobData] = useState({
    title: "",
    company: "",
    location: "",
    description: "",
    jobType: "",
    experienceLevel: "",
    skills: [],
    salary: {
      min: "",
      max: "",
      currency: "USD"
    },
    remote: false,
    category: "",
    deadline: "",
    screeningQuestions: []
  });
  const [skillInput, setSkillInput] = useState("");
  const [screeningQuestionInput, setScreeningQuestionInput] = useState("");
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    if (name.startsWith('salary.')) {
      const salaryField = name.split('.')[1];
      setJobData(prev => ({
        ...prev,
        salary: {
          ...prev.salary,
          [salaryField]: value
        }
      }));
    } else {
      setJobData(prev => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : value
      }));
    }
  };

  const handleAddSkill = () => {
    if (skillInput.trim() && !jobData.skills.includes(skillInput.trim())) {
      setJobData(prev => ({
        ...prev,
        skills: [...prev.skills, skillInput.trim()]
      }));
      setSkillInput("");
    }
  };

  const handleRemoveSkill = (skillToRemove) => {
    setJobData(prev => ({
      ...prev,
      skills: prev.skills.filter(skill => skill !== skillToRemove)
    }));
  };

  const handleAddScreeningQuestion = () => {
    const question = screeningQuestionInput.trim();
    if (!question) return;
    if (jobData.screeningQuestions.some((entry) => entry.question === question)) {
      setScreeningQuestionInput("");
      return;
    }
    setJobData((prev) => ({
      ...prev,
      screeningQuestions: [...prev.screeningQuestions, { question, required: true }]
    }));
    setScreeningQuestionInput("");
  };

  const handleToggleScreeningRequired = (question) => {
    setJobData((prev) => ({
      ...prev,
      screeningQuestions: prev.screeningQuestions.map((entry) =>
        entry.question === question ? { ...entry, required: !entry.required } : entry
      )
    }));
  };

  const handleRemoveScreeningQuestion = (question) => {
    setJobData((prev) => ({
      ...prev,
      screeningQuestions: prev.screeningQuestions.filter((entry) => entry.question !== question)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/");
      return;
    }

    try {
      // Prepare job data for submission
      const submitData = {
        title: jobData.title,
        company: jobData.company,
        location: jobData.location,
        description: jobData.description,
        jobType: jobData.jobType || 'full-time',
        experienceLevel: jobData.experienceLevel || 'mid',
        skills: jobData.skills,
        remote: jobData.remote,
        category: jobData.category || 'other',
        deadline: jobData.deadline || null,
        screeningQuestions: jobData.screeningQuestions
      };

      // Add salary if provided
      if (jobData.salary.min || jobData.salary.max) {
        submitData.salary = {
          min: jobData.salary.min ? parseInt(jobData.salary.min) : undefined,
          max: jobData.salary.max ? parseInt(jobData.salary.max) : undefined,
          currency: jobData.salary.currency
        };
      }

      await api.post("/jobs", submitData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      alert("Job posted successfully!");
      navigate("/jobs");
    } catch (err) {
      console.error("Post job error:", err);
      alert(err.response?.data?.message || "Failed to post job");
    } finally {
      setLoading(false);
    }
  };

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
              Post a New Job
            </h1>
            <Button variant="secondary" onClick={() => navigate('/jobs')}>Cancel</Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Job Title *
                </label>
                <input
                  type="text"
                  name="title"
                  value={jobData.title}
                  onChange={handleInputChange}
                  required
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                  placeholder="e.g. Senior Software Engineer"
                />
              </div>

              <div>
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Company *
                </label>
                <input
                  type="text"
                  name="company"
                  value={jobData.company}
                  onChange={handleInputChange}
                  required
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
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Location *
                </label>
                <input
                  type="text"
                  name="location"
                  value={jobData.location}
                  onChange={handleInputChange}
                  required
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                  placeholder="e.g. San Francisco, CA"
                />
              </div>

              <div className="flex items-center pt-8">
                <input
                  type="checkbox"
                  id="remote"
                  name="remote"
                  checked={jobData.remote}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="remote" className={`ml-2 block text-sm ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Remote Work Available
                </label>
              </div>
            </div>

            {/* Job Details */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Job Type
                </label>
                <select
                  name="jobType"
                  value={jobData.jobType}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600' 
                      : 'bg-white text-gray-900 border-gray-300'
                  }`}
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
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Experience Level
                </label>
                <select
                  name="experienceLevel"
                  value={jobData.experienceLevel}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600' 
                      : 'bg-white text-gray-900 border-gray-300'
                  }`}
                >
                  <option value="">Select Level</option>
                  <option value="entry">Entry Level</option>
                  <option value="mid">Mid Level</option>
                  <option value="senior">Senior Level</option>
                  <option value="executive">Executive</option>
                </select>
              </div>

              <div>
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Category
                </label>
                <select
                  name="category"
                  value={jobData.category}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600' 
                      : 'bg-white text-gray-900 border-gray-300'
                  }`}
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

            {/* Salary Range */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Minimum Salary
                </label>
                <input
                  type="number"
                  name="salary.min"
                  value={jobData.salary.min}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                  placeholder="e.g. 80000"
                />
              </div>

              <div>
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Maximum Salary
                </label>
                <input
                  type="number"
                  name="salary.max"
                  value={jobData.salary.max}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                      : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                  }`}
                  placeholder="e.g. 120000"
                />
              </div>

              <div>
                <label className={`block text-sm font-medium mb-2 ${
                  isDarkMode ? 'text-gray-300' : 'text-gray-700'
                }`}>
                  Currency
                </label>
                <select
                  name="salary.currency"
                  value={jobData.salary.currency}
                  onChange={handleInputChange}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    isDarkMode 
                      ? 'bg-gray-700 text-gray-200 border-gray-600' 
                      : 'bg-white text-gray-900 border-gray-300'
                  }`}
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="CAD">CAD</option>
                  <option value="AUD">AUD</option>
                </select>
              </div>
            </div>

            {/* Application Deadline */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${
                isDarkMode ? 'text-gray-300' : 'text-gray-700'
              }`}>
                Application Deadline (Optional)
              </label>
              <input
                type="date"
                name="deadline"
                value={jobData.deadline}
                onChange={handleInputChange}
                className={`w-full md:w-1/3 p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  isDarkMode 
                    ? 'bg-gray-700 text-gray-200 border-gray-600' 
                    : 'bg-white text-gray-900 border-gray-300'
                }`}
              />
            </div>

            {/* Skills */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${
                isDarkMode ? 'text-gray-300' : 'text-gray-700'
              }`}>
                Required Skills
              </label>
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                  placeholder="Add a skill and press Enter"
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
                {jobData.skills.map((skill, index) => (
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
                <input
                  type="text"
                  value={screeningQuestionInput}
                  onChange={(e) => setScreeningQuestionInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddScreeningQuestion())}
                  placeholder="Add a screening question"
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
                {jobData.screeningQuestions.map((entry, index) => (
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
              <label className={`block text-sm font-medium mb-2 ${
                isDarkMode ? 'text-gray-300' : 'text-gray-700'
              }`}>
                Job Description *
              </label>
              <textarea
                name="description"
                value={jobData.description}
                onChange={handleInputChange}
                required
                rows={8}
                className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  isDarkMode 
                    ? 'bg-gray-700 text-gray-200 border-gray-600 placeholder-gray-400' 
                    : 'bg-white text-gray-900 border-gray-300 placeholder-gray-500'
                }`}
                placeholder="Describe the job responsibilities, requirements, qualifications, and company culture..."
              />
            </div>

            {/* Submit Button */}
            <div className="flex gap-4 pt-6">
              <Button type="submit" className="flex-1" disabled={loading}>
                {loading ? 'Posting Job...' : 'Post Job'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => navigate('/jobs')}>Cancel</Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
