import cv2
import numpy as np

class AIDetector:
    def detect_ai_generated(self, image_path):
        image = cv2.imread(image_path)
        if image is None:
            return {"ai_generated_probability": 0.5}

        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

        fft = np.fft.fft2(gray)
        fft_shift = np.fft.fftshift(fft)
        magnitude = np.abs(fft_shift)

        h, w = magnitude.shape
        center = magnitude[h//4:3*h//4, w//4:3*w//4]

        freq_ratio = np.mean(magnitude) / (np.mean(center) + 1e-6)
        ai_prob = min(max(freq_ratio / 3, 0), 1)

        lap_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        if lap_var < 50:
            ai_prob += 0.2

        return {
            "ai_generated_probability": round(min(ai_prob, 1.0), 2)
        }
