# CampusConnect AI — Smart Campus Lost & Found Portal

CampusConnect AI is a full-stack Smart Campus Lost & Found platform built with React, Node.js, Express, MongoDB Atlas, Cloudinary, Nomic Embed Text (via Ollama Cloud), and CLIP (via ONNX Runtime / hosted inference).

---

## Key Features

### Student / User Portal
- **Authentication & Security**: Registration, login, logout, HttpOnly JWT cookies + double-submit CSRF protection, password hashing (`bcryptjs`), and role-based route guards.
- **Report Lost & Found Items**: Validated forms with item name, category, description, campus location, date, approximate time, and optional image upload to Cloudinary.
- **Browse & Search**: Backend-powered search (`itemName`, `description`, `location`), filters (type, category, location, status, date), sorting, and pagination.
- **Item Details & Community**: Full item view with privacy protection (reporter email/student ID hidden from non-owners), `@mention` comments with autocomplete, and inappropriate content reporting.
- **Ownership Claims**: Submit claims with explanation, private identifying details, and up to 3 proof images; track status (`Pending`, `Under Review`, `More Info Requested`, `Approved`, `Rejected`, `Completed`) and pickup verification codes.
- **Notifications & Profile**: Real-time alerts for AI matches, comments, `@mentions`, claim updates, and report status changes; profile editing, academic info, password change, and Cloudinary avatar upload.

### AI Matching Engine (Node.js)
- **Text Matching**: `nomic-ai/nomic-embed-text-v1.5` running directly in Node.js via `@huggingface/transformers` (`embeddingService.js`) with CPU ONNX inference, `search_document:` / `search_query:` prefixes, batching, stored embedding reuse, versioned migration (`nomic-embed-text-v1.5-transformers-v1`), TTL caching, retries, and cosine similarity. No Ollama or external paid AI API required.
- **Image & Cross-Modal Matching**: CLIP (`clipService.js`) using `@huggingface/transformers` ONNX Runtime (`Xenova/clip-vit-base-patch32`) for image-to-image and image-to-text similarity.
- **Configurable Scoring**: `matchingConfig.js` & `scoringService.js` enforce 50% location priority, 50% date/time priority, 80% semantic description threshold, 90% / 40% / 30% ranking rules, missing-image skip logic (never treated as mismatch), and category contradiction penalties (e.g., wallet vs book).
- **Resilience**: Provider outages mark `aiProcessingStatus: 'Failed'` without crashing Express or inventing fake scores.

### Admin Console
- **Admin Dashboard**: Live MongoDB KPIs (Total Users, Total Reports, Lost, Found, Active, Pending Claims, Possible Matches, Recovered Items), 4 Recharts visualizations (Lost vs Found, Monthly Recovery Trend, Category Distribution, Recovery Statistics), and Recent Platform Activity.
- **Manage Users**: Search, department/role/status filters, pagination, inspect user, suspend, deactivate, reactivate, and promote/demote roles with ActivityLog auditing.
- **Manage Reports**: Search, multi-field filters, status updates, close reports, and remove inappropriate reports.
- **AI Match Management**: Inspect lost & found pairs with both photos, description similarity, CLIP image similarity, location/date-time compatibility, and AI status; run AI scans; mark Relevant, Irrelevant, or Dismiss (AI never confirms ownership).
- **Claim Verification & Handover**: Inspect claimant identity & proof photos, request more info, approve for pickup, reject, add admin notes, and confirm physical handover (only verified handovers mark a report `Recovered`).
- **Moderation & Activity Logs**: Review flagged comments and flagged reports, filter audit logs by category and severity, and export CSV.

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React, Recharts, React Hook Form
- **Backend**: Node.js, Express.js, Mongoose (MongoDB Atlas), Helmet, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, Multer, Cloudinary
- **AI**: `@huggingface/transformers` (Node.js ONNX Runtime — `nomic-ai/nomic-embed-text-v1.5` & `Xenova/clip-vit-base-patch32`)

---

## Project Structure

```text
CampusConnect/
├── backend/
│   ├── config/          # db.js, cloudinary.js, matchingConfig.js
│   ├── controllers/     # auth, user, report, claim, comment, notification, admin
│   ├── middleware/      # authMiddleware, csrfMiddleware, uploadMiddleware, rateLimitMiddleware, errorMiddleware
│   ├── models/          # User, Report, Match, Claim, Comment, Notification, ActivityLog
│   ├── routes/          # Express route modules
│   ├── services/        # embeddingService, clipService, scoringService, matchingService, cloudinaryService, ...
│   ├── tests/           # Node test runner integration & AI tests
│   ├── utils/           # cookies, jwt, validators, apiError, seedAdmin.js
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── assets/      # BrandLogo & SVG helpers
│   │   ├── components/  # Reusable UI components
│   │   ├── context/     # AuthContext, AppDataContext, ToastContext
│   │   ├── hooks/       # useAuth, useAppData, useToast, useDebounce
│   │   ├── pages/       # User pages + admin/ pages
│   │   ├── routes/      # AppRoutes.jsx
│   │   ├── services/    # api.js, campusService.js, mappers.js, seedData.js
│   │   └── utils/       # constants.js, formatters.js
│   ├── .env.example
│   └── vercel.json
├── render.yaml
└── README.md
```

