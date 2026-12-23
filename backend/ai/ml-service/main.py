from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import tempfile
import os

from ai_detector import AIDetector
from content_validator import ContentValidator

# --------------------------------------------------
# App setup
# --------------------------------------------------

app = FastAPI(
    title="CivicFix ML Service",
    description="Image validation service for CivicFix",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ai_detector = AIDetector()
content_validator = ContentValidator()

# --------------------------------------------------
# Health check
# --------------------------------------------------

@app.get("/")
def root():
    return {"status": "CivicFix ML Service running"}

# --------------------------------------------------
# Main image analysis endpoint
# --------------------------------------------------

@app.post("/analyze")
async def analyze_image(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image")

    # Save uploaded image temporarily
    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as temp_file:
        contents = await file.read()
        temp_file.write(contents)
        temp_path = temp_file.name

    try:
        # -------------------------------
        # Step 1: AI-generated detection
        # -------------------------------
        ai_result = ai_detector.detect_ai_generated(temp_path)
        ai_prob = float(ai_result.get("ai_generated_probability", 0.5))

        # -------------------------------
        # Step 2: Civic content validation
        # -------------------------------
        content_result = content_validator.validate_content(temp_path)
        content_score = float(content_result.get("content_score", 0.0))
        is_civic = bool(content_result.get("is_civic", False))

        # -------------------------------
        # Step 3: Decision logic (STRICT)
        # -------------------------------
        decision = "MANUAL_REVIEW"
        reason = "Uncertain image"

        # Reject AI-generated images
        if ai_prob > 0.6:
            decision = "REJECT"
            reason = ai_result.get("reason") or "AI-generated or synthetic image detected"

        # Reject non-civic / cartoon / illustration images
        elif not is_civic:
            decision = "REJECT"
            reason = content_result.get("reason", "Non-civic or illustrated image")

        # Borderline real images → manual review
        elif content_score < 0.55:
            decision = "MANUAL_REVIEW"
            reason = "Low-confidence civic image"

        # Accept only high-confidence real civic images
        else:
            decision = "ACCEPT"
            reason = "Valid real-world civic image"

        # -------------------------------
        # Final response
        # -------------------------------
        return {
            "decision": decision,
            "reason": reason,
            "ai_detection": {
                "ai_generated_probability": round(ai_prob, 2)
            },
            "content_validation": {
                "content_score": round(content_score, 2),
                "is_civic": is_civic,
                "details": content_result
            }
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    finally:
        # Cleanup temp file
        if os.path.exists(temp_path):
            os.unlink(temp_path)
