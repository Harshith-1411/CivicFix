/**
 * HTTP API for CivicFix (MongoDB + Cloudinary backed)
 */
import { STATUS, departmentForCategory } from "../domain/issues";

const TOKEN_STORAGE_KEY = "civicfix_auth_token";

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (private mode, etc.)
  }
}

function authHeaders(extra = {}) {
  const token = getStoredToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}

async function safeJson(res) {
  if (!res.ok) {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error(
        `Server temporarily unavailable (${res.status}). It may be waking up or restarting — please try again in a moment.`
      );
    }
    const text = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      // Response is plain text or HTML
    }
    const detail = parsed?.reason
      ? `${parsed.error || "Error"}: ${parsed.reason}`
      : parsed?.message || parsed?.error;
    if (detail) {
      throw new Error(detail);
    }
    const isHtml = text.trim().startsWith("<");
    throw new Error(
      isHtml ? `Request failed with status ${res.status}` : text || `Request failed with status ${res.status}`
    );
  }
  return res.json();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Downscale and compress large photos client-side before sending for AI check + Cloudinary upload.
 */
export async function compressImageToBase64(file, { maxDim = 1280, quality = 0.8 } = {}) {
  if (!file) return "";
  if (!file.type || !file.type.startsWith("image/")) {
    return fileToBase64(file);
  }

  // Preserve original bytes (and metadata/C2PA tags) for images under 1.5 MB
  if (
    file.size < 1.5 * 1024 * 1024 &&
    (file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp")
  ) {
    return fileToBase64(file);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        let { width, height } = img;
        const largest = Math.max(width, height);
        if (largest > maxDim) {
          const scale = maxDim / largest;
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          fileToBase64(file).then(resolve, reject);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", quality);
        URL.revokeObjectURL(objectUrl);
        resolve(compressed);
      } catch {
        URL.revokeObjectURL(objectUrl);
        fileToBase64(file).then(resolve, reject);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      fileToBase64(file).then(resolve, reject);
    };

    img.src = objectUrl;
  });
}

function normalizeIssuePhotos(issue) {
  const validUrls = [];
  if (Array.isArray(issue.photoUrls) && issue.photoUrls.length > 0) {
    for (const url of issue.photoUrls) {
      if (url && (url.startsWith("data:image") || url.startsWith("http"))) {
        validUrls.push(url);
      }
    }
  }
  if (
    validUrls.length === 0 &&
    issue.photoUrl &&
    (issue.photoUrl.startsWith("data:image") || issue.photoUrl.startsWith("http"))
  ) {
    validUrls.push(issue.photoUrl);
  }

  return {
    ...issue,
    photoUrl: validUrls[0] || "",
    photoUrls: validUrls,
  };
}

// ---------------- Auth API ----------------

export async function apiLogin({ email, password }) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return safeJson(res);
}

export async function apiRegister({ name, email, password }) {
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return safeJson(res);
}

export async function apiGetMe() {
  const token = getStoredToken();
  if (!token) return null;
  const res = await fetch("/api/auth/me", {
    headers: authHeaders(),
  });
  if (!res.ok) return null;
  return res.json();
}

// ---------------- Issues API ----------------

export async function uploadIssue({
  photoFiles = [],
  photoFile,
  description,
  urgency,
  category,
  locationText,
  location,
}) {
  const files = photoFiles.length > 0 ? photoFiles : photoFile ? [photoFile] : [];
  const photoUrls = await Promise.all(files.map((f) => compressImageToBase64(f)));

  const payload = {
    category,
    urgency,
    status: STATUS.PENDING,
    locationText: locationText || "",
    location,
    description,
    photoUrl: photoUrls[0] || "",
    photoUrls,
    department: departmentForCategory(category),
  };

  const res = await fetch("/api/issues", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });

  const created = await safeJson(res);
  return normalizeIssuePhotos(created);
}

export async function fetchIssues({ q, urgency, status, category } = {}) {
  const params = new URLSearchParams();
  if (q) params.append("q", q);
  if (urgency) params.append("urgency", urgency);
  if (status) params.append("status", status);
  if (category) params.append("category", category);

  const res = await fetch(`/api/issues?${params.toString()}`);
  const issues = await safeJson(res);
  return issues.map(normalizeIssuePhotos);
}

export async function fetchMyIssues() {
  const res = await fetch("/api/issues/mine", {
    headers: authHeaders(),
  });
  const issues = await safeJson(res);
  return issues.map(normalizeIssuePhotos);
}

export async function updateIssue(issueId, updates) {
  const body = { ...updates };
  if (Array.isArray(updates.newPhotoFiles) && updates.newPhotoFiles.length > 0) {
    body.newPhotos = await Promise.all(updates.newPhotoFiles.map((f) => compressImageToBase64(f)));
    delete body.newPhotoFiles;
  }

  const res = await fetch(`/api/issues/${issueId}`, {
    method: "PATCH",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  const updated = await safeJson(res);
  return normalizeIssuePhotos(updated);
}

export async function updateIssueStatus({ issueId, status }) {
  return updateIssue(issueId, { status });
}

export async function updateIssueUrgency({ issueId, urgency }) {
  return updateIssue(issueId, { urgency });
}

export async function deleteIssue(issueId) {
  const res = await fetch(`/api/issues/${issueId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return safeJson(res);
}

export async function fetchPublicStats() {
  const res = await fetch("/api/stats");
  return safeJson(res);
}

export async function fetchAdminStats() {
  const res = await fetch("/api/admin/stats", {
    headers: authHeaders(),
  });
  return safeJson(res);
}
