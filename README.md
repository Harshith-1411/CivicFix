# CivicFix

A full-stack civic issue reporting and tracking platform (potholes, broken street lights, garbage, etc.) with AI-based image validation, Cloudinary media storage, interactive maps, and role-based access control.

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

Update `backend/.env`:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/civicfix?retryWrites=true&w=majority
PORT=5000
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
ML_SERVICE_URL=http://localhost:8000/analyze
AUTH_SECRET=change-this-to-a-long-random-secret
```

> **Note:** You only need **`CLOUDINARY_URL`** — you do **not** need separate `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, or `CLOUDINARY_API_SECRET` variables.

---

## Local Development (Quick Start)

Run the three services in separate terminals from the project root (`CivicFix/`).

### 1. Backend — Node.js API (Port `5000`)

```powershell
cd backend
npm install
npm start
```
*(If PowerShell blocks `npm`, use `npm.cmd start`.)*

### 2. Python ML Service — FastAPI + OpenCV (Port `8000`)

**Windows (PowerShell):**
```powershell
cd backend/ai/ml-service
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

If you don't have a working `venv` yet (or after moving the folder):
```powershell
cd backend/ai/ml-service
Remove-Item -Recurse -Force venv   # only if an old broken venv exists
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**macOS / Linux:**
```bash
cd backend/ai/ml-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3 -m uvicorn main:app --host 127.0.0.1 --port 8000
```

> **Graceful fallback:** Even if the ML service is stopped or unavailable, users can still submit complaints — uploads automatically fall back to `MANUAL_REVIEW`.

### 3. Frontend — React + Vite (Port `5173`)

```powershell
cd frontend
npm install
npm run dev
```
*(If PowerShell blocks `npm`, use `npm.cmd run dev`.)*

### Service Overview

| Service | Technology | Port | URL |
| :--- | :--- | :--- | :--- |
| **Backend** | Node.js + Express 5 + MongoDB + Cloudinary | `5000` | `http://localhost:5000/api` |
| **ML Service** | Python + FastAPI + OpenCV | `8000` | `http://localhost:8000` |
| **Frontend** | React 19 + Vite | `5173` | `http://localhost:5173` |

### Unified Single-Server Mode (Local Production Preview)

```powershell
npm run build
npm start
```
Then open `http://localhost:5000`.

---

## Deploying as a Single Application on Render

CivicFix deploys as **one unified Web Service** on **Render** using [`render.yaml`](render.yaml), [`Dockerfile`](Dockerfile), and [`start.sh`](start.sh). The container builds the React frontend, runs the FastAPI + OpenCV ML service internally on `127.0.0.1:8000`, and serves both the UI and `/api/*` via Express on Render's `$PORT`.

