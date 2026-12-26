from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class Role(Base, TimestampMixin):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    description: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    can_view_all_branches: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    allowed_source_codes: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)


class Branch(Base, TimestampMixin):
    __tablename__ = "branches"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # e.g. BR-GJ-01
    name: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    city: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    area: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    state: Mapped[str] = mapped_column(String(64), nullable=False, default="Gujarat")
    manager_name: Mapped[str] = mapped_column(String(128), nullable=False)
    monthly_target: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False, default=0)
    disbursed_this_month: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False, default=0)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    employee_id: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(128), nullable=False)
    email: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    department: Mapped[str] = mapped_column(String(128), nullable=False)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"), nullable=False)
    branch_id: Mapped[str | None] = mapped_column(ForeignKey("branches.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    role: Mapped[Role] = relationship()
    branch: Mapped[Branch | None] = relationship()


class DataSource(Base, TimestampMixin):
    __tablename__ = "data_sources"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # cbs, lms, crm, mis
    code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    short_name: Mapped[str] = mapped_column(String(64), nullable=False)
    adapter_type: Mapped[str] = mapped_column(String(64), nullable=False)
    connection_status: Mapped[str] = mapped_column(String(32), nullable=False, default="connected")
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sync_owner: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    data_categories: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    last_sync_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    sync_issue: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class FieldMapping(Base, TimestampMixin):
    __tablename__ = "field_mappings"
    __table_args__ = (
        UniqueConstraint("source_id", "source_field", name="uq_source_field_mapping"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    canonical_field: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False)
    source_field: Mapped[str] = mapped_column(String(64), nullable=False)
    data_type: Mapped[str] = mapped_column(String(32), nullable=False)
    mapping_rule: Mapped[str] = mapped_column(String(255), nullable=False, default="direct")
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    allowed_values: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    is_exact_match: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Customer(Base, TimestampMixin):
    __tablename__ = "customers"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # CUST-GJ-XXXX
    branch_id: Mapped[str] = mapped_column(ForeignKey("branches.id"), nullable=False, index=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False, default="crm")
    full_name: Mapped[str] = mapped_column(String(128), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False, default="Retail")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Active")
    contact_masked: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    branch: Mapped[Branch] = relationship()


class Account(Base, TimestampMixin):
    __tablename__ = "accounts"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # ACC-CBS-XXXX
    source_record_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    branch_id: Mapped[str] = mapped_column(ForeignKey("branches.id"), nullable=False, index=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False, default="cbs")
    account_type: Mapped[str] = mapped_column(String(64), nullable=False)
    account_state: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    outstanding_balance: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False, default=0)
    last_synced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    branch: Mapped[Branch] = relationship()
    customer: Mapped[Customer] = relationship()


class LoanApplication(Base, TimestampMixin):
    __tablename__ = "loan_applications"
    __table_args__ = (
        Index("ix_loan_branch_status", "branch_id", "application_status"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # LN-2026-XXX
    source_record_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    branch_id: Mapped[str] = mapped_column(ForeignKey("branches.id"), nullable=False, index=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False, default="lms")
    loan_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    requested_amount: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False)
    outstanding_amount: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False, default=0)
    application_status: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    application_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    approval_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    pending_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0, index=True)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source_updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    branch: Mapped[Branch] = relationship()
    customer: Mapped[Customer] = relationship()


class LoanApplicationSnapshot(Base, TimestampMixin):
    """Independent point-in-time snapshot (e.g., MIS 06:00 AM IST extract) for comparison."""

    __tablename__ = "loan_application_snapshots"
    __table_args__ = (
        UniqueConstraint("source_id", "snapshot_code", "application_id", name="uq_snapshot_app"),
        Index("ix_snapshot_code_branch", "snapshot_code", "branch_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False)
    snapshot_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    application_id: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    branch_id: Mapped[str] = mapped_column(ForeignKey("branches.id"), nullable=False)
    loan_type: Mapped[str] = mapped_column(String(64), nullable=False)
    loan_processing_state: Mapped[str] = mapped_column(String(64), nullable=False)
    reported_amount: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False, default=0)
    reported_outstanding: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False, default=0)
    pending_days_reported: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    snapshot_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class BankingTransaction(Base, TimestampMixin):
    __tablename__ = "banking_transactions"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), nullable=False, index=True)
    branch_id: Mapped[str] = mapped_column(ForeignKey("branches.id"), nullable=False, index=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False, default="cbs")
    txn_type: Mapped[str] = mapped_column(String(32), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False)
    reference_no: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    txn_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class OperationalReport(Base, TimestampMixin):
    __tablename__ = "operational_reports"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    period_label: Mapped[str] = mapped_column(String(64), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    summary_metrics: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    default_comparison_pair: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class ReportRecord(Base, TimestampMixin):
    __tablename__ = "report_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    report_id: Mapped[str] = mapped_column(ForeignKey("operational_reports.id"), nullable=False, index=True)
    branch_id: Mapped[str] = mapped_column(ForeignKey("branches.id"), nullable=False, index=True)
    metric_name: Mapped[str] = mapped_column(String(64), nullable=False)
    metric_value: Mapped[Decimal] = mapped_column(Numeric(16, 2), nullable=False)
    unit: Mapped[str] = mapped_column(String(32), nullable=False, default="INR")


class DataSyncHistory(Base, TimestampMixin):
    __tablename__ = "data_sync_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    records_synced: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    message: Mapped[str] = mapped_column(Text, nullable=False, default="")
    synced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class DiscrepancyGroup(Base, TimestampMixin):
    __tablename__ = "discrepancy_groups"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    dataset_pair: Mapped[str] = mapped_column(String(32), nullable=False, index=True)  # mis-vs-lms, cbs-vs-mis
    source_a_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False)
    source_b_id: Mapped[str] = mapped_column(ForeignKey("data_sources.id"), nullable=False)
    period_label: Mapped[str] = mapped_column(String(64), nullable=False)
    total_compared: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    matching_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    diff_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    missing_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    summary_text: Mapped[str] = mapped_column(Text, nullable=False, default="")

    records: Mapped[list["DiscrepancyRecord"]] = relationship(
        back_populates="group", cascade="all, delete-orphan"
    )


