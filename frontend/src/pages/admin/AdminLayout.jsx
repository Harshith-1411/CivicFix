import { useState } from "react";
import { Menu } from "lucide-react";
import { Outlet } from "react-router-dom";
import { AdminSidebar } from "../../components/admin/AdminSidebar";
import "./adminLayout.css";

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
        </div>

        <div className="admin-main-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
