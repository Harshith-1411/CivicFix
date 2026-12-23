import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppLayout } from "./app/AppLayout";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";

// pages
import { HomePage } from "./pages/HomePage";
import { IssuesPage } from "./pages/IssuesPage";
import { MapExplorerPage } from "./pages/MapExplorerPage";
import { ReportIssuePage } from "./pages/ReportIssuePage";
import { LoginPage } from "./pages/LoginPage";
import { ProfilePage } from "./pages/ProfilePage";

// admin
import { AdminLayout } from "./pages/admin/AdminLayout";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AdminIssuesPage } from "./pages/admin/AdminIssuesPage";
import { KanbanBoardPage } from "./pages/admin/KanbanBoardPage";
import { AdminDepartmentsPage } from "./pages/admin/AdminDepartmentsPage";
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage";

export default function App() {
  // Wake the backend and ML service as soon as the website opens
  useEffect(() => {
    fetch("/api/health").catch(() => {});
  }, []);

  return (
    <BrowserRouter>
      <Routes>

        {/* Public */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<LoginPage />} />

        {/* User app layout (NAVBAR HERE) */}
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/issues" element={<IssuesPage />} />
          <Route path="/map" element={<MapExplorerPage />} />

          <Route
            path="/report"
            element={
              <ProtectedRoute>
                <ReportIssuePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Admin */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireAdmin={true}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="issues" element={<AdminIssuesPage />} />
          <Route path="kanban" element={<KanbanBoardPage />} />
          <Route path="departments" element={<AdminDepartmentsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

      </Routes>
    </BrowserRouter>
  );
}
