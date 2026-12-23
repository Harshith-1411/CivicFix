import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Construction,
  Lightbulb,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Zap,
  AlertTriangle,
  Activity,
  Recycle,
} from "lucide-react";
import { ButtonLink } from "../components/ui/Button";
import { LogoMark } from "../components/nav/mark/LogoMark";
import { fetchPublicStats } from "../services/api";
import "./homePage.css";

const REPORT_CATEGORIES = [
  {
    key: "pothole",
    title: "Potholes & Roads",
    description: "Damaged asphalt, cracked pavements, and road hazards.",
    department: "Public Works",
    icon: Construction,
    accent: "#2563eb",
    soft: "#dbeafe",
  },
  {
    key: "garbage",
    title: "Illegal Dumping",
    description: "Uncollected trash piles and roadside litter blocking walkways.",
    department: "Sanitation",
    icon: Trash2,
    accent: "#059669",
    soft: "#d1fae5",
  },
  {
    key: "street light",
    title: "Broken Streetlights",
    description: "Dark intersections, flickering poles, and damaged wiring.",
    department: "Electrical Dept",
    icon: Lightbulb,
    accent: "#d97706",
    soft: "#fef3c7",
  },
  {
    key: "Overflowing bin",
    title: "Overflowing Bins",
    description: "Full public waste bins needing urgent pickup and cleanup.",
    department: "Waste Mgmt",
    icon: Recycle,
    accent: "#dc2626",
    soft: "#fee2e2",
  },
];

