import { Edit2, ImagePlus, LocateFixed, Save, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { IssueCard } from "../components/issues/IssueCard";
import { Button, ButtonLink } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { Field } from "../components/ui/Field";
import { Input, Select, Textarea } from "../components/ui/Input";
import { ImageLightbox } from "../components/ui/ImageLightbox";
import {
  CATEGORY,
  URGENCY,
  departmentForCategory,
  getIssuePhotos,
} from "../domain/issues";
import { fetchMyIssues, updateIssue, deleteIssue } from "../services/api";

const MAX_PHOTOS = 6;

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
  return { lat, lng, formatted: `${lat.toFixed(6)}, ${lng.toFixed(6)}` };
}

function normalizeUrgencyValue(val) {
  const s = String(val || "").toLowerCase();
  if (s === "high") return URGENCY.HIGH;
  if (s === "low") return URGENCY.LOW;
  return URGENCY.MEDIUM;
}

function normalizeCategoryValue(val) {
  const s = String(val || "").toLowerCase().replace(/\s+/g, "");
  if (s === "pothole") return CATEGORY.POTHOLE;
  if (s === "streetlight") return CATEGORY.STREETLIGHT;
  return CATEGORY.GARBAGE;
}

export function ProfilePage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState("");

  // Edit modal/panel state
  const [editingId, setEditingId] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editUrgency, setEditUrgency] = useState(URGENCY.MEDIUM);
  const [editCategory, setEditCategory] = useState(CATEGORY.GARBAGE);
  const [editCoords, setEditCoords] = useState("");
  const [keptUrls, setKeptUrls] = useState([]);
  const [removedUrls, setRemovedUrls] = useState([]);
  const [newFiles, setNewFiles] = useState([]);
  const [editError, setEditError] = useState("");
  const [savingId, setSavingId] = useState("");
  const [lightboxState, setLightboxState] = useState(null);

  const newPreviewUrls = useMemo(
    () => newFiles.map((file) => URL.createObjectURL(file)),
    [newFiles]
  );

  useEffect(() => {
    return () => {
      for (const url of newPreviewUrls) URL.revokeObjectURL(url);
    };
  }, [newPreviewUrls]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchMyIssues()
      .then((data) => {
        if (!alive) return;
        setItems(data);
      })
      .catch(() => {
        if (!alive) return;
        setItems([]);
      })
      .finally(() => {
        if (!alive) return;
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [user?.id]);

  const startEdit = (issue) => {
    const photos = getIssuePhotos(issue);
    setEditingId(issue._id || issue.id);
    setEditDesc(issue.description || "");
    setEditUrgency(normalizeUrgencyValue(issue.urgency));
    setEditCategory(normalizeCategoryValue(issue.category));
    setEditCoords(
      issue.location?.lat !== undefined && issue.location?.lng !== undefined
        ? `${Number(issue.location.lat).toFixed(6)}, ${Number(issue.location.lng).toFixed(6)}`
        : issue.locationText || ""
    );
    setKeptUrls(photos);
    setRemovedUrls([]);
    setNewFiles([]);
    setEditError("");
  };

  const cancelEdit = () => {
    setEditingId("");
    setEditDesc("");
    setKeptUrls([]);
    setRemovedUrls([]);
    setNewFiles([]);
    setEditError("");
  };

  const totalEditPhotos = keptUrls.length + newFiles.length;

  const handleRemoveExistingPhoto = (url) => {
    if (keptUrls.length + newFiles.length <= 1) {
      setEditError("A complaint must have at least one photo. Add a new photo before removing this one.");
      return;
    }
    setEditError("");
    setKeptUrls((prev) => prev.filter((u) => u !== url));
    setRemovedUrls((prev) => [...prev, url]);
  };

  const handleAddNewFiles = (e) => {
    const incoming = Array.from(e.target.files || []);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_PHOTOS - keptUrls.length - newFiles.length;
    if (remainingSlots <= 0) {
      setEditError(`Maximum ${MAX_PHOTOS} photos allowed per complaint.`);
      e.target.value = "";
      return;
    }

    setEditError("");
    setNewFiles((prev) => [...prev, ...incoming.slice(0, remainingSlots)]);
    if (incoming.length > remainingSlots) {
      setEditError(`Only ${remainingSlots} more photo(s) could be added (max ${MAX_PHOTOS}).`);
    }
    e.target.value = "";
  };

  const handleRemoveNewFile = (idx) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUseCurrentCoords = () => {
    setEditError("");
    if (!navigator.geolocation) {
      setEditError("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setEditCoords(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
      },
      (err) => setEditError(err.message || "Failed to get current location."),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const handleSave = async (issue) => {
    const id = issue._id || issue.id;
    setEditError("");

    if (!editDesc.trim()) {
      setEditError("Description cannot be empty.");
      return;
    }

    const parsedCoords = parseCoordinates(editCoords);
    if (!parsedCoords) {
      setEditError("Enter valid GPS coordinates (latitude, longitude — e.g. 17.385000, 78.486700).");
      return;
    }

    if (keptUrls.length + newFiles.length === 0) {
      setEditError("At least one photo is required.");
      return;
    }

    setSavingId(id);
    try {
      const updated = await updateIssue(id, {
        description: editDesc.trim(),
        urgency: editUrgency,
        category: editCategory,
        department: departmentForCategory(editCategory),
        locationText: parsedCoords.formatted,
        location: { lat: parsedCoords.lat, lng: parsedCoords.lng },
        removedPhotoUrls: removedUrls,
        newPhotoFiles: newFiles,
      });
      setItems((prev) => prev.map((i) => ((i._id || i.id) === id ? updated : i)));
      cancelEdit();
    } catch (err) {
      setEditError(err.message || "Failed to update complaint.");
    } finally {
      setSavingId("");
    }
  };

  const handleDelete = async (issueId) => {
    if (!window.confirm("Are you sure you want to delete this issue? This action cannot be undone.")) {
      return;
    }
    setDeletingId(issueId);
    try {
      await deleteIssue(issueId);
      setItems((prev) => prev.filter((i) => i._id !== issueId && i.id !== issueId));
      if (editingId === issueId) cancelEdit();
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
          <h2 style={{ margin: 0, fontSize: 26, letterSpacing: 0.2 }}>Your profile</h2>
          <p style={{ margin: "8px 0 0", color: "var(--muted)" }}>
            View, edit (including photos &amp; details), or delete your own submitted complaints.
          </p>
        </div>
        <ButtonLink to="/report" variant="primary">
          New complaint
        </ButtonLink>
      </div>

      <Card>
        <CardHeader
          title="Your complaints"
          subtitle={
            user
              ? `Logged in as ${user.name || user.email} (${user.email})`
              : "Your submitted issues."
          }
        />
        <CardBody>
          {loading ? (
            <div style={{ color: "var(--muted)" }}>Loading…</div>
          ) : items.length === 0 ? (
            <div style={{ color: "var(--muted)" }}>
              You haven’t reported anything yet.{" "}
              <ButtonLink to="/report" className="btn-primary btn-sm">
                Report an issue
              </ButtonLink>
              .
            </div>
          ) : (
            <div className="grid" style={{ gap: 16 }}>
              {items.map((issue) => {
                const key = issue._id || issue.id;
                const isEditing = editingId === key;
                const combinedEditPreviews = [...keptUrls, ...newPreviewUrls];

                return (
                  <div key={key} className="grid" style={{ gap: 10 }}>
                    <IssueCard
                      issue={issue}
                      layout="list"
                      canDelete={true}
                      onDelete={handleDelete}
                      isDeleting={deletingId === key}
                      rightSlot={
                        <Button
                          size="sm"
                          variant={isEditing ? "primary" : "ghost"}
                          onClick={() => (isEditing ? cancelEdit() : startEdit(issue))}
                          style={{ padding: "6px 12px" }}
                        >
                          {isEditing ? <X size={14} /> : <Edit2 size={14} />}
                          {isEditing ? "Close edit" : "Edit"}
                        </Button>
                      }
                    />

                    {isEditing ? (
                      <Card
                        style={{
                          background: "var(--bg2)",
                          border: "1px solid rgba(59, 130, 246, 0.3)",
                        }}
                      >
                        <CardHeader
                          title={`Edit ${issue.id}`}
                          subtitle="Update details, GPS coordinates, or add/remove photos (status can only be changed by admins)."
                        />
                        <CardBody>
                          <div className="grid" style={{ gap: 14 }}>
                            {/* Photos editor */}
                            <Field
                              label={`Photos (${totalEditPhotos}/${MAX_PHOTOS})`}
                              hint="Click any thumbnail to zoom. Remove old photos or upload new ones."
                            >
                              <div
                                style={{
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: 10,
                                  alignItems: "center",
                                }}
                              >
                                {keptUrls.map((url, idx) => (
                                  <div
                                    key={`${url}-${idx}`}
                                    style={{
                                      position: "relative",
                                      width: 88,
                                      height: 76,
                                      borderRadius: 10,
                                      overflow: "hidden",
                                      border: "1px solid var(--border)",
                                      cursor: "zoom-in",
                                      background: "#fff",
                                    }}
                                    onClick={() =>
                                      setLightboxState({
                                        images: combinedEditPreviews,
                                        index: idx,
                                        title: `${issue.id} photos`,
                                      })
                                    }
                                  >
                                    <img
                                      src={url}
                                      alt={`Existing photo ${idx + 1}`}
                                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                    />
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleRemoveExistingPhoto(url);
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
                                        background: "rgba(220, 38, 38, 0.92)",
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

                                {newPreviewUrls.map((url, idx) => (
                                  <div
                                    key={url}
                                    style={{
                                      position: "relative",
                                      width: 88,
                                      height: 76,
                                      borderRadius: 10,
                                      overflow: "hidden",
                                      border: "2px solid var(--primary)",
                                      cursor: "zoom-in",
                                      background: "#fff",
                                    }}
                                    onClick={() =>
                                      setLightboxState({
                                        images: combinedEditPreviews,
                                        index: keptUrls.length + idx,
                                        title: `${issue.id} photos`,
                                      })
                                    }
                                  >
                                    <img
                                      src={url}
                                      alt={`New photo ${idx + 1}`}
                                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                    />
                                    <span
                                      style={{
                                        position: "absolute",
                                        bottom: 3,
                                        left: 3,
                                        fontSize: 9.5,
                                        fontWeight: 700,
                                        background: "var(--primary)",
                                        color: "#fff",
                                        padding: "1px 5px",
                                        borderRadius: 999,
                                      }}
                                    >
                                      New
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleRemoveNewFile(idx);
                                      }}
                                      aria-label={`Remove new photo ${idx + 1}`}
                                      style={{
                                        position: "absolute",
                                        top: 4,
                                        right: 4,
                                        width: 22,
                                        height: 22,
                                        borderRadius: "50%",
                                        border: "none",
                                        background: "rgba(15, 23, 42, 0.85)",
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

                                {totalEditPhotos < MAX_PHOTOS ? (
                                  <label
                                    style={{
                                      width: 88,
                                      height: 76,
                                      borderRadius: 10,
                                      border: "1.5px dashed #94a3b8",
                                      background: "#ffffff",
                                      color: "var(--primary2)",
                                      display: "flex",
                                      flexDirection: "column",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      gap: 4,
                                      fontSize: 11,
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                  >
                                    <ImagePlus size={18} />
                                    <span>Add</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      multiple
                                      onChange={handleAddNewFiles}
                                      style={{ display: "none" }}
                                    />
                                  </label>
                                ) : null}
                              </div>
                            </Field>

                            <Field label="Description">
                              <Textarea
                                value={editDesc}
                                onChange={(e) => setEditDesc(e.target.value)}
                              />
                            </Field>

                            <div className="grid grid-3">
                              <Field label="Category">
                                <Select
                                  value={editCategory}
                                  onChange={(e) => setEditCategory(e.target.value)}
                                >
                                  <option value={CATEGORY.GARBAGE}>garbage</option>
                                  <option value={CATEGORY.POTHOLE}>pothole</option>
                                  <option value={CATEGORY.STREETLIGHT}>street light</option>
                                </Select>
                              </Field>

                              <Field label="Urgency">
                                <Select
                                  value={editUrgency}
                                  onChange={(e) => setEditUrgency(e.target.value)}
                                >
                                  <option value={URGENCY.HIGH}>High</option>
                                  <option value={URGENCY.MEDIUM}>Medium</option>
                                  <option value={URGENCY.LOW}>Low</option>
                                </Select>
                              </Field>

                              <Field label="Coordinates (lat, lng)">
                                <Input
                                  value={editCoords}
                                  onChange={(e) => setEditCoords(e.target.value)}
                                  placeholder="17.385000, 78.486700"
                                />
                              </Field>
                            </div>

                            {editError ? (
                              <div className="badge badge-danger" role="alert" style={{ justifySelf: "start" }}>
                                {editError}
                              </div>
                            ) : null}

                            <div className="row-between">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={handleUseCurrentCoords}
                              >
                                <LocateFixed size={14} />
                                Use current location
                              </Button>

                              <div className="row" style={{ gap: 8 }}>
                                <Button size="sm" variant="ghost" onClick={cancelEdit} disabled={savingId === key}>
                                  Cancel
                                </Button>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={savingId === key}
                                  onClick={() => handleSave(issue)}
                                >
                                  <Save size={14} />
                                  {savingId === key ? "Saving…" : "Save changes"}
                                </Button>
                              </div>
                            </div>
                          </div>
                        </CardBody>
                      </Card>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>

      {lightboxState ? (
        <ImageLightbox
          images={lightboxState.images}
          currentIndex={lightboxState.index}
          onIndexChange={(index) => setLightboxState((prev) => (prev ? { ...prev, index } : null))}
          onClose={() => setLightboxState(null)}
          title={lightboxState.title}
        />
      ) : null}
    </div>
  );
}
