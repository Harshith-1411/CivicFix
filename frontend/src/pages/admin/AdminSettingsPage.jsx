import { useState } from "react";
import { CheckCircle2, Save } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Field } from "../../components/ui/Field";
import { Input, Select } from "../../components/ui/Input";
import { useAuth } from "../../context/AuthContext";

const SETTINGS_KEY = "civicfix_admin_settings_v1";

const DEFAULT_SETTINGS = {
  notifications: {
    email: true,
    push: false,
    weeklyReport: true,
  },
  system: {
    autoAssign: true,
    aiDetection: true,
    publicReports: true,
  },
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      notifications: { ...DEFAULT_SETTINGS.notifications, ...parsed.notifications },
      system: { ...DEFAULT_SETTINGS.system, ...parsed.system },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function AdminSettingsPage() {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [settings, setSettings] = useState(loadSettings);

  const updateGroup = (group, key, value) => {
    setSaved(false);
    setSettings((prev) => ({
      ...prev,
      [group]: {
        ...prev[group],
        [key]: value,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid" style={{ gap: 20 }}>
      <div className="row-between">
        <div>
          <h2 style={{ margin: 0, fontSize: 26, letterSpacing: 0.2 }}>Settings</h2>
          <p style={{ margin: "8px 0 0", color: "var(--muted)" }}>
            Manage system settings and preferences.
          </p>
        </div>
        {saved ? (
          <Badge tone="success">
            <span className="row" style={{ gap: 6 }}>
              <CheckCircle2 size={14} /> Settings saved
            </span>
          </Badge>
        ) : null}
      </div>

      <Card>
        <CardHeader
          title="Account Settings"
          subtitle="Manage your admin account information"
        />
        <CardBody>
          <div className="grid grid-2" style={{ gap: 16 }}>
            <Field label="Name">
              <Input type="text" value={user?.name || ""} disabled />
              <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
                Name cannot be changed from this interface
              </div>
            </Field>
            <Field label="Email">
              <Input type="email" value={user?.email || ""} disabled />
              <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
                Email cannot be changed from this interface
              </div>
            </Field>
            <Field label="Role">
              <Input
                type="text"
                value={user?.role === "admin" ? "Administrator" : "User"}
                disabled
              />
            </Field>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Notification Preferences"
          subtitle="Configure how you receive notifications"
        />
        <CardBody>
          <div className="grid" style={{ gap: 16 }}>
            <div className="row-between">
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Email Notifications</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Receive notifications via email
                </div>
              </div>
              <Select
                value={settings.notifications.email ? "enabled" : "disabled"}
                onChange={(e) => updateGroup("notifications", "email", e.target.value === "enabled")}
                style={{ width: 120 }}
              >
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </Select>
            </div>

            <div className="row-between">
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Push Notifications</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Receive browser push notifications
                </div>
              </div>
              <Select
                value={settings.notifications.push ? "enabled" : "disabled"}
                onChange={(e) => updateGroup("notifications", "push", e.target.value === "enabled")}
                style={{ width: 120 }}
              >
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </Select>
            </div>

            <div className="row-between">
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Weekly Reports</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Receive weekly summary reports
                </div>
              </div>
              <Select
                value={settings.notifications.weeklyReport ? "enabled" : "disabled"}
                onChange={(e) =>
                  updateGroup("notifications", "weeklyReport", e.target.value === "enabled")
                }
                style={{ width: 120 }}
              >
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </Select>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="System Settings"
          subtitle="Configure system-wide behavior"
        />
        <CardBody>
          <div className="grid" style={{ gap: 16 }}>
            <div className="row-between">
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Auto-Assign Departments</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Automatically assign issues to departments based on category
                </div>
              </div>
              <Select
                value={settings.system.autoAssign ? "enabled" : "disabled"}
                onChange={(e) => updateGroup("system", "autoAssign", e.target.value === "enabled")}
                style={{ width: 120 }}
              >
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </Select>
            </div>

            <div className="row-between">
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>AI Image Detection</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Use AI to detect AI-generated images
                </div>
              </div>
              <Select
                value={settings.system.aiDetection ? "enabled" : "disabled"}
                onChange={(e) => updateGroup("system", "aiDetection", e.target.value === "enabled")}
                style={{ width: 120 }}
              >
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </Select>
            </div>

            <div className="row-between">
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Public Reports</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Allow public viewing of reported issues
                </div>
              </div>
              <Select
                value={settings.system.publicReports ? "enabled" : "disabled"}
                onChange={(e) =>
                  updateGroup("system", "publicReports", e.target.value === "enabled")
                }
                style={{ width: 120 }}
              >
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </Select>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="System Information"
          subtitle="Database and system status"
        />
        <CardBody>
          <div className="grid grid-2" style={{ gap: 16 }}>
            <div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>Database</div>
              <div style={{ fontWeight: 600 }}>MongoDB Atlas</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>AI Service</div>
              <div style={{ fontWeight: 600 }}>Local FastAPI</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>Status</div>
              <div style={{ fontWeight: 600, color: "var(--success)" }}>Operational</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>Version</div>
              <div style={{ fontWeight: 600 }}>1.0.0</div>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="row-between">
        <div style={{ fontSize: 13, color: "var(--muted)" }}>
          Preferences are saved locally in this browser until backend settings endpoints are added
        </div>
        <Button variant="primary" onClick={handleSave} disabled={saving}>
          <Save size={16} />
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </div>
  );
}