export function HomePage() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchPublicStats()
      .then((data) => {
        if (alive && data && typeof data.total === "number") {
          setStats(data);
        }
      })
      .catch(() => {
        // Keep clean fallback display stats if backend is unreachable
      });
    return () => {
      alive = false;
    };
  }, []);

  const totalCount = stats ? stats.total : 1284;
  const resolvedCount = stats ? stats.resolved : 942;
  const inProgressCount = stats ? stats.inProgress : 186;
  const isLive = Boolean(stats && stats.total > 0);

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-grid-pattern" aria-hidden="true" />
        <div className="hero-glow hero-glow-blue" aria-hidden="true" />
        <div className="hero-glow hero-glow-emerald" aria-hidden="true" />

        <div className="hero-content">
          <div className="hero-text">
            <div className="hero-eyebrow">
              <Sparkles size={14} />
              <span>AI-Verified Civic Reporting</span>
            </div>

            <h1 className="hero-title">
              Fix Your City,{" "}
              <span className="hero-title-accent">One Report at a Time</span>
            </h1>

            <p className="hero-description">
              Spot a pothole, broken streetlight, or overflowing bin? Snap a photo,
              pin the exact spot, and follow real-time progress until your local
              department resolves it.
            </p>

            <div className="hero-actions">
              <ButtonLink to="/report" variant="primary" className="hero-btn-primary">
                Report an Issue
                <ArrowRight size={18} />
              </ButtonLink>
              <ButtonLink to="/map" variant="ghost" className="hero-btn-secondary">
                <MapPin size={17} />
                Explore Live Map
              </ButtonLink>
            </div>

            <div className="hero-social-proof">
              <div className="social-avatars" aria-hidden="true">
                <span className="avatar avatar-blue">AR</span>
                <span className="avatar avatar-emerald">PK</span>
                <span className="avatar avatar-amber">MS</span>
                <span className="avatar avatar-slate">+</span>
              </div>
              <div className="social-text">
                <strong>{totalCount.toLocaleString()}+ issues</strong> tracked across
                active neighborhoods
              </div>
            </div>
          </div>

          {/* Interactive-style Hero Visual */}
          <div className="hero-visual" aria-label="CivicFix live issue tracking preview">
            <div className="hero-radar-card">
              <div className="radar-header">
                <div className="radar-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="radar-pill">
                  <span className="live-pulse" />
                  {isLive ? "Live City Feed" : "Neighborhood Map"}
                </div>
              </div>

              {/* Stylized SVG City Map */}
              <div className="radar-map">
                <svg viewBox="0 0 420 260" className="radar-map-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="parkGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#d1fae5" />
                      <stop offset="100%" stopColor="#a7f3d0" />
                    </linearGradient>
                    <linearGradient id="waterGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#bfdbfe" />
                      <stop offset="100%" stopColor="#93c5fd" />
                    </linearGradient>
                  </defs>

                  <rect width="420" height="260" fill="#f1f5f9" />
                  {/* Park block */}
                  <rect x="24" y="24" width="110" height="82" rx="14" fill="url(#parkGrad)" />
                  <rect x="285" y="150" width="110" height="84" rx="14" fill="url(#parkGrad)" />
                  {/* River strip */}
                  <path
                    d="M0 198 Q110 175 210 202 T420 182 L420 212 Q310 232 210 226 T0 224 Z"
                    fill="url(#waterGrad)"
                    opacity="0.7"
                  />
                  {/* City blocks */}
                  <rect x="158" y="24" width="104" height="58" rx="8" fill="#e2e8f0" />
                  <rect x="286" y="24" width="110" height="58" rx="8" fill="#e2e8f0" />
                  <rect x="24" y="128" width="110" height="44" rx="8" fill="#e2e8f0" />
                  <rect x="158" y="106" width="104" height="66" rx="8" fill="#e2e8f0" />
                  {/* Roads */}
                  <path d="M0 94 L420 94" stroke="#ffffff" strokeWidth="10" />
                  <path d="M0 116 L420 116" stroke="#ffffff" strokeWidth="5" opacity="0.6" />
                  <path d="M146 0 L146 260" stroke="#ffffff" strokeWidth="10" />
                  <path d="M274 0 L274 260" stroke="#ffffff" strokeWidth="10" />
                  {/* Route line */}
                  <path
                    d="M84 68 L146 94 L274 94 L336 178"
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth="2.5"
                    strokeDasharray="6 6"
                    opacity="0.7"
                  />
                </svg>

                {/* Floating Map Pins */}
                <div className="map-pin pin-resolved" style={{ top: "24%", left: "18%" }}>
                  <CheckCircle2 size={14} />
                </div>
                <div className="map-pin pin-urgent" style={{ top: "34%", left: "63%" }}>
                  <AlertTriangle size={14} />
                </div>
                <div className="map-pin pin-progress" style={{ top: "66%", left: "78%" }}>
                  <Clock size={14} />
                </div>
              </div>

              {/* Embedded Report Summary Row */}
              <div className="radar-issue-row">
                <div className="radar-issue-icon">
                  <Construction size={18} />
                </div>
                <div className="radar-issue-info">
                  <div className="radar-issue-title">Deep pothole near Central Ave</div>
                  <div className="radar-issue-sub">Routed to Public Works • High urgency</div>
                </div>
                <span className="radar-issue-status">In Progress</span>
              </div>
            </div>

            {/* Floating Verification Pill */}
            <div className="hero-float-card hero-float-top">
              <div className="float-icon float-icon-emerald">
                <ShieldCheck size={18} />
              </div>
              <div>
                <div className="float-title">AI Verified</div>
                <div className="float-sub">Real civic photo confirmed</div>
              </div>
            </div>

            {/* Floating Speed Pill */}
            <div className="hero-float-card hero-float-bottom">
              <div className="float-icon float-icon-blue">
                <Zap size={18} />
              </div>
              <div>
                <div className="float-title">24h Avg Response</div>
                <div className="float-sub">Auto-routed to city crew</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="stats-section" aria-label="Platform statistics">
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-icon stat-icon-blue">
              <TrendingUp size={22} />
            </div>
            <div className="stat-content">
              <div className="stat-value">{totalCount.toLocaleString()}</div>
              <div className="stat-label">{isLive ? "Total Reports" : "Issues Reported"}</div>
            </div>
          </div>

          <div className="stat-item">
            <div className="stat-icon stat-icon-emerald">
              <CheckCircle2 size={22} />
            </div>
            <div className="stat-content">
              <div className="stat-value">{resolvedCount.toLocaleString()}</div>
              <div className="stat-label">Issues Resolved</div>
            </div>
          </div>

          <div className="stat-item">
            <div className="stat-icon stat-icon-amber">
              <Activity size={22} />
            </div>
            <div className="stat-content">
              <div className="stat-value">{inProgressCount.toLocaleString()}</div>
              <div className="stat-label">Active Repairs</div>
            </div>
          </div>

          <div className="stat-item">
            <div className="stat-icon stat-icon-indigo">
              <ShieldCheck size={22} />
            </div>
            <div className="stat-content">
              <div className="stat-value">98%</div>
              <div className="stat-label">AI Screen Accuracy</div>
            </div>
          </div>
        </div>
      </section>

      {/* Report Categories Section */}
      <section className="categories-section">
        <div className="section-header">
          <span className="section-kicker">Quick Categories</span>
          <h2 className="section-title">What You Can Report</h2>
          <p className="section-description">
            From everyday street repairs to urgent hazards — pick a category and CivicFix
            routes it straight to the right municipal team.
          </p>
        </div>

        <div className="categories-grid">
          {REPORT_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link to="/report" key={cat.key} className="category-card">
                <div
                  className="category-icon"
                  style={{ background: cat.soft, color: cat.accent }}
                >
                  <Icon size={24} />
                </div>
                <h3 className="category-title">{cat.title}</h3>
                <p className="category-desc">{cat.description}</p>
                <div className="category-footer">
                  <span className="category-dept">{cat.department}</span>
                  <ArrowRight size={15} className="category-arrow" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How It Works Section */}
      <section className="how-it-works">
        <div className="section-header">
          <span className="section-kicker">Simple Workflow</span>
          <h2 className="section-title">How It Works</h2>
          <p className="section-description">
            Three fast steps from spotting a problem to seeing it fixed in your neighborhood.
          </p>
        </div>

        <div className="steps-grid">
          <div className="step-card">
            <span className="step-number">01</span>
            <div className="step-icon step-icon-1">
              <Camera size={24} />
            </div>
            <h3 className="step-title">Snap &amp; Pin</h3>
            <p className="step-description">
              Upload a photo, write a quick note, and tap your current location so crews
              know exactly where to go.
            </p>
          </div>

          <div className="step-card">
            <span className="step-number">02</span>
            <div className="step-icon step-icon-2">
              <Sparkles size={24} />
            </div>
            <h3 className="step-title">AI Verify &amp; Route</h3>
            <p className="step-description">
              Our vision service checks photo authenticity to filter spam and routes real
              reports straight to the matching department.
            </p>
          </div>

          <div className="step-card">
            <span className="step-number">03</span>
            <div className="step-icon step-icon-3">
              <CheckCircle2 size={24} />
            </div>
            <h3 className="step-title">Track Until Fixed</h3>
            <p className="step-description">
              Watch your complaint move from Pending to In Progress to Resolved on the
              public issues board and live map.
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <div className="section-header">
          <span className="section-kicker">Built for Communities</span>
          <h2 className="section-title">Why Choose CivicFix?</h2>
          <p className="section-description">
            Transparent tracking, smart verification, and faster action between citizens and city teams.
          </p>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon-wrap feature-icon-blue">
              <MapPin size={24} />
            </div>
            <h3 className="feature-title">Interactive Map Explorer</h3>
            <p className="feature-description">
              Browse every active report across the city, filter by category or urgency,
              and avoid duplicate submissions.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-wrap feature-icon-emerald">
              <ShieldCheck size={24} />
            </div>
            <h3 className="feature-title">AI-Powered Screening</h3>
            <p className="feature-description">
              Automatically screens out fake, synthetic, or non-civic images so municipal
              crews stay focused on real issues.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-wrap feature-icon-amber">
              <Zap size={24} />
            </div>
            <h3 className="feature-title">Smart Department Routing</h3>
            <p className="feature-description">
              Complaints reach Public Works, Sanitation, or Electrical teams automatically
              with urgency tags attached.
            </p>
          </div>
        </div>
      </section>

      {/* Rounded CTA Banner */}
      <section className="cta-section">
        <div className="cta-glow cta-glow-1" aria-hidden="true" />
        <div className="cta-glow cta-glow-2" aria-hidden="true" />
        <div className="cta-content">
          <h2 className="cta-title">Ready to Make a Difference?</h2>
          <p className="cta-description">
            Join neighbors working together for cleaner, safer streets. Your report takes
            less than 60 seconds.
          </p>
          <div className="cta-actions">
            <ButtonLink to="/report" variant="primary" className="cta-button">
              Report Your First Issue
              <ArrowRight size={18} />
            </ButtonLink>
            <ButtonLink to="/issues" variant="ghost" className="cta-button-secondary">
              Browse Open Issues
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="home-footer">
        <div className="footer-brand">
          <LogoMark />
          <div>
            <div className="footer-brand-name">CivicFix</div>
            <div className="footer-brand-sub">Report &amp; track civic issues together.</div>
          </div>
        </div>

        <nav className="footer-links" aria-label="Footer navigation">
          <Link to="/issues">Track Issues</Link>
          <Link to="/map">Explore Map</Link>
          <Link to="/report">Report</Link>
          <Link to="/login">Log In</Link>
        </nav>

        <div className="footer-copy">© {new Date().getFullYear()} CivicFix</div>
      </footer>
    </div>
  );
}
