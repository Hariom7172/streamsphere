import { internalRoute, withSessionLock } from "../../services/session";

import { useState } from "react";
import { Navigate, Link, useLocation, useNavigate } from "react-router-dom";
import { loginUser } from "../../services/auth.service";
import { useAuth } from "../../context/useAuth";

function Login() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { user, login, loading: authLoading } = useAuth();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (user && state?.from && !authLoading) return <Navigate replace to={internalRoute(state.from)} />;

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);

      const response = await withSessionLock(() => loginUser(formData));


      // Update global authentication state
      const userData = response.data;

      if (!userData) {
        throw new Error("User data missing from login response");
      }

      login(userData);

      navigate(internalRoute(state?.from), { replace: true });

    } catch (error) {

      setError(
        error.response?.data?.message ||
        error.message ||
        "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form
        onSubmit={handleSubmit}
        className="auth-panel panel w-full max-w-md space-y-4"
      >
        <Link to="/" className="brand justify-center"><img src="/mark.svg" alt="" />StreamSphere</Link>
        <h1 className="text-3xl font-bold text-center">
          Welcome Back
        </h1>

        <p className="text-center text-sm muted">
          Login to continue to StreamSphere
        </p>

        <label className="block">Email address<input
          aria-label="Email address"
          autoComplete="email"
          name="email"
          type="email"
          placeholder="Email Address"
          value={formData.email}
          onChange={handleChange}
          required
          className="field"
        /></label>

        <label className="block">Password<input
          aria-label="Password"
          autoComplete="current-password"
          name="password"
          type="password"
          placeholder="Password"
          value={formData.password}
          onChange={handleChange}
          required
          className="field"
        /></label>

        {error && (
          <p role="alert" className="problem">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || authLoading}
          className="btn w-full"
        >
          {loading ? "Logging in..." : "Login"}
        </button>

        <p className="text-center text-sm muted">
          Don't have an account?{" "}
          <Link
            to="/register" state={{ from: internalRoute(state?.from) }}
            className="link"
          >
            Register
          </Link>
        </p>
        <Link className="link block text-center text-sm" to="/appeal">Appeal a suspension</Link>
      </form>
    </div>
  );
}

export default Login;
