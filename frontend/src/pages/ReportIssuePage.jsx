import { ImagePlus, LocateFixed, Send, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CATEGORY, URGENCY } from "../domain/issues";
import { uploadIssue } from "../services/api";
import { Button } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { Field } from "../components/ui/Field";
import { Input, Select, Textarea } from "../components/ui/Input";
import { ImageLightbox } from "../components/ui/ImageLightbox";

const MAX_PHOTOS = 6;

/**
 * Strictly parse "lat, lng" numeric GPS coordinates only (rejects plain text).
 * Returns { lat, lng, formatted } or null.
 */
function parseCoordinates(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return {
    lat,
    lng,
    formatted: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
  };
}

export function ReportIssuePage() {
  const nav = useNavigate();
  const [photoFiles, setPhotoFiles] = useState([]);
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState(URGENCY.MEDIUM);
  const [category, setCategory] = useState(CATEGORY.GARBAGE);
  const [locationText, setLocationText] = useState("");
  const [location, setLocation] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [lightboxIndex, setLightboxIndex] = useState(-1);

  const previewUrls = useMemo(
    () => photoFiles.map((file) => URL.createObjectURL(file)),
    [photoFiles]
  );

  useEffect(() => {
    return () => {
      for (const url of previewUrls) URL.revokeObjectURL(url);
    };
  }, [previewUrls]);

  const coordError = useMemo(() => {
    if (!locationText.trim()) return "";
    return parseCoordinates(locationText)
      ? ""
      : "Enter valid GPS coordinates only (format: latitude, longitude — e.g. 17.385000, 78.486700).";
  }, [locationText]);

  function handleAddPhotos(e) {
    setError("");
    const incoming = Array.from(e.target.files || []);
    if (incoming.length === 0) return;

    setPhotoFiles((prev) => {
      const combined = [...prev, ...incoming];
      if (combined.length > MAX_PHOTOS) {
        setError(`You can upload up to ${MAX_PHOTOS} photos per complaint.`);
        return combined.slice(0, MAX_PHOTOS);
      }
      return combined;
    });

    e.target.value = "";
  }

  function handleRemovePhoto(index) {
    setPhotoFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleLocationChange(e) {
    const val = e.target.value;
    setLocationText(val);
    const parsed = parseCoordinates(val);
    setLocation(parsed ? { lat: parsed.lat, lng: parsed.lng } : null);
  }

  async function useCurrentLocation() {
    setError("");
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLocation({ lat, lng, accuracy: pos.coords.accuracy });
        setLocationText(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
      },
      (err) => setError(err.message || "Failed to get current location."),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");

    if (photoFiles.length === 0) {
      setError("Please attach at least one photo of the civic issue.");
      return;
    }
    if (!description.trim()) {
      setError("Please add a short description.");
      return;
    }

    const parsedCoords = parseCoordinates(locationText);
    if (!parsedCoords) {
      setError(
        "Valid GPS coordinates are required (latitude, longitude — e.g. 17.385000, 78.486700). Plain text locations are not accepted."
      );
      return;
    }

    setSubmitting(true);
    try {
      await uploadIssue({
        photoFiles,
        description: description.trim(),
        urgency,
        category,
        locationText: parsedCoords.formatted,
        location: { lat: parsedCoords.lat, lng: parsedCoords.lng },
      });
      nav("/profile");
    } catch (err) {
      setError(err?.message || "Failed to submit issue.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 26, letterSpacing: 0.2 }}>Report an issue</h2>
        <p style={{ margin: "8px 0 0", color: "var(--muted)" }}>
          Upload up to {MAX_PHOTOS} photos, describe the problem, set urgency, and provide exact GPS coordinates.
        </p>
      </div>

      <Card>
        <CardHeader
          title="New complaint"
          subtitle="AI screens photos for spam/fake reports before uploading to Cloudinary and routing to the department."
        />
        <CardBody>
          <form onSubmit={onSubmit} className="grid" style={{ gap: 14 }}>
            <div className="grid grid-2">
              <Field
                label={`Photos (${photoFiles.length}/${MAX_PHOTOS}) *`}
                hint="Required: select 1 to 6 images. Large photos are automatically compressed before upload."
              >
                <Input
                  type="file"
                  accept="image/*"
                  multiple
                  required={photoFiles.length === 0}
                  disabled={photoFiles.length >= MAX_PHOTOS}
                  onChange={handleAddPhotos}
                />
              </Field>

              <div
                className="card"
                style={{
                  borderRadius: 16,
                  overflow: "hidden",
                  background: "var(--bg2)",
                  padding: previewUrls.length > 0 ? 10 : 0,
                }}
              >
                {previewUrls.length > 0 ? (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))",
                      gap: 8,
                    }}
                  >
                    {previewUrls.map((src, idx) => (
                      <div
                        key={src}
                        style={{
                          position: "relative",
                          height: 86,
                          borderRadius: 10,
                          overflow: "hidden",
                          border: idx === 0 ? "2px solid var(--primary)" : "1px solid var(--border)",
                          cursor: "zoom-in",
                        }}
                        onClick={() => setLightboxIndex(idx)}
                      >
                        <img
                          alt={`Selected photo ${idx + 1}`}
                          src={src}
                          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        />
                        {idx === 0 ? (
                          <span
                            style={{
                              position: "absolute",
                              bottom: 4,
                              left: 4,
                              fontSize: 10,
                              fontWeight: 700,
                              background: "rgba(37,99,235,0.9)",
                              color: "#fff",
                              padding: "1px 6px",
                              borderRadius: 999,
                            }}
                          >
                            Cover
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemovePhoto(idx);
                          }}
                          aria-label={`Remove photo ${idx + 1}`}
                          style={{
                            position: "absolute",
                            top: 4,
                            right: 4,
                            width: 22,
                            height: 22,
                            borderRadius: "50%",
                            border: "none",
                            background: "rgba(15,23,42,0.78)",
                            color: "#fff",
                            display: "grid",
                            placeItems: "center",
                            cursor: "pointer",
                          }}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      height: 170,
                      display: "grid",
                      placeItems: "center",
                      color: "var(--muted)",
                      gap: 6,
                      padding: 14,
                    }}
                  >
                    <ImagePlus />
                    <div style={{ fontWeight: 700 }}>Photo previews</div>
                    <div style={{ fontSize: 12 }}>Select up to {MAX_PHOTOS} images.</div>
                  </div>
                )}
              </div>
            </div>

            <Field label="Description" hint="Keep it short and specific (what/where/impact).">
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Example: Deep pothole near the metro station causing accidents at night…"
              />
            </Field>

            <div className="grid grid-3" style={{ alignItems: "start" }}>
              <Field label="Urgency">
                <Select value={urgency} onChange={(e) => setUrgency(e.target.value)}>
                  <option value={URGENCY.HIGH}>High</option>
                  <option value={URGENCY.MEDIUM}>Medium</option>
                  <option value={URGENCY.LOW}>Low</option>
                </Select>
              </Field>

              <Field label="Category">
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value={CATEGORY.GARBAGE}>garbage</option>
                  <option value={CATEGORY.POTHOLE}>pothole</option>
                  <option value={CATEGORY.STREETLIGHT}>street light</option>
                </Select>
              </Field>

              <Field
                label="Coordinates (lat, lng)"
                hint={coordError ? undefined : "Example: 17.385000, 78.486700"}
              >
                <Input
                  value={locationText}
                  onChange={handleLocationChange}
                  placeholder="17.385000, 78.486700"
                  inputMode="decimal"
                  aria-invalid={Boolean(coordError)}
                  style={coordError ? { borderColor: "var(--danger)" } : undefined}
                  required
                />
                {coordError ? (
                  <div style={{ fontSize: 12, color: "var(--danger)", fontWeight: 600 }}>
                    {coordError}
                  </div>
                ) : null}
              </Field>
            </div>

            <div className="row-between">
              <Button type="button" onClick={useCurrentLocation} disabled={submitting}>
                <LocateFixed size={16} />
                Use current location
              </Button>

              <Button
                variant="primary"
                type="submit"
                disabled={submitting || Boolean(coordError)}
              >
                <Send size={16} />
                {submitting ? "Submitting…" : "Submit"}
              </Button>
            </div>

            {error ? (
              <div className="badge badge-danger" role="alert" style={{ justifySelf: "start" }}>
                {error}
              </div>
            ) : null}
          </form>
        </CardBody>
      </Card>

      {lightboxIndex >= 0 ? (
        <ImageLightbox
          images={previewUrls}
          currentIndex={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={() => setLightboxIndex(-1)}
          title="Selected photos"
        />
      ) : null}
    </div>
  );
}
