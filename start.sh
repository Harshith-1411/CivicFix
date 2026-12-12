#!/bin/sh
set -e

# Start the Python FastAPI ML service in the background on localhost:8000
cd /app/backend/ai/ml-service
/opt/venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000 &
ML_PID=$!

cleanup() {
  kill "$ML_PID" 2>/dev/null || true
}
trap cleanup INT TERM EXIT

# Start the Node.js Express server (serves both /api/* and frontend/dist)
cd /app/backend
exec node server.js
