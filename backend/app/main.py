from collections import defaultdict
import time

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router
from app.core.config import settings
from app.database.session import Base, SessionLocal, engine
from app.services.comparisons.engine import run_comparison
from scripts.seed import seed_database


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Backend API for Sutra — Unified Financial Intelligence Platform "
        "(Gujarat Regional Operations, fictional demonstration data). "
        "Groq API handles natural-language query understanding and grounded explanations; "
        "all database retrieval, financial calculations, and comparisons are deterministic."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lightweight per-IP rate limiting middleware
_rate_buckets: dict[str, list[float]] = defaultdict(list)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    if request.url.path.startswith("/api/"):
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        window_start = now - 60.0
        bucket = [t for t in _rate_buckets[client_ip] if t >= window_start]
        if len(bucket) >= settings.rate_limit_per_minute:
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded. Please retry in a minute."},
            )
        bucket.append(now)
        _rate_buckets[client_ip] = bucket
    response: Response = await call_next(request)
    return response


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        run_comparison(db, dataset_pair="mis-vs-lms")
        run_comparison(db, dataset_pair="cbs-vs-mis")
    finally:
        db.close()


app.include_router(router)
