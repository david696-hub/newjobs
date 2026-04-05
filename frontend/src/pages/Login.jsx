// LOGIN COMPONENT - complete implementation
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api"; // re-export from src/api/index.js
import { useDarkMode } from "../contexts/DarkModeContext";


export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();



  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const res = await api.post(
        "/auth/login",
        { email: email.trim().toLowerCase(), password },
        { headers: { "Content-Type": "application/json" } },
      );
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("userId", res.data._id);
      localStorage.setItem("username", res.data.username || "");
      localStorage.setItem("role", res.data.role || "user");
      const role = res.data.role || "user";
      navigate(role === "admin" ? "/admin" : role === "employer" ? "/employer" : "/dashboard");
    } catch (err) {
      console.error("Login error:", err);
      alert(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex justify-center items-center h-screen bg-bg-primary">
      <form onSubmit={handleSubmit} className="ui-card p-6 w-96 shadow-professional">
        <h2 className="text-2xl font-bold mb-4 text-center text-text-primary">Login</h2>

        <label htmlFor="login-email" className="sr-only">Email</label>
        <input
          id="login-email"
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          className="ui-input mb-3"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="login-password" className="sr-only">Password</label>
        <input
          id="login-password"
          name="password"
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          className="ui-input mb-3"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button
          type="submit"
          disabled={loading}
          className="ui-button-primary w-full disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Login"}
        </button>

        <p className="mt-4 text-sm text-center text-text-secondary">
          Don't have an account? {" "}
          <Link
            to="/register"
            className="text-primary-500 hover:text-primary-400 transition-colors"
          >
            Register
          </Link>
        </p>

        <p className="mt-2 text-sm text-center text-text-secondary">
          Are you an admin? {" "}
          <Link
            to="/admin-login"
            className="text-primary-600 hover:text-primary-500 transition-colors"
          >
            Log in as Admin
          </Link>
        </p>
      </form>
    </div>
  );
}
