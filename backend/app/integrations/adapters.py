from typing import Any

from sqlalchemy.orm import Session

from app.integrations.base import DataSourceAdapter
from app.models.models import (
    Account,
    Customer,
    DataSource,
    FieldMapping,
    LoanApplication,
    LoanApplicationSnapshot,
    OperationalReport,
)


def _source_freshness(db: Session, source_id: str) -> dict[str, Any]:
    src = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not src:
        return {"source_id": source_id, "status": "unavailable", "is_simulated": True}
    return {
        "source_id": src.id,
        "name": src.name,
        "short_name": src.short_name,
        "connection_status": src.connection_status,
        "last_sync_at": src.last_sync_at.isoformat() if src.last_sync_at else None,
        "sync_issue": src.sync_issue,
        "is_simulated": src.is_simulated,
    }


def _field_metadata(db: Session, source_id: str) -> list[dict[str, Any]]:
    rows = db.query(FieldMapping).filter(FieldMapping.source_id == source_id).all()
    return [
        {
            "canonical_field": r.canonical_field,
            "source_field": r.source_field,
            "data_type": r.data_type,
            "mapping_rule": r.mapping_rule,
            "is_exact_match": r.is_exact_match,
            "description": r.description,
        }
        for r in rows
    ]


class DemoCBSAdapter(DataSourceAdapter):
    source_id = "cbs"

    def __init__(self, db: Session):
        self.db = db

    def fetch_records(self, branch_id: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
        q = self.db.query(Account)
        if branch_id:
            q = q.filter(Account.branch_id == branch_id)
        rows = q.limit(limit).all()
        return [
            {
                "id": r.id,
                "source_record_id": r.source_record_id,
                "customer_id": r.customer_id,
                "branch_id": r.branch_id,
                "account_type": r.account_type,
                "account_state": r.account_state,
                "outstanding_balance": float(r.outstanding_balance),
                "last_synced_at": r.last_synced_at.isoformat(),
                "source_id": "cbs",
            }
            for r in rows
        ]

    def fetch_by_id(self, record_id: str) -> dict[str, Any] | None:
        r = self.db.query(Account).filter(Account.id == record_id).first()
        if not r:
            return None
        return {
            "id": r.id,
            "source_record_id": r.source_record_id,
            "customer_id": r.customer_id,
            "branch_id": r.branch_id,
            "account_type": r.account_type,
            "account_state": r.account_state,
            "outstanding_balance": float(r.outstanding_balance),
            "last_synced_at": r.last_synced_at.isoformat(),
            "source_id": "cbs",
        }

    def search_records(
        self, query: str, branch_id: str | None = None, limit: int = 50
    ) -> list[dict[str, Any]]:
        q = query.lower().strip()
        return [
            r
            for r in self.fetch_records(branch_id=branch_id, limit=200)
            if q in r["id"].lower() or q in r["account_type"].lower() or q in r["account_state"].lower()
        ][:limit]

    def get_field_metadata(self) -> list[dict[str, Any]]:
        return _field_metadata(self.db, self.source_id)

    def check_freshness(self) -> dict[str, Any]:
        return _source_freshness(self.db, self.source_id)


class DemoLMSAdapter(DataSourceAdapter):
    source_id = "lms"

    def __init__(self, db: Session):
        self.db = db

    def fetch_records(self, branch_id: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
        q = self.db.query(LoanApplication)
        if branch_id:
            q = q.filter(LoanApplication.branch_id == branch_id)
        rows = q.limit(limit).all()
        return [self._serialize(r) for r in rows]

    def fetch_by_id(self, record_id: str) -> dict[str, Any] | None:
        r = self.db.query(LoanApplication).filter(LoanApplication.id == record_id).first()
        return self._serialize(r) if r else None

    def search_records(
        self, query: str, branch_id: str | None = None, limit: int = 50
    ) -> list[dict[str, Any]]:
        q = query.lower().strip()
        return [
            r
            for r in self.fetch_records(branch_id=branch_id, limit=200)
            if q in r["id"].lower()
            or q in r["loan_type"].lower()
            or q in r["application_status"].lower()
            or q in r["notes"].lower()
        ][:limit]

    def get_field_metadata(self) -> list[dict[str, Any]]:
        return _field_metadata(self.db, self.source_id)

    def check_freshness(self) -> dict[str, Any]:
        return _source_freshness(self.db, self.source_id)

    @staticmethod
    def _serialize(r: LoanApplication) -> dict[str, Any]:
        return {
            "id": r.id,
            "source_record_id": r.source_record_id,
            "customer_id": r.customer_id,
            "branch_id": r.branch_id,
            "branch_name": r.branch.name if r.branch else r.branch_id,
            "loan_type": r.loan_type,
            "requested_amount": float(r.requested_amount),
            "outstanding_amount": float(r.outstanding_amount),
            "application_status": r.application_status,
            "application_date": r.application_date.isoformat(),
            "approval_date": r.approval_date.isoformat() if r.approval_date else None,
            "pending_days": r.pending_days,
            "notes": r.notes,
            "source_updated_at": r.source_updated_at.isoformat(),
            "source_id": "lms",
        }


class DemoCRMAdapter(DataSourceAdapter):
    source_id = "crm"

    def __init__(self, db: Session):
        self.db = db

    def fetch_records(self, branch_id: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
        q = self.db.query(Customer)
        if branch_id:
            q = q.filter(Customer.branch_id == branch_id)
        rows = q.limit(limit).all()
        return [
            {
                "id": r.id,
                "full_name": r.full_name,
                "branch_id": r.branch_id,
                "category": r.category,
                "status": r.status,
                "contact_masked": r.contact_masked,
                "source_id": "crm",
            }
            for r in rows
        ]

    def fetch_by_id(self, record_id: str) -> dict[str, Any] | None:
        r = self.db.query(Customer).filter(Customer.id == record_id).first()
        if not r:
            return None
        return {
            "id": r.id,
            "full_name": r.full_name,
            "branch_id": r.branch_id,
            "category": r.category,
            "status": r.status,
            "contact_masked": r.contact_masked,
            "source_id": "crm",
        }

    def search_records(
        self, query: str, branch_id: str | None = None, limit: int = 50
    ) -> list[dict[str, Any]]:
        q = query.lower().strip()
        return [
            r
            for r in self.fetch_records(branch_id=branch_id, limit=200)
            if q in r["id"].lower() or q in r["full_name"].lower() or q in r["category"].lower()
        ][:limit]

    def get_field_metadata(self) -> list[dict[str, Any]]:
        return _field_metadata(self.db, self.source_id)

    def check_freshness(self) -> dict[str, Any]:
        return _source_freshness(self.db, self.source_id)


class DemoMISAdapter(DataSourceAdapter):
    source_id = "mis"

    def __init__(self, db: Session):
        self.db = db

    def fetch_records(
        self,
        branch_id: str | None = None,
        limit: int = 200,
        snapshot_code: str = "MIS-DEC-2026-0600",
    ) -> list[dict[str, Any]]:
        q = self.db.query(LoanApplicationSnapshot).filter(
            LoanApplicationSnapshot.snapshot_code == snapshot_code
        )
        if branch_id:
            q = q.filter(LoanApplicationSnapshot.branch_id == branch_id)
        rows = q.limit(limit).all()
        return [
            {
                "application_id": r.application_id,
                "snapshot_code": r.snapshot_code,
                "branch_id": r.branch_id,
                "loan_type": r.loan_type,
                "loan_processing_state": r.loan_processing_state,
                "reported_amount": float(r.reported_amount),
                "reported_outstanding": float(r.reported_outstanding),
                "pending_days_reported": r.pending_days_reported,
                "snapshot_at": r.snapshot_at.isoformat(),
                "source_id": "mis",
            }
            for r in rows
        ]

    def fetch_by_id(self, record_id: str) -> dict[str, Any] | None:
        r = (
            self.db.query(LoanApplicationSnapshot)
            .filter(LoanApplicationSnapshot.application_id == record_id)
            .first()
        )
        if not r:
            return None
        return {
            "application_id": r.application_id,
            "snapshot_code": r.snapshot_code,
            "branch_id": r.branch_id,
            "loan_type": r.loan_type,
            "loan_processing_state": r.loan_processing_state,
            "reported_amount": float(r.reported_amount),
            "reported_outstanding": float(r.reported_outstanding),
            "pending_days_reported": r.pending_days_reported,
            "snapshot_at": r.snapshot_at.isoformat(),
            "source_id": "mis",
        }

    def search_records(
        self, query: str, branch_id: str | None = None, limit: int = 50
    ) -> list[dict[str, Any]]:
        q = query.lower().strip()
        return [
            r
            for r in self.fetch_records(branch_id=branch_id, limit=200)
            if q in r["application_id"].lower()
            or q in r["loan_processing_state"].lower()
            or q in r["loan_type"].lower()
        ][:limit]

    def fetch_reports(self) -> list[dict[str, Any]]:
        rows = self.db.query(OperationalReport).all()
        return [
            {
                "id": r.id,
                "source_id": r.source_id,
                "title": r.title,
                "category": r.category,
                "period_label": r.period_label,
                "description": r.description,
                "generated_at": r.generated_at.isoformat(),
                "summary_metrics": r.summary_metrics,
                "default_comparison_pair": r.default_comparison_pair,
            }
            for r in rows
        ]

    def get_field_metadata(self) -> list[dict[str, Any]]:
        return _field_metadata(self.db, self.source_id)

    def check_freshness(self) -> dict[str, Any]:
        return _source_freshness(self.db, self.source_id)
