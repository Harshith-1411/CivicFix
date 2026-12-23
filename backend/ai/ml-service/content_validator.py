import cv2
import numpy as np

MAX_ANALYSIS_DIM = 512

def _resize_for_analysis(image, max_dim=MAX_ANALYSIS_DIM):
    h, w = image.shape[:2]
    largest = max(h, w)
    if largest <= max_dim:
        return image
    scale = max_dim / float(largest)
    new_w = max(1, int(w * scale))
    new_h = max(1, int(h * scale))
    return cv2.resize(image, (new_w, new_h), interpolation=cv2.INTER_AREA)

class ContentValidator:
    def validate_content(self, image_path):
        image = cv2.imread(image_path)
        if image is None:
            return {"content_score": 0.0, "is_civic": False, "reason": "Unreadable image"}

        # Downscale large photos to keep memory usage low on small containers
        image = _resize_for_analysis(image)
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)

        # ---- Rule 1: Reject cartoons / anime (low texture variance) ----
        texture_var = np.var(gray)
        if texture_var < 200:
            return {
                "content_score": 0.1,
                "is_civic": False,
                "reason": "Cartoon / illustration detected"
            }

        # ---- Rule 2: Require real-world noise ----
        lap_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        if lap_var < 80:
            return {
                "content_score": 0.2,
                "is_civic": False,
                "reason": "Unrealistically smooth image"
            }

        # ---- Rule 3: Outdoor + ground color check ----
        h, s, v = cv2.split(hsv)

        gray_ratio = np.sum(s < 40) / s.size
        green_ratio = np.sum((h > 35) & (h < 85)) / h.size
        brown_ratio = np.sum((h > 10) & (h < 25)) / h.size

        outdoor_score = gray_ratio + green_ratio + brown_ratio

        # ---- Rule 4: Edge density (real scenes are messy) ----
        edges = cv2.Canny(gray, 50, 150)
        edge_density = np.sum(edges > 0) / edges.size

        content_score = float(min(
            (float(outdoor_score) * 0.5) +
            (float(edge_density) * 2.0) +
            (float(texture_var) / 2000.0),
            1.0
        ))

        return {
            "content_score": round(content_score, 2),
            "is_civic": bool(content_score > 0.5),
            "texture_variance": round(float(texture_var), 2),
            "edge_density": round(float(edge_density), 4)
        }
