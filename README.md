# CivicFix

A full-stack civic issue reporting and tracking platform (potholes, broken street lights, garbage, etc.) with AI-based image validation.

---

## Prerequisites

Run all three services in separate terminals from the project root (`CivicFix2/`).

---

## Environment Setup

Copy the example environment file before running locally:

**Windows (PowerShell):**
```powershell
Copy-Item backend\.env.example backend\.env
```

**macOS / Linux:**
```bash
cp backend/.env.example backend/.env
```

Update `backend/.env` with your MongoDB connection string:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/civicfix?retryWrites=true&w=majority
PORT=5000
ML_SERVICE_URL=http://localhost:8000/analyze
```

---

## Local Development (Quick Start)

Run the three services in separate terminals from the project root (`CivicFix2/`).

### 1. Backend — Node.js API (Port `5000`)

```bash
cd backend
npm install
npm start
```
- **Server:** `http://localhost:5000`
- **Configuration:** `backend/.env` (`MONGODB_URI` and `PORT=5000`)

### 2. Python ML Service — FastAPI + OpenCV (Port `8000`)

**Terminal 2 — First-Time Setup:**

**#Windows:** 
```
cd backend/ai/ml-service
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --port 8000
```

**macOS / Linux:**
```bash
cd backend/ai/ml-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

**#Windows Command Prompt:**
```
cd backend\ai\ml-service
venv\Scripts\activate.bat 
uvicorn main:app --port 8000
```

### 3. Frontend — React + Vite (Port `5173`)

```bash
cd frontend
npm install
npm run dev
```

### Service Overview

| Service | Technology | Port | URL |
| :--- | :--- | :--- | :--- |
| **Backend** | Node.js + Express 5 + MongoDB | `5000` | `http://localhost:5000/api` |
| **ML Service** | Python + FastAPI + OpenCV | `8000` | `http://localhost:8000` |
| **Frontend** | React + Vite | `5173` | `http://localhost:5173` |

**Recommended startup order:** Backend → ML Service → Frontend.

### Unified Single-Server Mode (Local Production Preview)

To build the React app and serve both the frontend and `/api/*` from the single Express server:
```bash
npm run build
npm start
```
Then open `http://localhost:5000`. (Start the Python ML service on port `8000` if you want live AI image screening; otherwise uploads fall back to `MANUAL_REVIEW`.)

---

## Deploying as a Single Application on Render

CivicFix is configured to deploy as **one single Web Service** on **Render** using [`render.yaml`](render.yaml), [`Dockerfile`](Dockerfile), and [`start.sh`](start.sh). The container builds the React frontend, starts the FastAPI + OpenCV ML service internally on port `8000`, and serves both the UI and `/api/*` through Express on Render's `$PORT`.

### Steps to Deploy on Render
1. Push this repository to GitHub.
2. In **MongoDB Atlas** → **Network Access**, allow connections from Render (`0.0.0.0/0` or your Render outbound IPs).
3. In the **Render Dashboard**, click **New +** → **Blueprint** (or **Web Service**), connect your GitHub repo, and Render will detect `render.yaml`.
4. Set the required environment variable when prompted:
   - `MONGODB_URI`: your MongoDB Atlas connection string
5. Deploy — Render will build the Docker image and run the health check at `/api/health`.

---

## Authentication

### Admin Login Credentials
- **Email**: `admin@civicfix.com`
- **Password**: `admin123`

### Regular User Login
- Regular users can login with any email address (no password required)
- Example: `user@example.com` (leave password empty)

> **Note**: Admin routes are protected. Only users with the `admin` role can access `/admin/*` routes.

---

## Architecture

```text
Browser
   |
   +--> /api/*  --> Node.js Express Server (backend/server.js)
   |                    |--> MongoDB Atlas (issues collection)
   |                    +--> Python FastAPI + OpenCV (ML_SERVICE_URL / :8000/analyze)
   |
   +--> /*      --> Built React SPA (frontend/dist/index.html)
```

In development, Vite (`frontend/vite.config.js`) proxies `/api/*` to `http://localhost:5000`. In production, Express serves both `/api/*` and the built `frontend/dist` static bundle from the same origin.

