import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api";
import { useDarkMode } from "../contexts/DarkModeContext";

export default function AdminLogin() {
  const { isDarkMode } = useDarkMode();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [adminExists, setAdminExists] = useState(false);
  const [mode, setMode] = useState("check"); // check | create | login

  // Create admin form
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  // Login form
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await api.get("/admin/exists");
        setAdminExists(res.data.exists === true);
        setMode(res.data.exists ? "login" : "create");
      } catch (err) {
        alert("Failed to check admin status");
      } finally {
        setLoading(false);
      }
    };
    check();
  }, []);

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!username || !email || !password) return alert("All fields are required");
    if (password !== confirm) return alert("Passwords do not match");
    setSubmitting(true);
    try {
      await api.post("/admin/bootstrap", { username, email, password });
      alert("Admin created. Please log in as admin now.");
      setAdminExists(true);
      setMode("login");
      setLoginEmail(email);
      setLoginPassword("");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create admin");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await api.post("/auth/login", { email: loginEmail, password: loginPassword });
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("userId", res.data._id);
      localStorage.setItem("username", res.data.username || "");
      localStorage.setItem("role", res.data.role || "user");
      if ((res.data.role || "user") !== "admin") {
        alert("This account is not an admin");
        return;
      }
      navigate("/admin");
    } catch (err) {
      alert(err.response?.data?.message || "Admin login failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className={`flex justify-center items-center h-screen ${isDarkMode ? 'bg-gray-900 text-gray-200' : 'bg-gray-100 text-gray-900'}`}>
        <p>Checking admin status...</p>
      </div>
    );
  }

  return (
    <div className={`flex justify-center items-center min-h-screen ${isDarkMode ? 'bg-gray-900 text-gray-200' : 'bg-gray-100 text-gray-900'}`}>
      <div className={`p-6 rounded shadow-md w-full max-w-md ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
        <h1 className="text-2xl font-bold mb-4">{adminExists ? 'Admin Login' : 'Create First Admin'}</h1>

        {mode === "create" && (
          <form onSubmit={handleCreateAdmin}>
              <label htmlFor="admin-username" className="sr-only">Admin Username</label>
              <input
                id="admin-username"
                name="username"
                type="text"
                placeholder="Admin Username"
                className={`w-full p-2 border rounded mb-3 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900'}`}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            <label htmlFor="admin-email" className="sr-only">Admin Email</label>
            <input
              id="admin-email"
              name="email"
              type="email"
              placeholder="Admin Email"
              autoComplete="email"
              className={`w-full p-2 border rounded mb-3 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900'}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <label htmlFor="admin-password" className="sr-only">Password</label>
            <input
              id="admin-password"
              name="password"
              type="password"
              placeholder="Password"
              autoComplete="new-password"
              className={`w-full p-2 border rounded mb-3 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900'}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <label htmlFor="admin-confirm" className="sr-only">Confirm Password</label>
            <input
              id="admin-confirm"
              name="confirm"
              type="password"
              placeholder="Confirm Password"
              autoComplete="new-password"
              className={`w-full p-2 border rounded mb-4 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900'}`}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            <button type="submit" disabled={submitting} className={`w-full p-2 rounded ${isDarkMode ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-blue-500 hover:bg-blue-600 text-white'}`}>
              {submitting ? 'Creating...' : 'Create Admin'}
            </button>
            <p className={`mt-4 text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
              Already have an admin? <button type="button" onClick={() => setMode('login')} className={`${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>Go to Admin Login</button>
            </p>
            <p className={`mt-2 text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
              Back to <Link to="/" className={`${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>User Login</Link>
            </p>
          </form>
        )}

        {mode === "login" && (
          <form onSubmit={handleAdminLogin}>
            <label htmlFor="admin-login-email" className="sr-only">Admin Email</label>
            <input
              id="admin-login-email"
              name="email"
              type="email"
              placeholder="Admin Email"
              autoComplete="email"
              className={`w-full p-2 border rounded mb-3 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900'}`}
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              required
            />
            <label htmlFor="admin-login-password" className="sr-only">Password</label>
            <input
              id="admin-login-password"
              name="password"
              type="password"
              placeholder="Password"
              autoComplete="current-password"
              className={`w-full p-2 border rounded mb-4 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900'}`}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              required
            />
            <button type="submit" disabled={submitting} className={`w-full p-2 rounded ${isDarkMode ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-green-500 hover:bg-green-600 text-white'}`}>
              {submitting ? 'Signing in...' : 'Login as Admin'}
            </button>
            <p className={`mt-4 text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
              Back to <Link to="/" className={`${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>User Login</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
