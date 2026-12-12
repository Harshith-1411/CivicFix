import { useEffect, useMemo, useState } from "react";
import { Building2, ExternalLink, Mail, Phone } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { ButtonLink } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { CATEGORY, STATUS, departmentForCategory } from "../../domain/issues";
import { fetchIssues } from "../../services/api";

const DEPARTMENTS = [
  {
    name: departmentForCategory(CATEGORY.GARBAGE),
    category: CATEGORY.GARBAGE,
    lead: "Sanitation Operations Desk",
    email: "sanitation@civicfix.local",
    phone: "+91 40 2322 5397",
    sla: "24 hours",
  },
  {
    name: departmentForCategory(CATEGORY.POTHOLE),
    category: CATEGORY.POTHOLE,
    lead: "Roads & Civil Works",
    email: "roads@civicfix.local",
    phone: "+91 40 2322 5401",
    sla: "48 hours",
  },
  {
    name: departmentForCategory(CATEGORY.STREETLIGHT),
    category: CATEGORY.STREETLIGHT,
    lead: "Municipal Electrical Division",
    email: "electrical@civicfix.local",
    phone: "+91 40 2322 5412",
    sla: "12 hours",
  },
];

export function AdminDepartmentsPage() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchIssues()
      .then((data) => {
        if (alive) setIssues(data);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const countsByDept = useMemo(() => {
    const map = {};
    for (const issue of issues) {
      const dept = issue.department || departmentForCategory(issue.category?.toLowerCase());
      if (!map[dept]) map[dept] = { total: 0, open: 0, resolved: 0 };
      map[dept].total += 1;
      if (issue.status === STATUS.RESOLVED || issue.status === "Resolved") {
        map[dept].resolved += 1;
      } else {
        map[dept].open += 1;
      }
    }
    return map;
  }, [issues]);

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="row-between">
        <div>
          <h2 style={{ margin: 0, fontSize: 26, letterSpacing: 0.2 }}>Department Links</h2>
          <p style={{ margin: "8px 0 0", color: "var(--muted)" }}>
            Municipal routing directory, SLA targets, and active complaint load by department.
          </p>
        </div>
        <ButtonLink to="/admin/issues" variant="primary">
          Open Issue Management <ExternalLink size={15} />
        </ButtonLink>
      </div>

      <div className="grid grid-3" style={{ gap: 16 }}>
        {DEPARTMENTS.map((dept) => {
          const stats = countsByDept[dept.name] || { total: 0, open: 0, resolved: 0 };
          return (
            <Card key={dept.name}>
              <CardHeader
                title={dept.name}
                subtitle={dept.lead}
                right={<Badge tone="info">{loading ? "…" : `${stats.open} open`}</Badge>}
              />
              <CardBody>
                <div className="grid" style={{ gap: 10, fontSize: 14 }}>
                  <div className="row" style={{ gap: 8, color: "var(--muted)" }}>
                    <Building2 size={16} />
                    <span>Category: <strong style={{ color: "var(--text)", textTransform: "capitalize" }}>{dept.category}</strong></span>
                  </div>
                  <div className="row" style={{ gap: 8, color: "var(--muted)" }}>
                    <Mail size={16} />
                    <span>{dept.email}</span>
                  </div>
                  <div className="row" style={{ gap: 8, color: "var(--muted)" }}>
                    <Phone size={16} />
                    <span>{dept.phone}</span>
                  </div>
                  <div className="row-between" style={{ paddingTop: 8, borderTop: "1px solid var(--border)" }}>
                    <span style={{ color: "var(--muted)", fontSize: 13 }}>Target SLA: {dept.sla}</span>
                    <Badge tone="success">{loading ? "…" : `${stats.resolved} resolved`}</Badge>
                  </div>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
