import cv2
import numpy as np

class ContentValidator:
    def validate_content(self, image_path):
        image = cv2.imread(image_path)
        if image is None:
            return {"content_score": 0.0, "reason": "Unreadable image"}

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

        content_score = min(
            (outdoor_score * 0.5) +
            (edge_density * 2) +
            (texture_var / 2000),
            1.0
        )

        return {
            "content_score": round(content_score, 2),
            "is_civic": content_score > 0.5,
            "texture_variance": round(texture_var, 2),
            "edge_density": round(edge_density, 4)
        }
