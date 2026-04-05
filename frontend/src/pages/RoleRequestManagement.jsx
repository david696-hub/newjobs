// ROLE REQUEST MANAGEMENT - Admin can approve/reject role requests
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";
import VerifiedBadge from "../components/VerifiedBadge";

export default function RoleRequestManagement() {
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({});
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [message, setMessage] = useState("");

  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }
    fetchRequests();
  }, [token, filter, page, navigate]);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const params = {
        status: filter === "all" ? "" : filter,
        page,
        limit: 10,
      };
      const res = await api.get("/role-requests/all", { params });
      setRequests(res.data.requests || []);
      setPagination(res.data.pagination || {});
    } catch (err) {
      console.error("Error fetching requests:", err);
      setMessage({
        type: "error",
        text: "Failed to fetch role requests",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (requestId) => {
    setActionLoading(requestId);
    setMessage("");
    try {
      const res = await api.patch(`/role-requests/${requestId}/approve`);
      setMessage({
        type: "success",
        text: "Request approved successfully!",
      });
      await fetchRequests();
    } catch (err) {
      const errorMsg = err.response?.data?.message || "Failed to approve request";
      setMessage({ type: "error", text: errorMsg });
      console.error("Error approving request:", err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (requestId) => {
    if (!rejectReason.trim()) {
      setMessage({
        type: "error",
        text: "Please provide a rejection reason",
      });
      return;
    }

    setActionLoading(requestId);
    setMessage("");
    try {
      await api.patch(`/role-requests/${requestId}/reject`, {
        rejectionReason: rejectReason.trim(),
      });
      setMessage({
        type: "success",
        text: "Request rejected successfully!",
      });
      setRejectingId(null);
      setRejectReason("");
      await fetchRequests();
    } catch (err) {
      const errorMsg = err.response?.data?.message || "Failed to reject request";
      setMessage({ type: "error", text: errorMsg });
      console.error("Error rejecting request:", err);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className={`min-h-screen ${isDarkMode ? "bg-gray-900" : "bg-gray-50"}`}>
      <div className="max-w-6xl mx-auto p-6">
        {/* Header */}
        <div className="mb-8">
          <h1
            className={`text-3xl font-bold mb-2 ${
              isDarkMode ? "text-gray-200" : "text-gray-900"
            }`}
          >
            Role Request Management
          </h1>
          <p
            className={`${isDarkMode ? "text-gray-400" : "text-gray-600"}`}
          >
            Review and manage user requests for admin and employer roles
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

        {/* Filter Tabs */}
        <div
          className={`mb-6 flex space-x-4 border-b ${
            isDarkMode ? "border-gray-700" : "border-gray-200"
          }`}
        >
          {[
            { value: "pending", label: "Pending" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
            { value: "all", label: "All" },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setFilter(tab.value);
                setPage(1);
              }}
              className={`px-4 py-2 font-semibold transition-colors border-b-2 ${
                filter === tab.value
                  ? isDarkMode
                    ? "border-blue-500 text-blue-400"
                    : "border-blue-600 text-blue-600"
                  : isDarkMode
                  ? "border-transparent text-gray-400 hover:text-gray-300"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Requests Table */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div
              className={`animate-spin rounded-full h-12 w-12 border-b-2 ${
                isDarkMode ? "border-blue-400" : "border-blue-600"
              }`}
            ></div>
          </div>
        ) : requests.length === 0 ? (
          <div
            className={`text-center py-12 rounded-lg ${
              isDarkMode ? "bg-gray-800" : "bg-white"
            }`}
          >
            <p
              className={`text-lg ${
                isDarkMode ? "text-gray-400" : "text-gray-600"
              }`}
            >
              No requests found
            </p>
          </div>
        ) : (
          <div
            className={`rounded-lg shadow-md overflow-hidden ${
              isDarkMode ? "bg-gray-800" : "bg-white"
            }`}
          >
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead
                  className={`${
                    isDarkMode ? "bg-gray-700" : "bg-gray-100"
                  } border-b ${isDarkMode ? "border-gray-600" : "border-gray-200"}`}
                >
                  <tr>
                    <th
                      className={`px-6 py-3 text-left text-sm font-semibold ${
                        isDarkMode ? "text-gray-300" : "text-gray-900"
                      }`}
                    >
                      User
                    </th>
                    <th
                      className={`px-6 py-3 text-left text-sm font-semibold ${
                        isDarkMode ? "text-gray-300" : "text-gray-900"
                      }`}
                    >
                      Role Requested
                    </th>
                    <th
                      className={`px-6 py-3 text-left text-sm font-semibold ${
                        isDarkMode ? "text-gray-300" : "text-gray-900"
                      }`}
                    >
                      Status
                    </th>
                    <th
                      className={`px-6 py-3 text-left text-sm font-semibold ${
                        isDarkMode ? "text-gray-300" : "text-gray-900"
                      }`}
                    >
                      Date
                    </th>
                    {filter === "pending" && (
                      <th
                        className={`px-6 py-3 text-left text-sm font-semibold ${
                          isDarkMode ? "text-gray-300" : "text-gray-900"
                        }`}
                      >
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr
                      key={request._id}
                      className={`border-b transition-colors ${
                        isDarkMode
                          ? "border-gray-600 hover:bg-gray-700"
                          : "border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <td className={`px-6 py-4 ${isDarkMode ? "text-gray-200" : "text-gray-900"}`}>
                        <div className="flex items-center space-x-3">
                          <img
                            src={
                              request.user.profilePicture ||
                              "/default-profile.png"
                            }
                            alt={request.user.username}
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          <div>
                            <p className="font-semibold flex flex-wrap items-center gap-2">
                              {request.user.username}
                              <VerifiedBadge role={request.user.role} isDarkMode={isDarkMode} />
                            </p>
                            <p
                              className={`text-xs ${
                                isDarkMode ? "text-gray-400" : "text-gray-600"
                              }`}
                            >
                              {request.user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={`px-6 py-4 capitalize ${isDarkMode ? "text-gray-200" : "text-gray-900"}`}>
                        {request.requestedRole}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold capitalize ${
                            request.status === "pending"
                              ? isDarkMode
                                ? "bg-yellow-900 text-yellow-200"
                                : "bg-yellow-100 text-yellow-800"
                              : request.status === "approved"
                              ? isDarkMode
                                ? "bg-green-900 text-green-200"
                                : "bg-green-100 text-green-800"
                              : isDarkMode
                              ? "bg-red-900 text-red-200"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {request.status}
                        </span>
                      </td>
                      <td
                        className={`px-6 py-4 text-sm ${
                          isDarkMode ? "text-gray-400" : "text-gray-600"
                        }`}
                      >
                        {new Date(request.createdAt).toLocaleDateString()}
                      </td>
                      {filter === "pending" && (
                        <td className="px-6 py-4">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleApprove(request._id)}
                              disabled={actionLoading === request._id}
                              className={`px-3 py-1 rounded text-sm font-semibold transition-colors ${
                                actionLoading === request._id
                                  ? isDarkMode
                                    ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                                    : "bg-gray-300 text-gray-500 cursor-not-allowed"
                                  : isDarkMode
                                  ? "bg-green-600 hover:bg-green-700 text-white"
                                  : "bg-green-600 hover:bg-green-700 text-white"
                              }`}
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => setRejectingId(request._id)}
                              disabled={actionLoading === request._id}
                              className={`px-3 py-1 rounded text-sm font-semibold transition-colors ${
                                actionLoading === request._id
                                  ? isDarkMode
                                    ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                                    : "bg-gray-300 text-gray-500 cursor-not-allowed"
                                  : isDarkMode
                                  ? "bg-red-600 hover:bg-red-700 text-white"
                                  : "bg-red-600 hover:bg-red-700 text-white"
                              }`}
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Reject Modal */}
        {rejectingId && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div
              className={`rounded-lg shadow-lg p-6 max-w-md w-full mx-4 ${
                isDarkMode ? "bg-gray-800" : "bg-white"
              }`}
            >
              <h2
                className={`text-xl font-bold mb-4 ${
                  isDarkMode ? "text-gray-200" : "text-gray-900"
                }`}
              >
                Reject Request
              </h2>
              <p
                className={`mb-4 ${
                  isDarkMode ? "text-gray-400" : "text-gray-600"
                }`}
              >
                Provide a reason for rejection:
              </p>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter rejection reason..."
                maxLength={500}
                rows={4}
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 resize-none ${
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
                {rejectReason.length}/500 characters
              </p>
              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() => {
                    setRejectingId(null);
                    setRejectReason("");
                  }}
                  className={`flex-1 px-4 py-2 rounded-lg font-semibold transition-colors ${
                    isDarkMode
                      ? "bg-gray-700 hover:bg-gray-600 text-gray-200"
                      : "bg-gray-200 hover:bg-gray-300 text-gray-900"
                  }`}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleReject(rejectingId)}
                  disabled={!rejectReason.trim() || actionLoading === rejectingId}
                  className={`flex-1 px-4 py-2 rounded-lg font-semibold transition-colors ${
                    !rejectReason.trim() || actionLoading === rejectingId
                      ? isDarkMode
                        ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                        : "bg-gray-300 text-gray-500 cursor-not-allowed"
                      : isDarkMode
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : "bg-red-600 hover:bg-red-700 text-white"
                  }`}
                >
                  {actionLoading === rejectingId ? "Rejecting..." : "Confirm"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex justify-center items-center space-x-4 mt-6">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className={`px-4 py-2 rounded-lg ${
                page === 1
                  ? isDarkMode
                    ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                    : "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : isDarkMode
                  ? "bg-blue-600 hover:bg-blue-700 text-white"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              }`}
            >
              Previous
            </button>
            <span
              className={`text-sm ${
                isDarkMode ? "text-gray-400" : "text-gray-600"
              }`}
            >
              Page {page} of {pagination.pages}
            </span>
            <button
              onClick={() => setPage(Math.min(pagination.pages, page + 1))}
              disabled={page === pagination.pages}
              className={`px-4 py-2 rounded-lg ${
                page === pagination.pages
                  ? isDarkMode
                    ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                    : "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : isDarkMode
                  ? "bg-blue-600 hover:bg-blue-700 text-white"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              }`}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
