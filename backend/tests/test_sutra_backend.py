"""Automated verification suite covering all 10 required Sutra backend scenarios."""

from __future__ import annotations

import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database.session import Base, get_db
from app.main import app
from app.models.models import LoanApplication
from app.services.ai.groq_service import GroqAIService
from app.services.comparisons.engine import run_comparison
from scripts.seed import seed_database


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_sutra.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}", connect_args={"check_same_thread": False}, future=True
    )
    TestingSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, future=True)
    Base.metadata.create_all(bind=test_engine)

    db = TestingSession()
    seed_database(db)
    run_comparison(db, dataset_pair="mis-vs-lms")
    run_comparison(db, dataset_pair="cbs-vs-mis")
    db.close()

    def override_get_db():
        s = TestingSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        yield tc, TestingSession
    app.dependency_overrides.clear()


def test_01_basic_pending_query(client):
    tc, TestingSession = client
    resp = tc.post("/api/queries", json={"question": "Show me all pending loan applications."})
    assert resp.status_code == 200
    data = resp.json()
    db = TestingSession()
    db_pending = db.query(LoanApplication).filter(LoanApplication.application_status.like("Pending%")).count()
    db.close()
    assert len(data["records"]) == db_pending
    assert all(r["status"].startswith("Pending") for r in data["records"])


def test_02_branch_filtering_vadodara(client):
    tc, _ = client
    resp = tc.post("/api/queries", json={"question": "Show me pending applications from Vadodara."})
    assert resp.status_code == 200
    records = resp.json()["records"]
    assert len(records) > 0
    assert all(r["branch_id"] == "BR-GJ-02" for r in records)
    assert all("Vadodara" in r["branch_name"] for r in records)


def test_03_date_filtering_pending_over_7_days(client):
    tc, _ = client
    resp = tc.post("/api/queries", json={"question": "Show applications pending for more than seven days."})
    assert resp.status_code == 200
    records = resp.json()["records"]
    assert len(records) > 0
    assert all(r["pending_days"] > 7 for r in records)


def test_04_followup_conversation_context(client):
    tc, _ = client
    conv = tc.post("/api/conversations", json={"title": "Pending check"}).json()
    r1 = tc.post(
        f"/api/conversations/{conv['id']}/messages",
        json={"question": "Show all pending applications."},
    )
    assert r1.status_code == 200
    r2 = tc.post(
        f"/api/conversations/{conv['id']}/messages",
        json={"question": "Only from Surat."},
    )
    assert r2.status_code == 200
    records = r2.json()["records"]
    assert len(records) > 0
    assert all(r["branch_id"] == "BR-GJ-03" for r in records)
    assert all(r["status"].startswith("Pending") for r in records)


def test_05_06_07_source_comparison_timestamp_and_missing(client):
    tc, _ = client
    resp = tc.post("/api/comparisons", json={"dataset_pair": "mis-vs-lms"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["diff_count"] >= 2  # LN-2026-132, LN-2026-134 status/timing mismatch
    assert data["missing_count"] >= 1  # LN-2026-198 missing from active LMS
    ids = {r["record_id"]: r for r in data["records"]}
    assert ids["LN-2026-198"]["category"] == "missing"
    assert ids["LN-2026-132"]["category"] == "status_mismatch"
    assert "06:00:00" in ids["LN-2026-132"]["source_a_updated"]

    cbs_resp = tc.post("/api/comparisons", json={"dataset_pair": "cbs-vs-mis"})
    assert cbs_resp.status_code == 200
    cbs_ids = {r["record_id"]: r for r in cbs_resp.json()["records"]}
    assert cbs_ids["LN-2026-105"]["category"] == "value_mismatch"


def test_08_groq_failure_graceful_fallback(client):
    tc, _ = client
    with patch.object(GroqAIService, "parse_query_plan", return_value=(None, "Groq AI is temporarily unavailable.")):
        resp = tc.post("/api/queries", json={"question": "Show applications pending for more than seven days."})
        assert resp.status_code == 200
        data = resp.json()
        assert data["ai_provider"] == "deterministic_fallback"
        assert data["ai_error"] is not None
        assert len(data["records"]) > 0
        assert all(r["pending_days"] > 7 for r in data["records"])


def test_09_permission_enforcement(client):
    tc, _ = client
    # USR-DEMO-02 is a branch_officer restricted to Vadodara (BR-GJ-02)
    forbidden = tc.get(
        "/api/dashboard/overview?branch_id=BR-GJ-01",
        headers={"X-Demo-User-Id": "USR-DEMO-02"},
    )
    assert forbidden.status_code == 403

    allowed = tc.get(
        "/api/dashboard/overview?branch_id=BR-GJ-02",
        headers={"X-Demo-User-Id": "USR-DEMO-02"},
    )
    assert allowed.status_code == 200
    assert len(allowed.json()["branches"]) == 1
    assert allowed.json()["branches"][0]["id"] == "BR-GJ-02"


def test_10_data_accuracy_reconciliation(client):
    tc, TestingSession = client
    ov = tc.get("/api/dashboard/overview").json()["metrics"]
    q_pending = tc.post("/api/queries", json={"question": "Show me all pending loan applications."}).json()
    db = TestingSession()
    expected_pending = db.query(LoanApplication).filter(LoanApplication.application_status.like("Pending%")).count()
    db.close()
    assert ov["pending_applications"] == expected_pending
    assert len(q_pending["records"]) == expected_pending
