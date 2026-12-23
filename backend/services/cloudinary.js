const axios = require("axios");
const crypto = require("crypto");
const FormData = require("form-data");

/**
 * Parse Cloudinary credentials from CLOUDINARY_URL (preferred single env var)
 * or fall back to CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET.
 */
function getCloudinaryConfig() {
  const rawUrl = (process.env.CLOUDINARY_URL || "").trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const cloudName = parsed.hostname;
      const apiKey = decodeURIComponent(parsed.username || "");
      const apiSecret = decodeURIComponent(parsed.password || "");
      if (cloudName && apiKey && apiSecret) {
        return { cloudName, apiKey, apiSecret };
      }
    } catch {
      console.warn("Invalid CLOUDINARY_URL format; falling back to individual variables.");
    }
  }

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();

  if (cloudName && apiKey && apiSecret) {
    return { cloudName, apiKey, apiSecret };
  }

  return null;
}

function isCloudinaryConfigured() {
  return Boolean(getCloudinaryConfig());
}

function signParams(params, apiSecret) {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");

  return crypto.createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}

function slugify(value, fallback = "issue") {
  const cleaned = String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

/**
 * Build a readable, meaningful Cloudinary public_id (without folder prefix).
 * Example: "pothole-2026-12-24-issue-1735000123456" or "...-1" for multi-photo issues.
 */
function buildIssuePublicId({ category, issueId, createdAt, index }) {
  const categorySlug = slugify(category, "civic-issue");
  const dateObj = createdAt ? new Date(createdAt) : new Date();
  const datePart = Number.isNaN(dateObj.getTime())
    ? new Date().toISOString().slice(0, 10)
    : dateObj.toISOString().slice(0, 10);
  const idSlug = slugify(issueId, String(Date.now()));
  const suffix = index ? `-${index}` : "";
  return `${categorySlug}-${datePart}-${idSlug}${suffix}`;
}

/**
 * Upload a base64 data URI (or image URL) to Cloudinary with a meaningful name.
 * Returns { url, publicId }.
 */
async function uploadIssueImage({ photoDataUrl, category, issueId, createdAt, index, folder = "civicfix/issues" }) {
  const config = getCloudinaryConfig();
  if (!config) {
    throw new Error("Cloudinary is not configured. Set CLOUDINARY_URL in backend/.env.");
  }

  if (!photoDataUrl || typeof photoDataUrl !== "string") {
    throw new Error("Missing image data for Cloudinary upload.");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = buildIssuePublicId({ category, issueId, createdAt, index });

  const signedParams = {
    folder,
    overwrite: "true",
    public_id: publicId,
    timestamp,
  };
  const signature = signParams(signedParams, config.apiSecret);

  const form = new FormData();
  form.append("file", photoDataUrl);
  form.append("api_key", config.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("public_id", publicId);
  form.append("overwrite", "true");
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`;
  const res = await axios.post(endpoint, form, {
    headers: form.getHeaders(),
    timeout: 30000,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });

  return {
    url: res.data.secure_url,
    publicId: res.data.public_id,
  };
}

/**
 * Delete an image from Cloudinary by its public_id.
 */
async function deleteCloudinaryImage(publicId) {
  if (!publicId) return false;
  const config = getCloudinaryConfig();
  if (!config) return false;

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signParams({ public_id: publicId, timestamp }, config.apiSecret);

    const form = new FormData();
    form.append("public_id", publicId);
    form.append("api_key", config.apiKey);
    form.append("timestamp", String(timestamp));
    form.append("signature", signature);

    const endpoint = `https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`;
    await axios.post(endpoint, form, {
      headers: form.getHeaders(),
      timeout: 15000,
    });
    return true;
  } catch (err) {
    console.warn("Failed to delete image from Cloudinary:", publicId, err.message);
    return false;
  }
}

module.exports = {
  getCloudinaryConfig,
  isCloudinaryConfigured,
  buildIssuePublicId,
  uploadIssueImage,
  deleteCloudinaryImage,
};
