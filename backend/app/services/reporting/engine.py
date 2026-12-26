"""Deterministic operational reporting & KPI calculation service."""

from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.models.models import Branch, DataSource, DiscrepancyRecord, LoanApplication
from app.services.queries.engine import format_inr_compact


def build_dashboard_overview(db: Session, branch_id: str | None = None) -> dict[str, Any]:
    lq = db.query(LoanApplication)
    bq = db.query(Branch)
    if branch_id:
        lq = lq.filter(LoanApplication.branch_id == branch_id)
        bq = bq.filter(Branch.id == branch_id)

    loans = lq.all()
    branches = bq.all()
    pending = [l for l in loans if l.application_status.startswith("Pending")]
    overdue = [l for l in pending if l.pending_days > 7]
    total_outstanding = sum((l.outstanding_amount for l in loans), Decimal("0"))
    total_disbursed = sum((b.disbursed_this_month for b in branches), Decimal("0"))
    open_discrepancies = (
        db.query(DiscrepancyRecord)
        .filter(
            DiscrepancyRecord.category != "match",
            DiscrepancyRecord.investigation_status != "resolved_verified",
        )
        .count()
    )
    sources = db.query(DataSource).all()

    return {
        "region": "Gujarat Regional Operations",
        "is_demo": True,
        "metrics": {
            "pending_applications": len(pending),
            "pending_over_7_days": len(overdue),
            "total_outstanding_inr": float(total_outstanding),
            "total_outstanding_formatted": format_inr_compact(total_outstanding),
            "disbursed_this_month_inr": float(total_disbursed),
            "disbursed_this_month_formatted": format_inr_compact(total_disbursed),
            "open_discrepancies": open_discrepancies,
            "connected_sources": len(sources),
            "delayed_sources": sum(1 for s in sources if s.connection_status != "connected"),
        },
        "branches": [
            {
                "id": b.id,
                "name": b.name,
                "city": b.city,
                "manager": b.manager_name,
                "monthly_target": float(b.monthly_target),
                "disbursed_this_month": float(b.disbursed_this_month),
                "pending_count": sum(1 for l in pending if l.branch_id == b.id),
            }
            for b in branches
        ],
    }
