import { internalRoute } from "../../services/session";

import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { registerUser } from "../../services/auth.service";

function Register() {
  const navigate = useNavigate();
  const from = internalRoute(useLocation().state?.from);

  const [formData, setFormData] = useState({
    fullname: "",
    username: "",
    email: "",
    password: "",
  });

  const [avatar, setAvatar] = useState(null);
  const [coverImage, setCoverImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!avatar) {
      setError("Please select an avatar image");
      return;
    }

    if ([avatar, coverImage].some(file => file && (!file.size || file.size > 5242880))) {
      setError("Each image must be non-empty and at most 5 MB.");
      return;
    }
    const data = new FormData();

    Object.entries(formData).forEach(([key, value]) => {
      data.append(key, value);
    });

    data.append("avatar", avatar);

    if (coverImage) {
      data.append("coverImage", coverImage);
    }

    try {
      setLoading(true);

      await registerUser(data);
      navigate("/login", { state: { from }, replace: true });
    } catch (error) {

      setError(
        error.response?.data?.message ||
        "Registration failed. Please try again."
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
          Create Account
        </h1>

        <label className="block">Full name<input
          aria-label="Full name" autoComplete="name" maxLength={100}
          name="fullname"
          placeholder="Full Name"
          value={formData.fullname}
          onChange={handleChange}
          required
          className="field"
        /></label>

        <label className="block">Username<input
          aria-label="Username" autoComplete="username" maxLength={40}
          name="username"
          placeholder="Username"
          value={formData.username}
          onChange={handleChange}
          required
          className="field"
        /></label>

        <label className="block">Email<input
          aria-label="Email" autoComplete="email"
          name="email"
          type="email"
          placeholder="Email"
          value={formData.email}
          onChange={handleChange}
          required
          className="field"
        /></label>

        <label className="block">Password<input
          aria-label="Password" autoComplete="new-password" minLength={6}
          name="password"
          type="password"
          placeholder="Password (6+ characters)"
          value={formData.password}
          onChange={handleChange}
          required
          className="field"
        /></label>

        <div>
          <label htmlFor="avatar" className="mb-2 block text-sm">Avatar image (up to 5 MB) *</label>
          <input
            type="file"
            id="avatar" accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setAvatar(e.target.files[0])}
            required
            className="field text-sm"
          />
        </div>

        <div>
          <label htmlFor="coverImage" className="mb-2 block text-sm">
            Cover Image (Optional)
          </label>
          <input
            type="file"
            id="coverImage" accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setCoverImage(e.target.files[0])}
            className="field text-sm"
          />
        </div>

        {error && (
          <p role="alert" className="problem">{error}</p>
        )}

        <p className="muted">Review our <Link className="link" to="/terms">terms</Link>, <Link className="link" to="/privacy">privacy policy</Link> and <Link className="link" to="/guidelines">guidelines</Link>.</p>
        <button
          type="submit"
          disabled={loading}
          className="btn w-full"
        >
          {loading ? "Creating Account..." : "Register"}
        </button>

        <p className="text-center text-sm muted">
          Already have an account?{" "}
          <Link to="/login" state={{ from }} className="link">
            Login
          </Link>
        </p>
      </form>
    </div>
  );
}

export default Register;
