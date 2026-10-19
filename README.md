# MediGuide

MediGuide is an India-focused educational healthcare assistance platform. Its planned workflows connect healthcare discovery, doctor appointments, medicine information, prescription text extraction, and an AI assistant.

> **Educational demo only.** MediGuide is not a clinical system and must not be used for diagnosis, treatment, or prescribing. Use synthetic data only. Doctor listings and availability are not verified unless a trusted source is explicitly integrated. In an emergency, contact local emergency services in India (112).

## Stack

- **Frontend:** React 19, Vite, React Router, Tailwind CSS
- **Backend:** Node.js, Express 5, Mongoose
- **Database:** MongoDB
- **AI:** Groq Chat Completions API (server-side only)
- **Document processing:** `pdf-parse` for the bundled medical reference PDF

## Repository layout

- `client/` — React application
- `server/` — Express API, Mongoose models, chatbot service, and medical reference PDF
- `.env.example` — local environment-variable template; contains no secrets

## Prerequisites

- Node.js **22.3 or newer** is recommended for the current `pdf-parse` dependency.
- npm
- MongoDB local instance or a MongoDB Atlas connection string
- A Groq API key to use the chatbot; an optional Google Places API key for hospital listings/photos
- Internet access for best-effort OpenStreetMap hospital discovery. Public map-data services can be rate-limited or unavailable; photo coverage depends on what contributors have tagged.

## Local development

1. Copy `.env.example` to `.env` in the repository root.
2. Set `MONGODB_URI`, `GROQ_API` (optional for chat), `JWT_SECRET` (a unique random secret of at least 32 characters), and `CLIENT_ORIGIN` in `.env`. To use Google-backed hospital listings and photos, enable Places API (New), configure billing, restrict an API key in Google Cloud, then set `GOOGLE_PLACES_API_KEY` in the root `.env`. The key is used only by the backend. Without it, MediGuide uses OpenStreetMap via Nominatim/Overpass and Wikipedia/Wikimedia Commons image matches. Public services may be rate-limited and coverage may be incomplete. Never commit `.env` or secrets.
3. Install and start the backend in one terminal:

   ```bash
   cd server
   npm ci
   npm run dev
   ```

4. Install and start the frontend in another terminal:

   ```bash
   cd client
   npm ci
   npm run dev
   ```

5. Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

The Vite development server proxies `/api` requests to `http://localhost:5000`. The API health endpoints are `/health` and `/api/health`.

## API routes

- `GET /health` and `GET /api/health` — service/database status
- `POST /api/auth/register` — create a patient account and sign in
- `POST /api/auth/login` — sign in with email and password
- `GET /api/auth/me` — return the current authenticated user
- `PATCH /api/auth/profile` — update basic account/contact details
- `POST /api/auth/logout` — clear the session cookie
- `GET /api/appointments` — list the signed-in user's appointments
- `POST /api/appointments` — create an appointment for the signed-in user
- `PATCH /api/appointments/:id/cancel` — cancel an appointment owned by the signed-in user
- `GET /api/hospitals/search?city=Hyderabad` — Google Places search when configured; otherwise OpenStreetMap search
- `GET /api/hospitals/photo?name=...` — backend proxy for Google Places photos when configured
- `POST /api/chat` — general health-information chat

Authentication uses a signed, HTTP-only cookie; passwords are hashed with bcrypt. Registration creates patient accounts only, and sign-in/registration endpoints are rate-limited. Workspace routes and appointment API endpoints require authentication; appointment reads and cancellations are scoped to the signed-in user. The profile stores only basic account/contact details, not medical records. The appointment UI still uses local demo data and must be connected to the API in a later phase. Do not use real patient information.

## Development roadmap

Follow the project plan in phases:

1. Stabilize repository, local setup, database connection, and existing APIs.
2. Complete authentication integration: protected routes, logout UI, and authenticated persistent profiles.
3. Add an India-focused hospital/doctor directory with source-attributed demo data and filters.
4. Connect appointment booking and scheduling to MongoDB, with ownership checks and double-booking protection.
5. Research an appropriately licensed medicine data source and build medicine search/details.
6. Add validated prescription upload and OCR/text extraction with user confirmation.
7. Connect prescription extraction to medicine lookup and the chatbot.
8. Test the complete end-to-end workflow.

Do not claim nationwide provider coverage or real-time medicine availability without a source that supports those claims. Do not let the AI independently diagnose or prescribe.

## Security notes

- Keep `.env` out of version control.
- Never put database credentials or AI API keys in frontend code.
- Use synthetic data only.
- Keep authentication and server-side ownership checks enabled for patient-specific endpoints.
- Validate and size-limit uploads before processing.
- Attribute data sources and respect their licenses and terms.
