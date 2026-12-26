from abc import ABC, abstractmethod
from typing import Any


# Canonical semantic field definitions across simulated institutional sources.
# Note: Fields with distinct business meanings (e.g., CBS account_state vs LMS application_status)
# are explicitly marked is_exact_match=False so they are NEVER silently treated as interchangeable.
SEMANTIC_FIELD_MAPPINGS: list[dict[str, Any]] = [
    {
        "canonical_field": "application_id",
        "source_id": "lms",
        "source_field": "id",
        "data_type": "string",
        "mapping_rule": "direct",
        "description": "Primary loan application identifier in LMS.",
        "allowed_values": [],
        "is_exact_match": True,
    },
    {
        "canonical_field": "application_id",
        "source_id": "mis",
        "source_field": "application_id",
        "data_type": "string",
        "mapping_rule": "direct",
        "description": "Loan application identifier carried into MIS snapshot.",
        "allowed_values": [],
        "is_exact_match": True,
    },
    {
        "canonical_field": "application_status",
        "source_id": "lms",
        "source_field": "application_status",
        "data_type": "enum",
        "mapping_rule": "direct",
        "description": "Live processing stage in the Loan Management System.",
        "allowed_values": [
            "Pending Verification",
            "Pending Documents",
            "Pending Approval",
            "Sanctioned",
            "Disbursed",
        ],
        "is_exact_match": True,
    },
    {
        "canonical_field": "application_status",
        "source_id": "mis",
        "source_field": "loan_processing_state",
        "data_type": "enum",
        "mapping_rule": "snapshot_label_map",
        "description": "Point-in-time reporting label from morning MIS snapshot. Timing may lag LMS.",
        "allowed_values": [
            "Pending Verification",
            "Pending Documents",
            "Pending Approval",
            "Sanctioned",
            "Disbursed",
            "Withdrawn",
        ],
        "is_exact_match": False,
    },
    {
        "canonical_field": "account_state",
        "source_id": "cbs",
        "source_field": "account_state",
        "data_type": "enum",
        "mapping_rule": "direct_cbs_only",
        "description": "Core ledger account lifecycle state — NOT interchangeable with loan application_status.",
        "allowed_values": ["Active", "Closed", "Dormant"],
        "is_exact_match": False,
    },
    {
        "canonical_field": "outstanding_amount",
        "source_id": "cbs",
        "source_field": "outstanding_balance",
        "data_type": "decimal",
        "mapping_rule": "direct_inr",
        "description": "Ledger principal outstanding balance in INR (Decimal).",
        "allowed_values": [],
        "is_exact_match": True,
    },
    {
        "canonical_field": "outstanding_amount",
        "source_id": "mis",
        "source_field": "reported_outstanding",
        "data_type": "decimal",
        "mapping_rule": "snapshot_inr",
        "description": "Aggregated outstanding balance reported in morning MIS summary.",
        "allowed_values": [],
        "is_exact_match": True,
    },
    {
        "canonical_field": "customer_reference_id",
        "source_id": "crm",
        "source_field": "id",
        "data_type": "string",
        "mapping_rule": "direct",
        "description": "Fictional stable customer reference identifier.",
        "allowed_values": [],
        "is_exact_match": True,
    },
]


class DataSourceAdapter(ABC):
    """Standard read-only interface implemented by every simulated or future banking source."""

    source_id: str

    @abstractmethod
    def fetch_records(
        self, branch_id: str | None = None, limit: int = 100
    ) -> list[dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def fetch_by_id(self, record_id: str) -> dict[str, Any] | None:
        raise NotImplementedError

    @abstractmethod
    def search_records(
        self, query: str, branch_id: str | None = None, limit: int = 50
    ) -> list[dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def get_field_metadata(self) -> list[dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def check_freshness(self) -> dict[str, Any]:
        raise NotImplementedError
