export const URGENCY = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export const STATUS = {
  PENDING: "pending",
  IN_PROGRESS: "in_progress",
  RESOLVED: "resolved",
};

export const CATEGORY = {
  GARBAGE: "garbage",
  POTHOLE: "pothole",
  STREETLIGHT: "streetlight",
};

function norm(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

export function urgencyTone(urgency) {
  const u = norm(urgency);
  if (u === "high") return "danger";
  if (u === "medium") return "warning";
  return "info";
}

export function urgencyLabel(urgency) {
  const u = norm(urgency);
  if (u === "high") return "High";
  if (u === "medium") return "Medium";
  if (u === "low") return "Low";
  return urgency || "";
}

export function statusTone(status) {
  const s = norm(status);
  if (s === "resolved") return "success";
  if (s === "inprogress") return "warning";
  return "info";
}

export function statusLabel(status) {
  const s = norm(status);
  if (s === "inprogress") return "in progress";
  if (s === "resolved") return "resolved";
  if (s === "pending") return "pending";
  return status || "";
}

export function categoryLabel(category) {
  const c = norm(category);
  if (c === "streetlight") return "street light";
  if (c === "pothole") return "pothole";
  if (c === "garbage") return "garbage";
  return category || "";
}

export function departmentForCategory(category) {
  const c = norm(category);
  if (c === "garbage") return "GHMC – Sanitation";
  if (c === "pothole") return "Roads & Transport";
  if (c === "streetlight") return "Electrical Department";
  return "General";
}

export function getIssuePhotos(issue) {
  if (!issue) return [];
  if (Array.isArray(issue.photoUrls) && issue.photoUrls.length > 0) {
    return issue.photoUrls.filter(Boolean);
  }
  if (issue.photoUrl) {
    return [issue.photoUrl];
  }
  return [];
}
