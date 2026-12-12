import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, FileText, Link2, Settings, LogOut, User, X } from "lucide-react";
import { LogoMark } from "../nav/mark/LogoMark";
import { useAuth } from "../../context/AuthContext";
import "./adminSidebar.css";

const navItems = [
  { path: "/admin", icon: LayoutDashboard, label: "Dashboard" },
  { path: "/admin/issues", icon: FileText, label: "Issue Management" },
  { path: "/admin/kanban", icon: FileText, label: "Task Board" },
  { path: "/admin/departments", icon: Link2, label: "Department Links" },
  { path: "/admin/settings", icon: Settings, label: "Settings" },
];

export function AdminSidebar({ isOpen = false, onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleExitToHome = () => {
    onClose?.();
    navigate("/");
  };

  return (
    <aside className={`admin-sidebar ${isOpen ? "open" : ""}`}>
      <div className="admin-sidebar-header">
        <div className="admin-logo">
          <LogoMark />
          <div className="admin-logo-text">
            <div className="admin-logo-title">CivicFix</div>
            <div className="admin-logo-subtitle">City Administration</div>
          </div>
        </div>
        {onClose ? (
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        ) : null}
      </div>

      <nav className="admin-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/admin"}
              onClick={() => onClose?.()}
              className={({ isActive }) =>
                `admin-nav-item ${isActive ? "admin-nav-item-active" : ""}`
              }
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="admin-sidebar-footer">
        <div className="admin-user-profile">
          <div className="admin-user-avatar">
            <User size={20} />
          </div>
          <div className="admin-user-info">
            <div className="admin-user-name">{user?.name || "Alex Rivera"}</div>
            <div className="admin-user-role">{user?.title || "Senior Coordinator"}</div>
          </div>
        </div>
        <button
          type="button"
          className="admin-logout-btn"
          onClick={handleExitToHome}
          title="Exit to homepage"
          aria-label="Exit to homepage"
        >
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
}
