import { useState } from "react";
import { LogOut, Menu } from "lucide-react";
import { Outlet, useNavigate } from "react-router-dom";
import { AdminSidebar } from "../../components/admin/AdminSidebar";
import "./adminLayout.css";

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="admin-layout">
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {sidebarOpen ? (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <main className="admin-main">
        <div className="admin-mobile-bar">
          <button
            type="button"
            className="admin-menu-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open admin menu"
          >
            <Menu size={20} />
            <span>Menu</span>
          </button>
          <span className="admin-mobile-title">CivicFix Admin</span>
          <button
            type="button"
            className="admin-mobile-exit"
            onClick={() => navigate("/")}
            aria-label="Exit to homepage"
            title="Exit to homepage"
          >
            <LogOut size={16} />
            <span>Exit</span>
          </button>
        </div>

        <div className="admin-main-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
