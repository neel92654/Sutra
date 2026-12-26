# Sutra — Unified Financial Intelligence Platform

AI-powered Unified Financial Intelligence Platform for Indian banks and financial institutions, configured with fictional **Gujarat Regional Operations** demonstration data.

## Overview

Sutra sits as an intelligent read-only layer over distributed institutional systems (`Core Banking`, `LMS`, `CRM`, `MIS`). Employees ask questions in plain language, inspect traceable records, compare conflicting snapshots side by side, and review discrepancies without writing SQL or switching between tools.

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Python 3.11+, FastAPI, SQLAlchemy 2.0, PostgreSQL (with SQLite local fallback)
- **AI Layer:** Groq API (`GROQ_API_KEY` backend-only, configurable `GROQ_MODEL`) for structured query plans & grounded explanations, with deterministic fallback
- **Brand & Accessibility:** Woven Ribbon vector SVG logo (`public/brand/`), WCAG 2.2 AA Navy (`#123B52`) + Teal (`#0F5B66`) + Blue (`#174A7E`) palette, Inter + Noto Sans Gujarati/Devanagari

## Repository Structure

```text
Sutra/
├── src/                  # React/TypeScript frontend screens, components, lib, demo data
├── public/
│   ├── favicon.svg       # Browser favicon
│   └── brand/            # Editable SVG logo kit + brand-sheet.html
├── backend/
│   ├── app/              # FastAPI routes, ORM models, adapters, Groq, query & comparison engines
│   ├── scripts/seed.py   # Idempotent Gujarat demo data seeder
│   ├── tests/            # Automated pytest verification suite
│   ├── requirements.txt  # Python dependencies
│   └── .env.example      # Backend environment placeholder file
├── render.yaml           # Render Blueprint (Static Site + FastAPI + PostgreSQL)
├── .env.example          # Frontend environment placeholder file
├── .gitignore            # Excludes .env, *.db, node_modules, .venv, dist, caches
└── package.json          # Frontend manifest (with package-lock.json)
```

## Local Development

### Frontend

```bash
npm ci
npm run dev
```

Open `http://localhost:5173/`. Brand sheet: `http://localhost:5173/brand/brand-sheet.html`.

Production build:

```bash
npm run build
```

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python scripts/seed.py
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`.

### Tests

```bash
cd backend
.venv/bin/pytest -v
```

## Deploy on Render (Blueprint)

1. Push this repository to a **private** GitHub repository named `Sutra`.
2. Open [Render](https://dashboard.render.com/) and connect your GitHub account.
3. Click **New → Blueprint**, select the `Sutra` repository, and choose `render.yaml`.
4. Review the 3 resources (`sutra-db` PostgreSQL, `sutra-api` Python Web Service, `sutra-app` Static Site — `sutra-db` and `sutra-api` co-located in **Singapore**).
5. Fill in the manual `sync: false` environment variables:
   - On **`sutra-api`**:
     - `GROQ_API_KEY`: Your key from https://console.groq.com/keys
     - `ALLOWED_ORIGINS`: The public URL of `sutra-app` (e.g. `https://sutra-app.onrender.com`; during a transition from an older URL, include both comma-separated until the old site is retired)
   - On **`sutra-app`**:
     - `VITE_API_BASE_URL`: The public URL of `sutra-api` (e.g. `https://sutra-api.onrender.com`)
   - (`DATABASE_URL` is automatically linked from `sutra-db`.)
6. Confirm plans/pricing and deploy.
7. Verify `https://<sutra-api-url>/api/health` returns `{"status": "ok", ...}` and open the frontend URL.

## Environment Variables Reference

| Service | Variable | Secret? | Purpose |
| --- | --- | --- | --- |
| `sutra-api` | `DATABASE_URL` | Yes | PostgreSQL connection string (auto-linked by `render.yaml`) |
| `sutra-api` | `GROQ_API_KEY` | Yes | Backend-only Groq API key |
| `sutra-api` | `GROQ_MODEL` | No | Configurable Groq model (default `llama-3.3-70b-versatile`) |
| `sutra-api` | `ALLOWED_ORIGINS` | No | Comma-separated allowed frontend origin(s) for CORS |
| `sutra-api` | `ENVIRONMENT` | No | `development` or `production` |
| `sutra-app` | `VITE_API_BASE_URL` | No (public) | Public URL of `sutra-api` |

## Security & Limitations

- All banking data in this prototype is **fictional demonstration data** (`Gujarat Regional Operations`: Ahmedabad Main, Vadodara Central, Surat Commercial, Rajkot City, Gandhinagar, Anand, Bhavnagar).
- Never commit `.env`, `*.db`, API keys, or customer information.
- Frontend currently operates against its local typed demo dataset until switched to fetch `VITE_API_BASE_URL`.
- No live banking systems or authentication tokens are wired in this prototype.