---

## Installation & Local Setup

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```
Fill in `backend/.env` with your MongoDB Atlas URI, strong `JWT_SECRET`, Cloudinary credentials, and Ollama Cloud / CLIP settings.

Create an initial admin user (public `/api/auth/register` always assigns `role: 'user'`):
```bash
ADMIN_EMAIL=admin@yourcampus.edu ADMIN_PASSWORD=StrongPassword123! node utils/seedAdmin.js
```

Start the backend:
```bash
npm run dev
```
The API runs at `http://localhost:5000` (`GET /api/health`).

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
```
Ensure `frontend/.env` has:
```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_USE_MOCK_DATA=false
```

Start the frontend:
```bash
npm run dev
```
Open `http://localhost:5173`.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description |
| --- | --- |
| `PORT` | Express port (default `5000`) |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret key for signing JWTs |
| `JWT_EXPIRES_IN` | Token expiration (default `7d`) |
| `CLIENT_URL` | Allowed CORS origin(s), e.g. `http://localhost:5173` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `TEXT_EMBEDDING_PROVIDER` | Text embedding provider (`transformers`) |
| `TEXT_EMBEDDING_MODEL` | Transformers.js text model (`nomic-ai/nomic-embed-text-v1.5`) |
| `TEXT_EMBEDDING_DEVICE` | Inference device (`cpu`) |
| `TEXT_EMBEDDING_BATCH_SIZE` | Batch size for embedding generation (default `10`) |
| `TEXT_EMBEDDING_TIMEOUT_MS` | Embedding initialization/inference timeout in ms (default `60000`) |
| `CLIP_PROVIDER` | `transformers` (local ONNX) or `huggingface` / `custom` |
| `CLIP_MODEL` | CLIP ONNX model (`Xenova/clip-vit-base-patch32`) |
| `CLIP_TIMEOUT_MS` | CLIP request timeout in ms (default `20000`) |

### Frontend (`frontend/.env`)
| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Backend API base URL (`http://localhost:5000/api`) |
| `VITE_USE_MOCK_DATA` | Set to `false` to use the Express + MongoDB backend |

---

## API Endpoints

- **Auth**: `GET /api/auth/csrf-token`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Users**: `GET /api/users/dashboard`, `GET /api/users/mention-suggestions`, `GET /api/users/profile`, `PUT /api/users/profile`, `PUT /api/users/change-password`
- **Reports**: `POST /api/reports/lost`, `POST /api/reports/found`, `GET /api/reports`, `GET /api/reports/my-reports`, `GET /api/reports/:id`, `PUT /api/reports/:id`, `DELETE /api/reports/:id`, `POST /api/reports/:id/flag`
- **Claims**: `POST /api/claims`, `GET /api/claims/my-claims`, `GET /api/claims/:id`, `PUT /api/claims/:id/review` (Admin)
- **Comments**: `POST /api/comments`, `GET /api/comments/:reportId`, `DELETE /api/comments/:id`, `POST /api/comments/:id/report`, `PUT /api/comments/:id/moderate` (Admin)
- **Notifications**: `GET /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all`
- **Admin**: `GET /api/admin/dashboard`, `GET /api/admin/users`, `PUT /api/admin/users/:id`, `GET /api/admin/reports`, `GET /api/admin/matches`, `POST /api/admin/matches/scan`, `PUT /api/admin/matches/:id`, `GET /api/admin/ai-health`, `GET /api/admin/claims`, `GET /api/admin/comments`, `GET /api/admin/logs`

---

## Testing

Run backend integration and AI matching tests:
```bash
cd backend
npm test
```

Build the frontend for production:
```bash
cd frontend
npm run build
```

---

## Deployment

### Backend (Render)
1. Push the repository to GitHub.
2. Create a new **Web Service** on Render (or use `render.yaml` Blueprint) with Root Directory `backend`, Build Command `npm install`, Start Command `npm start`, and Health Check Path `/api/health`.
3. Add all environment variables from `backend/.env.example` in the Render dashboard, setting `CLIENT_URL` to your deployed Vercel URL.
4. Run `node utils/seedAdmin.js` once via Render Shell (using `ADMIN_EMAIL` and `ADMIN_PASSWORD`) to create the initial administrator account.

### Frontend (Vercel)
1. Import the repository on Vercel with Root Directory `frontend` and Framework Preset `Vite`.
2. `frontend/vercel.json` handles SPA routing rewrites and security headers.
3. Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api` and `VITE_USE_MOCK_DATA=false` in Vercel Environment Variables.
4. Note: When frontend and backend are on different domains in production, configure `sameSite: 'none'` and `secure: true` on cookies if cross-site cookie auth is used, or proxy `/api/*` through Vercel rewrites so cookies remain same-origin.
