const axios = require("axios");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const FormData = require("form-data");

const ML_URL = process.env.ML_SERVICE_URL || "http://localhost:8000/analyze";
const ML_HEALTH_URL = (() => {
  try {
    const parsed = new URL(ML_URL);
    return `${parsed.origin}/`;
  } catch {
    return "http://localhost:8000/";
  }
})();

let lastWarmupAt = 0;

/**
 * Fire-and-forget ping to wake/warm the Python ML service without blocking requests.
 */
function warmupMLService() {
  const now = Date.now();
  if (now - lastWarmupAt < 30000) return;
  lastWarmupAt = now;
  axios.get(ML_HEALTH_URL, { timeout: 5000 }).catch(() => {
    // Ignore errors during warm-up; uploads gracefully fall back to MANUAL_REVIEW
  });
}

const MIME_EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

function base64ToFile(base64) {
  const raw = String(base64);
  const commaIdx = raw.indexOf(",");
  const header = commaIdx !== -1 ? raw.slice(0, commaIdx) : "";
  const encoded = commaIdx !== -1 ? raw.slice(commaIdx + 1) : raw;

  if (!encoded) {
    throw new Error("Invalid base64 image data");
  }

  const mimeMatch = header.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64$/i);
  const contentType = mimeMatch ? mimeMatch[1].toLowerCase() : "image/jpeg";
  const ext = MIME_EXTENSIONS[contentType] || ".jpg";

  const uploadsDir = path.join(__dirname, "../uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });
  const buffer = Buffer.from(encoded, "base64");
  if (!buffer.length) {
    throw new Error("Empty image buffer");
  }

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  const filePath = path.join(uploadsDir, filename);
  fs.writeFileSync(filePath, buffer);
  return { filePath, filename, contentType };
}

async function validateImage(photoBase64) {
  if (!photoBase64) {
    return { decision: "REJECT", reason: "No image" };
  }

  let fileInfo;
  try {
    fileInfo = base64ToFile(photoBase64);
  } catch {
    return { decision: "REJECT", reason: "Invalid image format" };
  }

  try {
    const form = new FormData();
    form.append("file", fs.createReadStream(fileInfo.filePath), {
      filename: fileInfo.filename,
      contentType: fileInfo.contentType,
    });

    const res = await axios.post(ML_URL, form, {
      headers: form.getHeaders(),
      timeout: 15000,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    });

    console.log("ML verdict:", {
      decision: res.data?.decision,
      reason: res.data?.reason,
      aiProb: res.data?.ai_detection?.ai_generated_probability,
      contentScore: res.data?.content_validation?.content_score,
    });

    return res.data;
  } catch (err) {
    console.warn("ML validation unavailable, falling back to MANUAL_REVIEW:", err.message);
    return { decision: "MANUAL_REVIEW", reason: "ML unavailable" };
  } finally {
    if (fileInfo?.filePath) {
      try {
        if (fs.existsSync(fileInfo.filePath)) {
          fs.unlinkSync(fileInfo.filePath);
        }
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

module.exports = { validateImage, warmupMLService };
