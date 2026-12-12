# Stage 1: Build React + Vite frontend
FROM node:20-bookworm-slim AS frontend-build
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Stage 2: Unified runtime (Node.js API + static React frontend + Python ML service)
FROM node:20-bookworm-slim
WORKDIR /app

# Install Python 3 for the FastAPI + OpenCV ML service
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
  && rm -rf /var/lib/apt/lists/*

# Install Node.js backend production dependencies
COPY backend/package*.json ./backend/
RUN npm --prefix backend ci --omit=dev

# Install Python ML dependencies into an isolated venv
COPY backend/ai/ml-service/requirements.txt ./backend/ai/ml-service/
RUN python3 -m venv /opt/venv \
  && /opt/venv/bin/pip install --no-cache-dir --upgrade pip \
  && /opt/venv/bin/pip install --no-cache-dir -r backend/ai/ml-service/requirements.txt

# Copy backend source and built frontend assets
COPY backend/ ./backend/
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

# Ensure startup script uses LF line endings and is executable
COPY start.sh ./start.sh
RUN sed -i 's/\r$//' /app/start.sh && chmod +x /app/start.sh

ENV NODE_ENV=production
ENV PORT=10000
ENV ML_SERVICE_URL=http://127.0.0.1:8000/analyze

EXPOSE 10000
CMD ["/app/start.sh"]
