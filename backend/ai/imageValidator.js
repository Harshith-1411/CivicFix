const axios = require("axios");
const fs = require("fs");
const path = require("path");
const FormData = require("form-data");

const ML_URL = process.env.ML_SERVICE_URL || "http://localhost:8000/analyze";

function base64ToFile(base64) {
  const parts = String(base64).split(",");
  const encoded = parts.length > 1 ? parts[1] : parts[0];
  if (!encoded) {
    throw new Error("Invalid base64 image data");
  }
  const uploadsDir = path.join(__dirname, "../uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });
  const buffer = Buffer.from(encoded, "base64");
  const filePath = path.join(uploadsDir, `${Date.now()}.jpg`);
  fs.writeFileSync(filePath, buffer);
  return filePath;
}

async function validateImage(photoBase64) {
  if (!photoBase64) {
    return { decision: "REJECT", reason: "No image" };
  }

  let filePath;
  try {
    filePath = base64ToFile(photoBase64);
  } catch {
    return { decision: "REJECT", reason: "Invalid image format" };
  }

  try {
    const form = new FormData();
    form.append("file", fs.createReadStream(filePath));

    const res = await axios.post(ML_URL, form, {
      headers: form.getHeaders(),
      timeout: 20000,
    });

    return res.data;
  } catch {
    return { decision: "MANUAL_REVIEW", reason: "ML unavailable" };
  } finally {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

module.exports = { validateImage };