---

## Project Structure

```text
CivicFix2/
├── .dockerignore
├── .gitignore
├── Dockerfile                   # Multi-stage unified container (Frontend + Node API + Python ML)
├── package.json                 # Root build & start scripts
├── render.yaml                  # Render Blueprint for single-service deployment
├── start.sh                     # Container entrypoint (starts uvicorn + node server.js)
├── README.md
├── frontend/
│   ├── vite.config.js           # Proxies /api to http://localhost:5000 in dev
│   └── src/
│       ├── app/                 # App-level layout
│       ├── components/          # UI, auth, admin, issue, and map components
│       ├── context/             # React contexts (AuthContext)
│       ├── domain/              # Domain models and utilities
│       ├── pages/               # Public & admin pages
│       └── services/            # API client (calls /api/*)
└── backend/
    ├── .env.example             # Environment variable template
    ├── package.json
    ├── server.js                # Express server (/api/* + static frontend serving)
    └── ai/
        ├── imageValidator.js    # Node -> Python ML bridge
        └── ml-service/          # Python FastAPI + OpenCV microservice
            ├── ai_detector.py
            ├── content_validator.py
            ├── main.py
            └── requirements.txt
```

---

## Features

### User Features
- **Report Issue**: Photo upload + preview, description, urgency, category, location (text + "use current location")
- **Issues List**: Card-based list with search + filters (urgency/status/category) with grid/list views
- **Map Explorer**: Split-view map showing all issues with color-coded markers
- **Profile**: "My complaints" with status tracking

### Admin Features (Protected)
- **Dashboard**: Overview with stats, charts, high-urgency reports table, and report volume over time
- **Issue Management**: Table view to manage all issues and update status/urgency
- **Kanban Board**: Task management board with columns (To Do, In Progress, Verification, Resolved)
- **Department Links**: Municipal routing directory, target SLAs, and active complaint load by department
- **Settings**: Admin triage defaults and workspace configuration

---

## Routes

### Public Routes
- `/` — Homepage
- `/login` — Login page
- `/report` — Report Issue form
- `/issues` — Browse issues (grid/list view)
- `/map` — Map explorer (split-view with sidebar)
- `/profile` — User profile / my complaints

### Admin Routes (Protected)
- `/admin` — Admin dashboard
- `/admin/issues` — Admin issue management
- `/admin/kanban` — Kanban task board
- `/admin/departments` — Department links
- `/admin/settings` — Settings

### API Endpoints
- `GET /api/health` — Health check
- `GET /api/issues` — List/filter issues (`q`, `urgency`, `status`, `category`, `reporterId`)
- `GET /api/issues/:id` — Get single issue by Mongo `_id` or custom `id`
- `POST /api/issues` — Create issue (validates photo via ML service, falls back to `MANUAL_REVIEW` if unavailable)
- `PATCH /api/issues/:id` — Update issue status/urgency
- `DELETE /api/issues/:id` — Delete issue
- `GET /api/admin/stats` — Aggregated issue statistics

---

## Technologies Used

- **Frontend**: React 19, React Router DOM, Leaflet, Recharts, Lucide React, Vite
- **Backend**: Node.js, Express 5, Mongoose, MongoDB Atlas, Axios, Form-Data, dotenv
- **ML Service**: Python, FastAPI, Uvicorn, OpenCV (headless), NumPy, python-multipart

---

## Common Errors & Fixes

- **Cannot find module `'axios'` / `'dotenv'`**
  Run `npm install` inside `backend/`.
- **Import `"cv2"` could not be resolved**
  Activate the virtual environment (`backend\ai\ml-service\venv\Scripts\activate`), run `pip install -r requirements.txt`, and select the `venv` Python interpreter in your IDE.
- **PowerShell blocks `npm` or `venv\Scripts\activate` (`AuthorizationManager check failed` / script execution policy)**
  Use `npm.cmd start` or `.\venv\Scripts\uvicorn.exe main:app --port 8000`, switch to Command Prompt (`cmd`), or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` in PowerShell.
