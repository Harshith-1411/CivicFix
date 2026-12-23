import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LogOut, Menu, User, X } from "lucide-react";
import { Button, ButtonLink } from "../ui/Button";
import { LogoMark } from "./mark/LogoMark";
import { useAuth } from "../../context/AuthContext";
import "./topNav.css";

const linkClassName = ({ isActive }) =>
  ["nav-link", isActive ? "nav-link-active" : ""].filter(Boolean).join(" ");

export function TopNav() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate("/");
  };

  const closeMobile = () => setMobileOpen(false);

  return (
    <header className="topnav">
      <div className="container topnav-inner">
        <NavLink to="/" className="brand" onClick={closeMobile}>
          <LogoMark />
          <div className="brand-text">
            <div className="brand-title">CivicFix</div>
            <div className="brand-subtitle">Report & track civic issues</div>
          </div>
        </NavLink>

        <nav className="nav">
          <NavLink to="/" end className={linkClassName}>
            Home
          </NavLink>
          <NavLink to="/issues" className={linkClassName}>
            Track Issues
          </NavLink>
          <NavLink to="/map" className={linkClassName}>
            Explore Map
          </NavLink>
          <NavLink to="/report" className={linkClassName}>
            Report
          </NavLink>
          {user && (
            <NavLink to="/profile" className={linkClassName}>
              Profile
            </NavLink>
          )}
          {isAdmin() && (
            <NavLink to="/admin" className={linkClassName}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="topnav-actions">
          {user ? (
            <div className="row" style={{ gap: 12, alignItems: "center" }}>
              <div className="topnav-user">
                <User size={16} />
                <span>{user.name}</span>
              </div>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut size={16} />
                Logout
              </Button>
            </div>
          ) : (
            <ButtonLink to="/login" variant="primary">
              Log In
            </ButtonLink>
          )}
        </div>

        <button
          type="button"
          className="topnav-mobile-toggle"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="topnav-mobile-drawer">
          <div className="container topnav-mobile-content">
            <nav className="topnav-mobile-links">
              <NavLink to="/" end className={linkClassName} onClick={closeMobile}>
                Home
              </NavLink>
              <NavLink to="/issues" className={linkClassName} onClick={closeMobile}>
                Track Issues
              </NavLink>
              <NavLink to="/map" className={linkClassName} onClick={closeMobile}>
                Explore Map
              </NavLink>
              <NavLink to="/report" className={linkClassName} onClick={closeMobile}>
                Report
              </NavLink>
              {user && (
                <NavLink to="/profile" className={linkClassName} onClick={closeMobile}>
                  Profile
                </NavLink>
              )}
              {isAdmin() && (
                <NavLink to="/admin" className={linkClassName} onClick={closeMobile}>
                  Admin
                </NavLink>
              )}
            </nav>

            <div className="topnav-mobile-actions">
              {user ? (
                <>
                  <div className="topnav-user">
                    <User size={16} />
                    <span>{user.name}</span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={handleLogout}>
                    <LogOut size={16} />
                    Logout
                  </Button>
                </>
              ) : (
                <ButtonLink to="/login" variant="primary" onClick={closeMobile} style={{ width: "100%" }}>
                  Log In
                </ButtonLink>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
