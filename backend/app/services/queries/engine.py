"""Deterministic allowlisted query engine for Sutra.

- Never executes LLM-generated SQL.
- Performs all counts, sums, date checks, and sorting in Python/Decimal + SQLAlchemy ORM.
- Enforces user branch scope before returning any records.
"""

from __future__ import annotations

import copy
import re
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.models.models import Branch, DataSource, DiscrepancyRecord, LoanApplication
from app.schemas.schemas import QueryFilters, QueryPlan

GUJARAT_CITY_BRANCH_MAP = {
    "ahmedabad": "BR-GJ-01",
    "vadodara": "BR-GJ-02",
    "surat": "BR-GJ-03",
    "rajkot": "BR-GJ-04",
    "gandhinagar": "BR-GJ-05",
    "anand": "BR-GJ-06",
    "bhavnagar": "BR-GJ-07",
}

LOAN_TYPE_KEYWORDS = ["home loan", "business loan", "personal loan", "vehicle loan", "education loan"]


def format_inr_compact(amount: Decimal) -> str:
    val = float(amount)
    sign = "-" if val < 0 else ""
    abs_val = abs(val)
    if abs_val >= 10_000_000:
        return f"{sign}₹{abs_val / 10_000_000:.2f} crore"
    if abs_val >= 100_000:
        return f"{sign}₹{abs_val / 100_000:.2f} lakh"
    return f"{sign}₹{int(round(abs_val)):,}"


def _detect_city(q: str) -> str | None:
    for city in GUJARAT_CITY_BRANCH_MAP:
        if city in q:
            return city.capitalize()
    return None


def deterministic_parse_plan(
    question: str,
    prior_plan: dict[str, Any] | None = None,
    explicit_branch_id: str | None = None,
) -> QueryPlan:
    """Safe deterministic interpreter used when Groq is unconfigured/unavailable or for follow-ups."""
    q = question.lower().strip()
    is_followup = q.startswith("only ") or q.startswith("filter ") or "longest" in q

    if is_followup and prior_plan:
        base = QueryPlan.model_validate(copy.deepcopy(prior_plan))
    else:
        base = QueryPlan()

    # Detect intent
    if any(k in q for k in ["mismatch", "discrepancy", "different", "why do these"]):
        base.intent = "discrepancy_summary"
        base.entity = "discrepancies"
        base.requested_output = "comparison"
        base.source_systems = ["cbs", "mis"] if ("outstanding" in q or "amount" in q) else ["mis", "lms"]
        base.filters.dataset_pair = "cbs-vs-mis" if ("outstanding" in q or "amount" in q) else "mis-vs-lms"
    elif "summarise" in q or "summary" in q or "performance" in q:
        base.intent = "report_summary"
        base.entity = "loan_applications"
        base.source_systems = ["cbs", "lms"]
    elif "highest" in q and "branch" in q:
        base.intent = "branch_comparison"
        base.entity = "loan_applications"
        base.source_systems = ["lms"]

    # Detect status
    if "pending" in q:
        base.filters.status = "Pending"
    elif "sanctioned" in q:
        base.filters.status = "Sanctioned"
    elif "disbursed" in q:
        base.filters.status = "Disbursed"

    # Detect pending duration threshold (e.g., "more than 7 days", "more than seven days")
    if "more than seven" in q or "over seven" in q or "more than 7" in q or "over 7" in q or "> 7" in q or "overdue" in q:
        base.filters.pending_days_gt = 7
    else:
        m = re.search(r"(?:more than|over|>)\s*(\d+)\s*day", q)
        if m:
            base.filters.pending_days_gt = int(m.group(1))

    # Detect branch/city
    detected_city = _detect_city(q)
    if detected_city:
        base.filters.city = detected_city
        base.filters.branch_id = GUJARAT_CITY_BRANCH_MAP[detected_city.lower()]
    if explicit_branch_id and explicit_branch_id not in ("all", ""):
        base.filters.branch_id = explicit_branch_id

    # Detect loan type
    for lt in LOAN_TYPE_KEYWORDS:
        if lt in q:
            base.filters.loan_type = lt.title()
            break

    # Detect sorting
    if "longest" in q or "oldest" in q:
        base.filters.sort_by = "pending_days"
        base.filters.sort_order = "desc"
    elif "highest amount" in q or "largest" in q:
        base.filters.sort_by = "requested_amount"
        base.filters.sort_order = "desc"

    return base


