import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import "./imageLightbox.css";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

/**
 * Fullscreen adaptive image viewer with interactive zoom, drag-to-pan,
 * wheel zoom, double-click toggle, left/right navigation, and keyboard support.
 */
export function ImageLightbox({
  images = [],
  currentIndex = 0,
  onIndexChange,
  onClose,
  title = "Issue photo",
}) {
  const total = images.length;
  const safeIndex = total > 0 ? ((currentIndex % total) + total) % total : 0;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Reset zoom and pan whenever the active photo changes
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [safeIndex]);

  useEffect(() => {
    if (total === 0) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
      if (total > 1 && e.key === "ArrowLeft") onIndexChange?.((safeIndex - 1 + total) % total);
      if (total > 1 && e.key === "ArrowRight") onIndexChange?.((safeIndex + 1) % total);
      if (e.key === "+" || e.key === "=") {
        setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
      }
      if (e.key === "-") {
        setZoom((z) => {
          const next = Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2)));
          if (next <= 1) setPan({ x: 0, y: 0 });
          return next;
        });
      }
      if (e.key === "0") {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [total, safeIndex, onIndexChange, onClose]);

  if (total === 0) return null;

  const handleZoomIn = (e) => {
    e?.stopPropagation();
    setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
  };

  const handleZoomOut = (e) => {
    e?.stopPropagation();
    setZoom((z) => {
      const next = Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleResetZoom = (e) => {
    e?.stopPropagation();
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleDoubleClick = (e) => {
    e.stopPropagation();
    if (zoom > 1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else {
      setZoom(2);
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((z) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((z + delta).toFixed(2))));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e) => {
    if (zoom <= 1) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e) => {
    if (!dragging || zoom <= 1) return;
    e.stopPropagation();
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
  };

  const handlePointerUp = (e) => {
    if (!dragging) return;
    e.stopPropagation();
    setDragging(false);
  };

  const goPrev = (e) => {
    e.stopPropagation();
    onIndexChange?.((safeIndex - 1 + total) % total);
  };

  const goNext = (e) => {
    e.stopPropagation();
    onIndexChange?.((safeIndex + 1) % total);
  };

  return createPortal(
    <div
      className={`lightbox-backdrop ${total > 1 ? "has-thumbs" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} (${safeIndex + 1} of ${total})`}
      onClick={onClose}
      onWheel={handleWheel}
    >
      <div className="lightbox-topbar" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-meta">
          <span className="lightbox-title">{title}</span>
          <span className="lightbox-counter">
            {safeIndex + 1} / {total}
          </span>
        </div>

        <div className="lightbox-controls">
          <button
            type="button"
            className="lightbox-ctrl-btn"
            onClick={handleZoomOut}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
            title="Zoom out (-)"
          >
            <ZoomOut size={18} />
          </button>
          <span className="lightbox-zoom-readout">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="lightbox-ctrl-btn"
            onClick={handleZoomIn}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
            title="Zoom in (+)"
          >
            <ZoomIn size={18} />
          </button>
          <button
            type="button"
            className="lightbox-ctrl-btn"
            onClick={handleResetZoom}
            disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
            aria-label="Reset zoom"
            title="Reset zoom (0)"
          >
            <RotateCcw size={16} />
          </button>
          <button
            type="button"
            className="lightbox-close-btn"
            onClick={onClose}
            aria-label="Close photo viewer"
            title="Close (Esc)"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {total > 1 ? (
        <button
          type="button"
          className="lightbox-nav-btn lightbox-nav-prev"
          onClick={goPrev}
          aria-label="Previous photo"
        >
          <ChevronLeft size={28} />
        </button>
      ) : null}

      <div className="lightbox-stage" onClick={onClose}>
        <img
          src={images[safeIndex]}
          alt={`${title} ${safeIndex + 1} of ${total}`}
          className={`lightbox-image ${zoom > 1 ? "is-zoomed" : ""} ${dragging ? "is-dragging" : ""}`}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={handleDoubleClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>

      {total > 1 ? (
        <button
          type="button"
          className="lightbox-nav-btn lightbox-nav-next"
          onClick={goNext}
          aria-label="Next photo"
        >
          <ChevronRight size={28} />
        </button>
      ) : null}

      {total > 1 ? (
        <div className="lightbox-thumbs" onClick={(e) => e.stopPropagation()}>
          {images.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              className={`lightbox-thumb ${idx === safeIndex ? "is-active" : ""}`}
              onClick={() => onIndexChange?.(idx)}
              aria-label={`View photo ${idx + 1}`}
            >
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      ) : null}
    </div>,
    document.body
  );
}