class DiscrepancyRecord(Base, TimestampMixin):
    __tablename__ = "discrepancy_records"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    group_id: Mapped[str] = mapped_column(ForeignKey("discrepancy_groups.id"), nullable=False, index=True)
    record_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    branch_id: Mapped[str] = mapped_column(ForeignKey("branches.id"), nullable=False, index=True)
    field_name: Mapped[str] = mapped_column(String(64), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)  # missing, value_mismatch, status_mismatch, timestamp_difference, match
    source_a_name: Mapped[str] = mapped_column(String(128), nullable=False)
    value_a: Mapped[str] = mapped_column(String(255), nullable=False)
    source_a_updated: Mapped[str] = mapped_column(String(64), nullable=False)
    source_b_name: Mapped[str] = mapped_column(String(128), nullable=False)
    value_b: Mapped[str] = mapped_column(String(255), nullable=False)
    source_b_updated: Mapped[str] = mapped_column(String(64), nullable=False)
    investigation_status: Mapped[str] = mapped_column(String(32), nullable=False, default="open")
    confirmed_finding: Mapped[str] = mapped_column(Text, nullable=False, default="")
    possible_explanations: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    missing_information: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    evidence_refs: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)

    group: Mapped[DiscrepancyGroup] = relationship(back_populates="records")


class Conversation(Base, TimestampMixin):
    __tablename__ = "conversations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False, default="New inquiry")
    last_query_plan: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)


class QueryHistory(Base, TimestampMixin):
    __tablename__ = "query_history"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    conversation_id: Mapped[str | None] = mapped_column(ForeignKey("conversations.id"), nullable=True, index=True)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    query_plan: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    result_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    explanation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    ai_provider: Mapped[str] = mapped_column(String(32), nullable=False, default="deterministic_fallback")
    source_labels: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)


class SavedReport(Base, TimestampMixin):
    __tablename__ = "saved_reports"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    report_id: Mapped[str] = mapped_column(ForeignKey("operational_reports.id"), nullable=False)
    label: Mapped[str] = mapped_column(String(160), nullable=False)


class AuditLog(Base, TimestampMixin):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    resource: Mapped[str] = mapped_column(String(128), nullable=False)
    details: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
