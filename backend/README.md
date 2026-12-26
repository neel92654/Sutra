# Sutra Backend — FastAPI, PostgreSQL & Groq AI Service

Modular backend for **Sutra — Unified Financial Intelligence Platform** (`Gujarat Regional Operations`, fictional demonstration data).

## Architecture Separation

| Component | Responsibility |
| --- | --- |
| **Groq API (`GroqAIService`)** | Understands plain-language questions into validated JSON query plans & generates grounded explanations |
| **PostgreSQL + SQLAlchemy ORM** | Stores relational demo banking data, snapshots, discrepancies, conversations, and audit logs |
| **Deterministic Query Engine** | Allowlisted ORM filtering, Decimal financial calculations, date checks (never executes LLM SQL) |
| **Comparison Engine** | Record-level matching (`MIS vs LMS`, `CBS vs MIS`) identifying missing, value, and status mismatches |
| **Data Source Adapters** | `DemoCBSAdapter`, `DemoLMSAdapter`, `DemoCRMAdapter`, `DemoMISAdapter` + semantic field mapping |

## Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `.env` with your PostgreSQL URL and Groq API key (never commit `.env` or expose `GROQ_API_KEY` to the frontend):

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/sutra_demo
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile
```

## Seed Data (Idempotent)

```bash
python scripts/seed.py
```

Seeds 7 Gujarat demo branches (`Ahmedabad Main`, `Vadodara Central`, `Surat Commercial`, `Rajkot City`, `Gandhinagar`, `Anand`, `Bhavnagar`), 60 customers, 60 CBS accounts, 30 sample transactions, 60 LMS loan applications, an independent `06:00 AM IST` MIS snapshot with intentional discrepancies (`LN-2026-132`, `LN-2026-134`, `LN-2026-105`, `LN-2026-198`), semantic field mappings, and role-based demo users.

## Run API Server

```bash
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs: `http://localhost:8000/docs`

## Run Tests

```bash
pytest -v
```
