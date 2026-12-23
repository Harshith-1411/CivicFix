import { LayoutGrid, List, Map } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, ButtonLink } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { IssueCard } from "../components/issues/IssueCard";
import { IssueFilters } from "../components/issues/IssueFilters";
import { IssuesMap } from "../components/map/IssuesMap";
import { fetchIssues, deleteIssue } from "../services/api";
import { useAuth } from "../context/AuthContext";

export function IssuesPage() {
  const { user, isAdmin } = useAuth();
  const [filters, setFilters] = useState({ q: "", urgency: "", status: "", category: "" });
  const [view, setView] = useState("grid"); // grid | list | map
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState("");

  const title = useMemo(() => {
    if (filters.q) return `Search results for “${filters.q}”`;
    return "All issues";
  }, [filters.q]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchIssues(filters)
      .then((data) => {
        if (!alive) return;
        setItems(data);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setItems([]);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [filters]);

  const handleDelete = async (issueId) => {
    if (!window.confirm("Are you sure you want to delete this issue? This action cannot be undone.")) {
      return;
    }
    setDeletingId(issueId);
    try {
      await deleteIssue(issueId);
      setItems((prev) => prev.filter((i) => i._id !== issueId && i.id !== issueId));
    } catch (err) {
      alert(err.message || "Failed to delete issue");
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="row-between">
        <div>
          <h2 style={{ margin: 0, fontSize: 26, letterSpacing: 0.2 }}>Issues</h2>
          <p style={{ margin: "8px 0 0", color: "var(--muted)" }}>
            Browse reported civic issues and filter by urgency, status, or category.
          </p>
        </div>
        <ButtonLink to="/report" variant="primary">
          Report new
        </ButtonLink>
      </div>

      <Card>
        <CardHeader
          title={title}
          right={
            <div className="row" style={{ gap: 8 }}>
              <Button
                size="sm"
                onClick={() => setView("grid")}
                variant={view === "grid" ? "primary" : "ghost"}
              >
                <LayoutGrid size={16} /> Grid
              </Button>
              <Button
                size="sm"
                onClick={() => setView("list")}
                variant={view === "list" ? "primary" : "ghost"}
              >
                <List size={16} /> List
              </Button>
              <Button
                size="sm"
                onClick={() => setView("map")}
                variant={view === "map" ? "primary" : "ghost"}
              >
                <Map size={16} /> Map
              </Button>
            </div>
          }
        />
        <CardBody>
          <IssueFilters value={filters} onChange={setFilters} showStatus />
          <div className="divider" />

          {loading ? (
            <div style={{ color: "var(--muted)" }}>Loading…</div>
          ) : items.length === 0 ? (
            <div style={{ color: "var(--muted)" }}>
              No issues found. Try clearing filters, or{" "}
              <ButtonLink to="/report" className="btn-primary btn-sm">
                report one
              </ButtonLink>
              .
            </div>
          ) : view === "map" ? (
            <div style={{ height: "min(520px, 65vh)", minHeight: 340, width: "100%" }}>
              <IssuesMap issues={items} />
            </div>
          ) : (
            <div className={view === "grid" ? "issues-grid-view" : "issues-list-view"}>
              {items.map((issue) => (
                <IssueCard
                  key={issue._id || issue.id}
                  issue={issue}
                  layout={view === "grid" ? "grid" : "list"}
                  canDelete={Boolean(isAdmin() || (user && issue.reporterId === user.id))}
                  onDelete={handleDelete}
                  isDeleting={deletingId === (issue._id || issue.id)}
                />
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
