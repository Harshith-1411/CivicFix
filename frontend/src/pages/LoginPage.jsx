import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Mail, Lock, User, CheckCircle2, ShieldCheck, MapPin } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { LogoMark } from "../components/nav/mark/LogoMark";
import "./loginPage.css";

function PasswordInput({ id, placeholder, value, onChange, autoComplete, disabled }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-input-wrap">
      <Lock size={16} className="auth-input-icon" aria-hidden="true" />
      <input
        id={id}
        type={visible ? "text" : "password"}
        className="auth-input auth-input-has-toggle"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        disabled={disabled}
        required
      />
      <button
        type="button"
        className="auth-eye-btn"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        title={visible ? "Hide password" : "Show password"}
        tabIndex={0}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register } = useAuth();

  // Sliding panel state (matches login_template.html active class toggle)
  const [isSignUp, setIsSignUp] = useState(
    location.pathname === "/signup" || location.state?.mode === "signup"
  );

  // Log In state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Sign Up state
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");
  const [signupError, setSignupError] = useState("");
  const [signupLoading, setSignupLoading] = useState(false);

  const from = location.state?.from?.pathname || "/";

  const redirectAfterAuth = (user) => {
    if (user?.role === "admin") {
      navigate("/admin", { replace: true });
    } else {
      navigate(from === "/login" || from === "/signup" ? "/" : from, { replace: true });
    }
  };

  const switchToSignUp = () => {
    setLoginError("");
    setIsSignUp(true);
  };

  const switchToLogIn = () => {
    setSignupError("");
    setIsSignUp(false);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");

    if (!loginEmail.trim()) {
      setLoginError("Please enter your email address.");
      return;
    }
    if (!loginPassword) {
      setLoginError("Please enter your password.");
      return;
    }

    setLoginLoading(true);
    const result = await login(loginEmail.trim(), loginPassword);
    setLoginLoading(false);

    if (result.success) {
      redirectAfterAuth(result.user);
    } else {
      setLoginError(result.error || "Invalid credentials.");
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setSignupError("");

    if (signupName.trim().length < 2) {
      setSignupError("Please enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim())) {
      setSignupError("Please enter a valid email address.");
      return;
    }
    if (signupPassword.length < 6) {
      setSignupError("Password must be at least 6 characters long.");
      return;
    }
    if (signupPassword !== signupConfirm) {
      setSignupError("Passwords do not match.");
      return;
    }

    setSignupLoading(true);
    const result = await register(signupName.trim(), signupEmail.trim(), signupPassword);
    setSignupLoading(false);

    if (result.success) {
      redirectAfterAuth(result.user);
    } else {
      setSignupError(result.error || "Could not create account.");
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg-blob auth-bg-blob-1" aria-hidden="true" />
      <div className="auth-bg-blob auth-bg-blob-2" aria-hidden="true" />

      <button
        type="button"
        className="auth-back-button"
        onClick={() => navigate("/")}
        aria-label="Back to home"
      >
        <ArrowLeft size={17} />
        <span>Back to Home</span>
      </button>

      {/* Mobile mode tabs */}
      <div className="auth-mobile-tabs" role="tablist" aria-label="Authentication mode">
        <button
          type="button"
          role="tab"
          aria-selected={!isSignUp}
          className={`auth-mobile-tab ${!isSignUp ? "is-active" : ""}`}
          onClick={switchToLogIn}
        >
          Log In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isSignUp}
          className={`auth-mobile-tab ${isSignUp ? "is-active" : ""}`}
          onClick={switchToSignUp}
        >
          Create Account
        </button>
      </div>

      <div className={`auth-card ${isSignUp ? "active" : ""}`} id="auth-container">
        {/* Sign Up Form (visible on right when active) */}
        <div className="auth-form-container auth-sign-up">
          <form className="auth-form" onSubmit={handleRegister} noValidate>
            <div className="auth-brand-mini">
              <LogoMark />
              <span>CivicFix</span>
            </div>
            <h1 className="auth-heading">Create Account</h1>
            <p className="auth-subheading">Join citizens improving your neighborhood</p>

            <div className="auth-fields">
              <div className="auth-input-wrap">
                <User size={16} className="auth-input-icon" aria-hidden="true" />
                <input
                  id="signup-name"
                  type="text"
                  className="auth-input"
                  placeholder="Full name"
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="auth-input-wrap">
                <Mail size={16} className="auth-input-icon" aria-hidden="true" />
                <input
                  id="signup-email"
                  type="email"
                  className="auth-input"
                  placeholder="Email address"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <PasswordInput
                id="signup-password"
                placeholder="Create password (min. 6 chars)"
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                autoComplete="new-password"
                disabled={signupLoading}
              />

              <PasswordInput
                id="signup-confirm"
                placeholder="Confirm password"
                value={signupConfirm}
                onChange={(e) => setSignupConfirm(e.target.value)}
                autoComplete="new-password"
                disabled={signupLoading}
              />
            </div>

            {signupError && (
              <div className="auth-alert auth-alert-error" role="alert">
                {signupError}
              </div>
            )}

            <button type="submit" className="auth-submit-btn" disabled={signupLoading}>
              {signupLoading ? "Creating account..." : "Sign Up"}
            </button>

            <p className="auth-mobile-switch">
              Already have an account?{" "}
              <button type="button" onClick={switchToLogIn}>
                Log In
              </button>
            </p>
          </form>
        </div>

        {/* Log In Form (visible on left by default) */}
        <div className="auth-form-container auth-sign-in">
          <form className="auth-form" onSubmit={handleLogin} noValidate>
            <div className="auth-brand-mini">
              <LogoMark />
              <span>CivicFix</span>
            </div>
            <h1 className="auth-heading">Log In</h1>
            <p className="auth-subheading">Log in to report and manage your complaints</p>

            <div className="auth-fields">
              <div className="auth-input-wrap">
                <Mail size={16} className="auth-input-icon" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  className="auth-input"
                  placeholder="Email address"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <PasswordInput
                id="login-password"
                placeholder="Password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                autoComplete="current-password"
                disabled={loginLoading}
              />
            </div>

            {loginError && (
              <div className="auth-alert auth-alert-error" role="alert">
                {loginError}
              </div>
            )}

            <button type="submit" className="auth-submit-btn" disabled={loginLoading}>
              {loginLoading ? "Logging in..." : "Log In"}
            </button>

            <p className="auth-mobile-switch">
              New to CivicFix?{" "}
              <button type="button" onClick={switchToSignUp}>
                Create Account
              </button>
            </p>
          </form>
        </div>

        {/* Sliding Overlay Panel */}
        <div className="auth-toggle-container">
          <div className="auth-toggle">
            {/* Shown on LEFT side when Creating Account */}
            <div className="auth-toggle-panel auth-toggle-left">
              <div className="auth-panel-badge">
                <LogoMark />
                <span>CivicFix</span>
              </div>
              <h2>Hello, Citizen!</h2>
              <p>
                Create your CivicFix account to report potholes, broken streetlights, or garbage — and help fix your city faster.
              </p>
              <ul className="auth-panel-perks">
                <li>
                  <MapPin size={15} />
                  <span>Pin exact GPS coordinates on the map</span>
                </li>
                <li>
                  <CheckCircle2 size={15} />
                  <span>Follow status from Pending to Resolved</span>
                </li>
              </ul>
              <button
                type="button"
                className="auth-ghost-btn"
                id="login-toggle"
                onClick={switchToLogIn}
              >
                Log In
              </button>
            </div>

            {/* Shown on RIGHT side when Logging In */}
            <div className="auth-toggle-panel auth-toggle-right">
              <div className="auth-panel-badge">
                <LogoMark />
                <span>CivicFix</span>
              </div>
              <h2>Welcome Back!</h2>
              <p>
                Log in to manage your reported complaints and track updates. New here? Create a free account to get started.
              </p>
              <ul className="auth-panel-perks">
                <li>
                  <CheckCircle2 size={15} />
                  <span>Track reported issues in real time</span>
                </li>
                <li>
                  <ShieldCheck size={15} />
                  <span>AI-verified priority routing</span>
                </li>
              </ul>
              <button
                type="button"
                className="auth-ghost-btn"
                id="register-toggle"
                onClick={switchToSignUp}
              >
                Sign Up
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
