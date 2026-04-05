// ROLE REQUEST PAGE - Users can request admin or employer roles
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";

export default function RoleRequestPage() {
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const [selectedRole, setSelectedRole] = useState("employer");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [myRequests, setMyRequests] = useState([]);
  const [fetchingRequests, setFetchingRequests] = useState(true);

  const token = localStorage.getItem("token");

  // Fetch user's existing requests
  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }
    fetchMyRequests();
  }, [token, navigate]);

  const fetchMyRequests = async () => {
    try {
      setFetchingRequests(true);
      const res = await api.get("/role-requests/my-requests");
      setMyRequests(res.data || []);
    } catch (err) {
      console.error("Error fetching requests:", err);
    } finally {
      setFetchingRequests(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const res = await api.post("/role-requests/submit", {
        requestedRole: selectedRole,
        reason: reason.trim(),
      });

      setMessage({
        type: "success",
        text: res.data.message || "Role request submitted successfully!",
      });
      setReason("");
      await fetchMyRequests();
    } catch (err) {
      const errorMsg = err.response?.data?.message || "Failed to submit request";
      setMessage({ type: "error", text: errorMsg });
      console.error("Error submitting request:", err);
    } finally {
      setLoading(false);
    }
  };

  // Check if user has pending request for any role
  const hasPendingRequest = myRequests.some((req) => req.status === "pending");

  return (
    <div className={`min-h-screen ${isDarkMode ? "bg-gray-900" : "bg-gray-50"}`}>
      <div className="max-w-2xl mx-auto p-6">
        {/* Header */}
        <div className="mb-8">
          <h1
            className={`text-3xl font-bold mb-2 ${
              isDarkMode ? "text-gray-200" : "text-gray-900"
            }`}
          >
            Request a Role
          </h1>
          <p
            className={`${isDarkMode ? "text-gray-400" : "text-gray-600"}`}
          >
            Apply to become an admin or employer on JobPortal
          </p>
        </div>

        {/* Message Display */}
        {message && (
          <div
            className={`mb-6 p-4 rounded-lg ${
              message.type === "success"
                ? isDarkMode
                  ? "bg-green-900 text-green-200 border border-green-700"
                  : "bg-green-50 text-green-800 border border-green-200"
                : isDarkMode
                ? "bg-red-900 text-red-200 border border-red-700"
                : "bg-red-50 text-red-800 border border-red-200"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Request Form */}
          <div className="lg:col-span-2">
            <form
              onSubmit={handleSubmit}
              className={`rounded-lg shadow-md p-6 ${
                isDarkMode ? "bg-gray-800" : "bg-white"
              }`}
            >
              {/* Role Selection */}
              <div className="mb-6">
                <label
                  className={`block text-sm font-semibold mb-3 ${
                    isDarkMode ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  Select Role
                </label>
                <div className="space-y-3">
                  {[
                    {
                      value: "employer",
                      label: "Employer",
                      description: "Post and manage job listings",
                    },
                    {
                      value: "admin",
                      label: "Admin",
                      description: "Manage platform and moderate content",
                    },
                  ].map((option) => (
                    <label
                      key={option.value}
                      className={`flex items-start p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                        selectedRole === option.value
                          ? isDarkMode
                            ? "border-blue-500 bg-blue-900"
                            : "border-blue-500 bg-blue-50"
                          : isDarkMode
                          ? "border-gray-600 hover:border-gray-500"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={option.value}
                        checked={selectedRole === option.value}
                        onChange={(e) => setSelectedRole(e.target.value)}
                        className="mt-1 w-4 h-4"
                      />
                      <div className="ml-4 flex-1">
                        <p
                          className={`font-semibold ${
                            isDarkMode ? "text-gray-200" : "text-gray-900"
                          }`}
                        >
                          {option.label}
                        </p>
                        <p
                          className={`text-sm ${
                            isDarkMode ? "text-gray-400" : "text-gray-600"
                          }`}
                        >
                          {option.description}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Reason Text Area */}
              <div className="mb-6">
                <label
                  className={`block text-sm font-semibold mb-2 ${
                    isDarkMode ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  Why do you want this role? (Optional)
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Tell us why you'd be a great fit for this role..."
                  maxLength={500}
                  rows={5}
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none ${
                    isDarkMode
                      ? "bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400"
                      : "bg-white border-gray-300 text-gray-900"
                  }`}
                />
                <p
                  className={`text-xs mt-2 ${
                    isDarkMode ? "text-gray-400" : "text-gray-500"
                  }`}
                >
                  {reason.length}/500 characters
                </p>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || hasPendingRequest}
                className={`w-full py-3 px-4 rounded-lg font-semibold transition-colors ${
                  loading || hasPendingRequest
                    ? isDarkMode
                      ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                      : "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : isDarkMode
                    ? "bg-blue-600 hover:bg-blue-700 text-white"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >
                {loading ? "Submitting..." : "Submit Request"}
              </button>

              {hasPendingRequest && (
                <p
                  className={`text-sm mt-3 ${
                    isDarkMode ? "text-yellow-400" : "text-yellow-600"
                  }`}
                >
                  You already have a pending request. Please wait for admin
                  review.
                </p>
              )}
            </form>
          </div>

          {/* Sidebar Info */}
          <div className="lg:col-span-1">
            {/* Requirements Card */}
            <div
              className={`rounded-lg shadow-md p-6 mb-6 ${
                isDarkMode ? "bg-gray-800" : "bg-white"
              }`}
            >
              <h3
                className={`text-lg font-semibold mb-4 ${
                  isDarkMode ? "text-gray-200" : "text-gray-900"
                }`}
              >
                Requirements
              </h3>
              <ul
                className={`text-sm space-y-2 ${
                  isDarkMode ? "text-gray-400" : "text-gray-600"
                }`}
              >
                <li className="flex items-start">
                  <span className="mr-2">✓</span>
                  <span>Active account</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2">✓</span>
                  <span>Verified email</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2">✓</span>
                  <span>Complete profile</span>
                </li>
              </ul>
            </div>

            {/* Your Requests */}
            {!fetchingRequests && (
              <div
                className={`rounded-lg shadow-md p-6 ${
                  isDarkMode ? "bg-gray-800" : "bg-white"
                }`}
              >
                <h3
                  className={`text-lg font-semibold mb-4 ${
                    isDarkMode ? "text-gray-200" : "text-gray-900"
                  }`}
                >
                  Your Requests
                </h3>
                {myRequests.length === 0 ? (
                  <p
                    className={`text-sm ${
                      isDarkMode ? "text-gray-400" : "text-gray-600"
                    }`}
                  >
                    No requests yet
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myRequests.map((req) => (
                      <div
                        key={req._id}
                        className={`p-3 rounded border ${
                          req.status === "pending"
                            ? isDarkMode
                              ? "bg-yellow-900 border-yellow-700"
                              : "bg-yellow-50 border-yellow-200"
                            : req.status === "approved"
                            ? isDarkMode
                              ? "bg-green-900 border-green-700"
                              : "bg-green-50 border-green-200"
                            : isDarkMode
                            ? "bg-red-900 border-red-700"
                            : "bg-red-50 border-red-200"
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <p
                            className={`font-semibold text-sm capitalize ${
                              req.status === "pending"
                                ? isDarkMode
                                  ? "text-yellow-200"
                                  : "text-yellow-800"
                                : req.status === "approved"
                                ? isDarkMode
                                  ? "text-green-200"
                                  : "text-green-800"
                                : isDarkMode
                                ? "text-red-200"
                                : "text-red-800"
                            }`}
                          >
                            {req.requestedRole}
                          </p>
                          <span
                            className={`text-xs capitalize font-semibold ${
                              req.status === "pending"
                                ? isDarkMode
                                  ? "text-yellow-300"
                                  : "text-yellow-700"
                                : req.status === "approved"
                                ? isDarkMode
                                  ? "text-green-300"
                                  : "text-green-700"
                                : isDarkMode
                                ? "text-red-300"
                                : "text-red-700"
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                        <p
                          className={`text-xs mt-2 ${
                            req.status === "pending"
                              ? isDarkMode
                                ? "text-yellow-300"
                                : "text-yellow-700"
                              : req.status === "approved"
                              ? isDarkMode
                                ? "text-green-300"
                                : "text-green-700"
                              : isDarkMode
                              ? "text-red-300"
                              : "text-red-700"
                          }`}
                        >
                          {new Date(req.createdAt).toLocaleDateString()}
                        </p>
                        {req.status === "rejected" && req.rejectionReason && (
                          <p
                            className={`text-xs mt-2 ${
                              isDarkMode
                                ? "text-red-300"
                                : "text-red-700"
                            }`}
                          >
                            Reason: {req.rejectionReason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