def execute_query_plan(
    db: Session,
    plan: QueryPlan,
    enforced_branch_id: str | None = None,
) -> dict[str, Any]:
    """Execute a validated QueryPlan using strict allowlisted SQLAlchemy ORM filters."""
    branches = db.query(Branch).all()
    branch_by_id = {b.id: b for b in branches}

    # Resolve branch filter safely (enforced_branch_id ALWAYS overrides plan filter if set)
    target_branch_id = enforced_branch_id
    if not target_branch_id:
        if plan.filters.branch_id and plan.filters.branch_id in branch_by_id:
            target_branch_id = plan.filters.branch_id
        elif plan.filters.city:
            target_branch_id = GUJARAT_CITY_BRANCH_MAP.get(plan.filters.city.lower())

    if plan.entity == "discrepancies":
        dq = db.query(DiscrepancyRecord).filter(DiscrepancyRecord.category != "match")
        if target_branch_id:
            dq = dq.filter(DiscrepancyRecord.branch_id == target_branch_id)
        drows = dq.limit(plan.filters.limit).all()
        records = [
            {
                "id": r.id,
                "record_id": r.record_id,
                "branch_id": r.branch_id,
                "branch_name": branch_by_id[r.branch_id].name if r.branch_id in branch_by_id else r.branch_id,
                "field_name": r.field_name,
                "category": r.category,
                "source_a_name": r.source_a_name,
                "value_a": r.value_a,
                "source_b_name": r.source_b_name,
                "value_b": r.value_b,
                "investigation_status": r.investigation_status,
            }
            for r in drows
        ]
        headline = f"Found {len(records)} discrepancy records requiring review."
        explanation = (
            f"Identified {len(records)} non-matching entries across the simulated comparison snapshots. "
            "Neither source is automatically marked correct; please verify supporting records."
        )
        metrics = [
            {"label": "Open Discrepancies", "value": str(len(records))},
            {"label": "Status Mismatches", "value": str(sum(1 for r in records if r["category"] == "status_mismatch"))},
            {"label": "Value Mismatches", "value": str(sum(1 for r in records if r["category"] == "value_mismatch"))},
            {"label": "Missing Records", "value": str(sum(1 for r in records if r["category"] == "missing"))},
        ]
        sources = _collect_sources(db, ["mis", "lms", "cbs"])
        return {
            "headline": headline,
            "explanation": explanation,
            "summary_metrics": metrics,
            "records": records,
            "branch_breakdown": [],
            "sources": sources,
            "last_updated": sources[0]["last_sync_at"] if sources else "",
            "follow_up_suggestions": [
                "Show me all loan applications pending for more than seven days in Vadodara.",
                "Which Gujarat branches have the highest number of pending applications?",
            ],
        }

    # Standard loan_applications query
    query = db.query(LoanApplication)
    if target_branch_id:
        query = query.filter(LoanApplication.branch_id == target_branch_id)
    if plan.filters.status:
        if plan.filters.status.lower() == "pending":
            query = query.filter(LoanApplication.application_status.like("Pending%"))
        else:
            query = query.filter(LoanApplication.application_status == plan.filters.status)
    if plan.filters.loan_type:
        query = query.filter(LoanApplication.loan_type == plan.filters.loan_type)
    if plan.filters.pending_days_gt is not None:
        query = query.filter(LoanApplication.pending_days > plan.filters.pending_days_gt)
    if plan.filters.pending_days_gte is not None:
        query = query.filter(LoanApplication.pending_days >= plan.filters.pending_days_gte)
    if plan.filters.min_amount is not None:
        query = query.filter(LoanApplication.requested_amount >= plan.filters.min_amount)
    if plan.filters.max_amount is not None:
        query = query.filter(LoanApplication.requested_amount <= plan.filters.max_amount)

    sort_col = {
        "pending_days": LoanApplication.pending_days,
        "requested_amount": LoanApplication.requested_amount,
        "application_date": LoanApplication.application_date,
        "id": LoanApplication.id,
    }[plan.filters.sort_by]
    query = query.order_by(sort_col.asc() if plan.filters.sort_order == "asc" else sort_col.desc())

    rows = query.limit(plan.filters.limit).all()

    total_requested = sum((r.requested_amount for r in rows), Decimal("0"))
    longest = max((r.pending_days for r in rows), default=0)
    branch_counts: dict[str, int] = {}
    for r in rows:
        bname = branch_by_id[r.branch_id].name if r.branch_id in branch_by_id else r.branch_id
        branch_counts[bname] = branch_counts.get(bname, 0) + 1
    branch_breakdown = [
        {"label": name.replace(" Branch", ""), "value": cnt}
        for name, cnt in sorted(branch_counts.items(), key=lambda x: -x[1])
    ]

    records = [
        {
            "id": r.id,
            "source_record_id": r.source_record_id,
            "customer_id": r.customer_id,
            "branch_id": r.branch_id,
            "branch_name": branch_by_id[r.branch_id].name if r.branch_id in branch_by_id else r.branch_id,
            "loan_type": r.loan_type,
            "requested_amount": float(r.requested_amount),
            "outstanding_amount": float(r.outstanding_amount),
            "status": r.application_status,
            "application_date": r.application_date.isoformat(),
            "pending_days": r.pending_days,
            "last_updated": r.source_updated_at.isoformat(),
            "source_id": r.source_id,
            "notes": r.notes,
        }
        for r in rows
    ]

    scope_text = (
        f"at {branch_by_id[target_branch_id].name}"
        if target_branch_id and target_branch_id in branch_by_id
        else "across Gujarat demo branches"
    )
    headline = f"Found {len(records)} matching loan applications {scope_text}."
    if plan.filters.pending_days_gt is not None:
        headline = f"{len(records)} loan applications have been pending for more than {plan.filters.pending_days_gt} days {scope_text}."

    explanation = (
        f"Total requested value is {format_inr_compact(total_requested)} across "
        f"{len(branch_counts)} branch(es). Longest pending duration is {longest} days."
        if records
        else "No records matched your current filters."
    )

    metrics = [
        {"label": "Matching Records", "value": str(len(records))},
        {"label": "Total Requested", "value": format_inr_compact(total_requested)},
        {"label": "Longest Pending", "value": f"{longest} days"},
        {"label": "Branches", "value": str(len(branch_counts))},
    ]
    sources = _collect_sources(db, plan.source_systems or ["lms"])

    return {
        "headline": headline,
        "explanation": explanation,
        "summary_metrics": metrics,
        "records": records,
        "branch_breakdown": branch_breakdown,
        "sources": sources,
        "last_updated": sources[0]["last_sync_at"] if sources else "",
        "follow_up_suggestions": [
            "Only from Vadodara.",
            "Only from Surat.",
            "Which ones have been pending the longest?",
        ],
    }


def _collect_sources(db: Session, source_ids: list[str]) -> list[dict[str, Any]]:
    rows = db.query(DataSource).filter(DataSource.id.in_(source_ids)).all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "short_name": s.short_name,
            "connection_status": s.connection_status,
            "last_sync_at": s.last_sync_at.isoformat() if s.last_sync_at else "",
            "is_simulated": s.is_simulated,
        }
        for s in rows
    ]