### Steps to Deploy on Render
1. Push this repository to GitHub.
2. In **MongoDB Atlas** → **Network Access**, allow connections from Render (`0.0.0.0/0` or your Render outbound IPs).
3. In the **Render Dashboard**, click **New +** → **Blueprint** (or **Web Service**) and connect your GitHub repo.
4. Set the environment variables in Render:
   - `MONGODB_URI` *(required)*: your MongoDB Atlas connection string
   - `CLOUDINARY_URL` *(required)*: your Cloudinary connection string
   - `AUTH_SECRET` *(recommended)*: a long random string used to sign login tokens
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` *(optional)*: overrides the default seeded admin account
5. Deploy — Render builds the Docker image and runs the health check at `/api/health` (which also warms up the internal ML service).

> **Note on Render Free Tier:** After 15 minutes of inactivity, the container sleeps and takes ~30–60s to wake on the first visit. The frontend pings `/api/health` as soon as the site opens so the container and ML service wake up immediately instead of waiting until a user submits a complaint.

---

## Authentication & Permissions

- **Sliding Log In / Create Account page** (`/login` and `/signup`) backed by MongoDB with salted `scrypt` password hashing and HMAC-signed session tokens (stored in `localStorage`).
- **Only logged-in users** can submit complaints.
- **Users** can view, edit (photos, description, category, urgency, coordinates), and delete **only their own** complaints. They cannot change complaint status.
- **Admins** can access `/admin/*`, edit any complaint (including status), and delete any complaint.
- **Default seeded admin** (override via `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars):
  - Email: `admin@civicfix.com`
  - Password: `admin123` *(change in production via `ADMIN_PASSWORD`!)*

---

## Media Storage & Image Validation

- **Cloudinary** stores all uploaded complaint photos (no base64 blobs in MongoDB) under meaningful IDs:
  `civicfix/issues/<category>-<YYYY-MM-DD>-<issue-id>[-index]`
- **Multiple photos**: users can upload up to **6 photos** per complaint (at least **1 photo is required**).
- **Client-side compression**: large photos are automatically resized/compressed (`max 1280px`, JPEG `0.8`) before upload.
- **ML memory optimization**: images are downscaled to `512px` before OpenCV/FFT checks to stay well inside Render's 512 MB free-tier container limit.
- **Cleanup on edit/delete**: removing a photo or deleting a complaint removes the corresponding asset(s) from Cloudinary.

---

## Architecture

```text
Browser
   |
   +--> /api/*  --> Node.js Express Server (backend/server.js)
   |                    |--> MongoDB Atlas (users & issues collections)
   |                    |--> Cloudinary API (image storage)
   |                    +--> Python FastAPI + OpenCV (ML_SERVICE_URL / :8000/analyze)
   |
   +--> /*      --> Built React SPA (frontend/dist/index.html)
```

---

## Project Structure

```text
CivicFix/
├── .dockerignore
├── .gitignore
├── Dockerfile                   # Multi-stage unified container (Frontend + Node API + Python ML)
├── package.json                 # Root build & start scripts
├── render.yaml                  # Render Blueprint for single-service deployment
├── start.sh                     # Container entrypoint (starts uvicorn + node server.js)
├── README.md
├── frontend/
│   ├── index.html
│   ├── vite.config.js           # Proxies /api to http://localhost:5000 in dev
│   └── src/
│       ├── app/                 # App-level layout
│       ├── assets/              # Bundled local logo (civicfix-logo.jpg)
│       ├── components/          # UI (incl. ImageLightbox), auth, admin, issue, and map components
│       ├── context/             # React contexts (AuthContext)
│       ├── domain/              # Domain models & case-insensitive helpers
│       ├── pages/               # Public & admin pages
│       └── services/            # API client (calls /api/*)
└── backend/
    ├── .env.example             # Environment variable template
    ├── package.json
    ├── server.js                # Express server (auth, issues, Cloudinary, stats, static SPA)
    ├── services/
    │   └── cloudinary.js        # Zero-dependency Cloudinary signed upload/destroy helper
    ├── scripts/
    │   └── migrateImagesToCloudinary.js  # One-time migration for legacy base64 photos
    └── ai/
        ├── imageValidator.js    # Node -> Python ML bridge + warm-up ping
        └── ml-service/          # Python FastAPI + OpenCV microservice
            ├── ai_detector.py
            ├── content_validator.py
            ├── main.py
            └── requirements.txt
```

---

## Routes

### Public & Authenticated User Routes
- `/` — Homepage (hero, live stats, categories, how it works, features, CTA)
- `/login` & `/signup` — Sliding Log In / Create Account page
- `/issues` — Track Issues (Grid, List, and Map views + flexible case-insensitive filters)
- `/map` — Map Explorer (split-view map with zoomable multi-photo previews)
- `/report` — Report Issue form *(login required, 1–6 photos required, valid GPS coordinates required)*
- `/profile` — User Profile / My Complaints *(login required, edit details/photos & delete own complaints)*

### Admin Routes (Admin Role Required)
- `/admin` — Admin dashboard overview & charts
- `/admin/issues` — Issue management table (status/urgency editing, zoomable photos, delete)
- `/admin/kanban` — Kanban task board
- `/admin/departments` — Department links
- `/admin/settings` — Settings

### API Endpoints
- `GET /api/health` — Health check (also warms up the ML service)
- `GET /api/stats` — Public aggregate issue counts
- `POST /api/auth/register` — Create a new user account
- `POST /api/auth/login` — Authenticate user / admin and return session token
- `GET /api/auth/me` — Get current authenticated user
- `GET /api/issues` — List/filter issues (case-insensitive & separator-tolerant `q`, `urgency`, `status`, `category`)
- `GET /api/issues/mine` — Current logged-in user's complaints *(auth required)*
- `GET /api/issues/:id` — Get single issue by Mongo `_id` or custom `id`
- `POST /api/issues` — Create issue with 1–6 photos & valid GPS coordinates *(auth required)*
- `PATCH /api/issues/:id` — Edit complaint & photos *(owner or admin; status is admin-only)*
- `DELETE /api/issues/:id` — Delete complaint & Cloudinary images *(owner or admin)*
- `GET /api/admin/stats` — Detailed admin statistics *(admin required)*

---

## Common Errors & Fixes

- **`Fatal error in launcher: Unable to create process using '...Downloads\CivicFix2\...'`**
  Your `venv\Scripts\uvicorn.exe` has an old folder path hardcoded after moving/renaming the project. Run `.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000` instead, or delete `venv` and recreate it with `python -m venv venv`.
- **`ML validation unavailable, falling back to MANUAL_REVIEW: ECONNREFUSED ::1:8000`**
  Normal if running locally without starting the Python ML service. Complaints still submit and are marked `MANUAL_REVIEW`. Start the ML service in a second terminal to enable live validation.
- **PowerShell blocks `npm` or `venv\Scripts\activate`**
  Use `npm.cmd`, `.\venv\Scripts\python.exe -m uvicorn ...`, or switch to Command Prompt (`cmd`).
