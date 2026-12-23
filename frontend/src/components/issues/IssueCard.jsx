import { useState } from "react";
import { Images, MapPin, ShieldAlert, Timer, Trash2 } from "lucide-react";
import {
  categoryLabel,
  getIssuePhotos,
  statusLabel,
  statusTone,
  urgencyLabel,
  urgencyTone,
} from "../../domain/issues";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ImageLightbox } from "../ui/ImageLightbox";
import "./issueCard.css";

export function IssueCard({
  issue,
  layout = "list",
  compact = false,
  rightSlot,
  onDelete,
  canDelete = false,
  isDeleting = false,
}) {
  const photos = getIssuePhotos(issue);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const isGrid = layout === "grid";

  const openPhoto = (e) => {
    e.stopPropagation();
    if (photos.length === 0) return;
    setLightboxIndex(0);
    setLightboxOpen(true);
  };

  return (
    <>
      <Card
        className={[
          "issue-card",
          isGrid ? "issue-card-grid" : "issue-card-list",
          compact ? "issue-card-compact" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div
          className="issue-media"
          role="button"
          tabIndex={0}
          onClick={openPhoto}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openPhoto(e);
            }
          }}
          aria-label={`Zoom photo${photos.length > 1 ? ` (1 of ${photos.length})` : ""}`}
        >
          <img
            className="issue-media-backdrop"
            alt=""
            aria-hidden="true"
            src={photos[0] || issue.photoUrl}
          />
          <img
            className="issue-img"
            alt={`${categoryLabel(issue.category)} issue`}
            src={photos[0] || issue.photoUrl}
          />
          {photos.length > 1 ? (
            <span className="issue-photo-count">
              <Images size={13} />
              {photos.length} photos
            </span>
          ) : null}
          <span className="issue-photo-zoom-hint">Click to zoom</span>
        </div>

        <div className="issue-content">
          <div className="row-between">
            <div className="issue-id">{issue.id}</div>
            <div className="row" style={{ gap: 6 }}>
              <Badge tone={urgencyTone(issue.urgency)}>
                <Timer size={13} /> {urgencyLabel(issue.urgency)}
              </Badge>
              <Badge tone={statusTone(issue.status)}>{statusLabel(issue.status)}</Badge>
            </div>
          </div>

          <div className="issue-title">{categoryLabel(issue.category)}</div>
          <div className="issue-desc">{issue.description}</div>

          <div className="issue-meta">
            <div className="meta-item">
              <MapPin size={14} /> {issue.locationText || "Unknown location"}
            </div>
            <div className="meta-item">
              <ShieldAlert size={14} /> AI: {issue.aiVerdict}
            </div>
          </div>

          <div className="row-between issue-footer">
            <div className="issue-dept">{issue.department}</div>
            <div className="row" style={{ gap: 8, alignItems: "center" }}>
              {rightSlot ? <div>{rightSlot}</div> : null}
              {canDelete && onDelete ? (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={isDeleting}
                  onClick={() => onDelete(issue._id || issue.id)}
                  style={{ minWidth: "auto", padding: "6px 12px" }}
                >
                  <Trash2 size={14} />
                  {isDeleting ? "Deleting…" : "Delete"}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      {lightboxOpen ? (
        <ImageLightbox
          images={photos}
          currentIndex={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={() => setLightboxOpen(false)}
          title={`${issue.id || "Issue"} • ${categoryLabel(issue.category)}`}
        />
      ) : null}
    </>
  );
}
