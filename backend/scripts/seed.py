"""Idempotent seed script for Sutra's fictional Gujarat Regional Operations dataset."""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database.session import Base, SessionLocal, engine
from app.integrations.base import SEMANTIC_FIELD_MAPPINGS
from app.models.models import (
    Account,
    BankingTransaction,
    Branch,
    Customer,
    DataSource,
    DataSyncHistory,
    FieldMapping,
    LoanApplication,
    LoanApplicationSnapshot,
    OperationalReport,
    ReportRecord,
    Role,
    SavedReport,
    User,
)

IST = timezone(timedelta(hours=5, minutes=30))
NOW_REF = datetime(2026, 12, 26, 9, 15, tzinfo=IST)
MIS_TIME = datetime(2026, 12, 26, 6, 0, tzinfo=IST)
CBS_TIME = datetime(2026, 12, 26, 9, 0, tzinfo=IST)
CRM_TIME = datetime(2026, 12, 25, 19, 30, tzinfo=IST)
TODAY = date(2026, 12, 26)

BRANCHES = [
    ("BR-GJ-01", "Ahmedabad Main Branch", "Ahmedabad", "SG Highway", "Harish Shah", Decimal("13000000"), Decimal("11650000")),
    ("BR-GJ-02", "Vadodara Central Branch", "Vadodara", "Alkapuri", "Kavita Desai", Decimal("9500000"), Decimal("8820000")),
    ("BR-GJ-03", "Surat Commercial Branch", "Surat", "Ring Road", "Pranav Mehta", Decimal("13500000"), Decimal("14100000")),
    ("BR-GJ-04", "Rajkot City Branch", "Rajkot", "Yagnik Road", "Neha Trivedi", Decimal("8000000"), Decimal("6940000")),
    ("BR-GJ-05", "Gandhinagar Branch", "Gandhinagar", "Sector 11", "Ketan Parmar", Decimal("6500000"), Decimal("6180000")),
    ("BR-GJ-06", "Anand Branch", "Anand", "Station Road", "Rina Dave", Decimal("5500000"), Decimal("4910000")),
    ("BR-GJ-07", "Bhavnagar Branch", "Bhavnagar", "Waghawadi Road", "Devang Bhatt", Decimal("5000000"), Decimal("4480000")),
]

LOAN_TYPES = ["Home Loan", "Business Loan", "Personal Loan", "Vehicle Loan", "Education Loan"]
PENDING_STATUSES = ["Pending Verification", "Pending Documents", "Pending Approval"]


def seed_database(db=None) -> dict[str, int]:
    close_after = False
    if db is None:
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        close_after = True

    try:
        # 1. Roles
        role_defs = [
            ("regional_manager", "Can inspect all Gujarat branches and all sources.", True, ["cbs", "lms", "crm", "mis"]),
            ("branch_officer", "Restricted to assigned branch records only.", False, ["lms", "mis"]),
            ("financial_analyst", "Can view all branches and compare datasets.", True, ["cbs", "lms", "crm", "mis"]),
        ]
        roles = {}
        for rname, desc, all_b, srcs in role_defs:
            role = db.query(Role).filter(Role.name == rname).first()
            if not role:
                role = Role(name=rname, description=desc, can_view_all_branches=all_b, allowed_source_codes=srcs)
                db.add(role)
                db.flush()
            roles[rname] = role

        # 2. Branches (7 Gujarat fictional demo branches)
        for bid, name, city, area, mgr, target, disbursed in BRANCHES:
            if not db.query(Branch).filter(Branch.id == bid).first():
                db.add(
                    Branch(
                        id=bid,
                        name=name,
                        city=city,
                        area=area,
                        state="Gujarat",
                        manager_name=mgr,
                        monthly_target=target,
                        disbursed_this_month=disbursed,
                        is_demo=True,
                    )
                )
        db.flush()

        # 3. Users (regional manager + branch-scoped user for RBAC tests)
        users_data = [
            ("USR-DEMO-01", "EMP-DEMO-4082", "Meenal Patel", "meenal.patel@demo-bank.in", "Retail Credit & Operations", roles["regional_manager"].id, "BR-GJ-02"),
            ("USR-DEMO-02", "EMP-DEMO-4110", "Sagar Jadeja", "sagar.jadeja@demo-bank.in", "Branch Operations (Vadodara)", roles["branch_officer"].id, "BR-GJ-02"),
            ("USR-DEMO-03", "EMP-DEMO-4155", "Nidhi Solanki", "nidhi.solanki@demo-bank.in", "Financial Analytics", roles["financial_analyst"].id, None),
        ]
        for uid, eid, fname, email, dept, rid, bid in users_data:
            if not db.query(User).filter(User.id == uid).first():
                db.add(User(id=uid, employee_id=eid, full_name=fname, email=email, department=dept, role_id=rid, branch_id=bid))
        db.flush()

        # 4. Data Sources (4 independent simulated systems)
        sources_data = [
            ("cbs", "CBS", "Core Banking System (Demo)", "Core Banking (Demo)", "DemoCBSAdapter", "connected", "Simulated core ledger export with account balances and disbursed loans.", "Central IT Operations (Simulated)", ["Account balances", "Ledger totals", "Transactions"], CBS_TIME, None),
            ("lms", "LMS", "Loan Management System (Demo)", "LMS (Demo)", "DemoLMSAdapter", "connected", "Simulated live queue of loan applications across 7 Gujarat branches.", "Retail Credit Ops (Simulated)", ["Loan applications", "Pending queues", "Approvals"], NOW_REF, None),
            ("crm", "CRM", "Customer Relationship Management (Demo)", "CRM (Demo)", "DemoCRMAdapter", "partial", "Simulated customer reference and follow-up records.", "Branch Support Desk (Simulated)", ["Customer references", "Branch contacts", "Categories"], CRM_TIME, "Overnight batch export delayed — notes after 7:30 PM IST yesterday not yet included."),
            ("mis", "MIS", "Management Information System / MIS (Demo)", "MIS (Demo)", "DemoMISAdapter", "connected", "Scheduled 06:00 AM IST reporting snapshot for Gujarat Regional Operations.", "MIS Reporting Team (Simulated)", ["Daily pending snapshots", "Branch summaries", "Aggregates"], MIS_TIME, "Snapshot runs 3h 15m earlier than LMS sync, which can explain timing differences."),
        ]
        for sid, code, name, sname, atype, st, desc, owner, cats, lsync, issue in sources_data:
            if not db.query(DataSource).filter(DataSource.id == sid).first():
                db.add(
                    DataSource(
                        id=sid,
                        code=code,
                        name=name,
                        short_name=sname,
                        adapter_type=atype,
                        connection_status=st,
                        description=desc,
                        sync_owner=owner,
                        data_categories=cats,
                        last_sync_at=lsync,
                        sync_issue=issue,
                        is_simulated=True,
                    )
                )
        db.flush()

        # 5. Semantic Field Mappings
        for m in SEMANTIC_FIELD_MAPPINGS:
            exists = (
                db.query(FieldMapping)
                .filter(
                    FieldMapping.source_id == m["source_id"],
                    FieldMapping.source_field == m["source_field"],
                )
                .first()
            )
            if not exists:
                db.add(FieldMapping(**m))

        # 6. Fictional Customers (60 records)
        for i in range(1, 61):
            cid = f"CUST-GJ-{1000 + i}"
            bid = BRANCHES[(i - 1) % len(BRANCHES)][0]
            if not db.query(Customer).filter(Customer.id == cid).first():
                db.add(
                    Customer(
                        id=cid,
                        branch_id=bid,
                        source_id="crm",
                        full_name=f"Demo Customer {i:02d}",
                        category="MSME" if i % 4 == 0 else "Retail",
                        status="Active",
                        contact_masked=f"+91-XXXXX-{1000 + i}",
                        is_demo=True,
                    )
                )
        db.flush()

        # 7. CBS Accounts (60 records) + Sample Transactions
        for i in range(1, 61):
            acc_id = f"ACC-CBS-{2000 + i}"
            cid = f"CUST-GJ-{1000 + i}"
            bid = BRANCHES[(i - 1) % len(BRANCHES)][0]
            balance = Decimal(str(450000 + (i * 125000) % 4500000))
            if not db.query(Account).filter(Account.id == acc_id).first():
                db.add(
                    Account(
                        id=acc_id,
                        source_record_id=f"CBS-REF-{2000 + i}",
                        customer_id=cid,
                        branch_id=bid,
                        source_id="cbs",
                        account_type="Loan Account" if i % 2 == 0 else "Cash Credit",
                        account_state="Active",
                        outstanding_balance=balance,
                        last_synced_at=CBS_TIME,
                        is_demo=True,
                    )
                )
                if i <= 30:
                    db.add(
                        BankingTransaction(
                            id=f"TXN-GJ-{3000 + i}",
                            account_id=acc_id,
                            branch_id=bid,
                            source_id="cbs",
                            txn_type="EMI_CREDIT" if i % 3 else "DISBURSEMENT",
                            amount=Decimal(str(25000 + i * 2500)),
                            reference_no=f"UTR-DEMO-{3000 + i}",
                            txn_date=CBS_TIME - timedelta(days=i % 15),
                            is_demo=True,
                        )
                    )
        db.flush()

        # 8. LMS Loan Applications (60 fictional records)
        # First 30 are Pending (with clear pending_days > 7 mix across Vadodara, Ahmedabad, Surat, etc.)
        # Next 30 are Sanctioned / Disbursed
        for i in range(1, 61):
            app_id = f"LN-2026-{100 + i}"
            cid = f"CUST-GJ-{1000 + i}"
            bid = BRANCHES[(i - 1) % len(BRANCHES)][0]
            ltype = LOAN_TYPES[(i - 1) % len(LOAN_TYPES)]
            req_amt = Decimal(str(400000 + (i % 12) * 350000))

            if i <= 30:
                status = PENDING_STATUSES[(i - 1) % len(PENDING_STATUSES)]
                pending_days = 1 + ((i * 3) % 16)  # 1..16 days
                app_date = TODAY - timedelta(days=pending_days)
                approval_date = None
                out_amt = req_amt
                note = f"Active pending item at {BRANCHES[(i - 1) % len(BRANCHES)][1]} (simulated)."
            else:
                status = "Sanctioned" if i % 2 == 0 else "Disbursed"
                pending_days = 0
                app_date = TODAY - timedelta(days=18 + (i % 10))
                approval_date = TODAY - timedelta(days=i % 5)
                out_amt = req_amt - (Decimal("25000") if status == "Disbursed" else Decimal("0"))
                note = f"{status} in LMS (simulated)."

            if not db.query(LoanApplication).filter(LoanApplication.id == app_id).first():
                db.add(
                    LoanApplication(
                        id=app_id,
                        source_record_id=f"LMS-APP-{100 + i}",
                        customer_id=cid,
                        branch_id=bid,
                        source_id="lms",
                        loan_type=ltype,
                        requested_amount=req_amt,
                        outstanding_amount=out_amt,
                        application_status=status,
                        application_date=app_date,
                        approval_date=approval_date,
                        pending_days=pending_days,
                        notes=note,
                        source_updated_at=NOW_REF - timedelta(minutes=i % 45),
                        is_demo=True,
                    )
                )
        db.flush()

        # 9. Independent MIS Snapshot (06:00 AM IST) with INTENTIONAL discrepancies:
        # - LN-2026-132 (Sanctioned in LMS) appears as "Pending Approval" in MIS (status/timing mismatch)
        # - LN-2026-134 (Sanctioned in LMS) appears as "Pending Documents" in MIS (status/timing mismatch)
        # - LN-2026-105 has different reported_outstanding (+₹3,50,000 value mismatch)
        # - LN-2026-198 exists in MIS snapshot ONLY (missing from active LMS queue)
        lms_rows = db.query(LoanApplication).all()
        for r in lms_rows:
            exists = (
                db.query(LoanApplicationSnapshot)
                .filter(
                    LoanApplicationSnapshot.source_id == "mis",
                    LoanApplicationSnapshot.snapshot_code == "MIS-DEC-2026-0600",
                    LoanApplicationSnapshot.application_id == r.id,
                )
                .first()
            )
            if exists:
                continue
            state = r.application_status
            out_val = r.outstanding_amount
            if r.id == "LN-2026-132":
                state = "Pending Approval"
            elif r.id == "LN-2026-134":
                state = "Pending Documents"
            elif r.id == "LN-2026-105":
                out_val = r.outstanding_amount + Decimal("350000")

            db.add(
                LoanApplicationSnapshot(
                    source_id="mis",
                    snapshot_code="MIS-DEC-2026-0600",
                    application_id=r.id,
                    branch_id=r.branch_id,
                    loan_type=r.loan_type,
                    loan_processing_state=state,
                    reported_amount=r.requested_amount,
                    reported_outstanding=out_val,
                    pending_days_reported=r.pending_days,
                    snapshot_at=MIS_TIME,
                    is_demo=True,
                )
            )

        # Extra record present in MIS snapshot ONLY (missing from LMS)
        if not (
            db.query(LoanApplicationSnapshot)
            .filter(
                LoanApplicationSnapshot.snapshot_code == "MIS-DEC-2026-0600",
                LoanApplicationSnapshot.application_id == "LN-2026-198",
            )
            .first()
        ):
            db.add(
                LoanApplicationSnapshot(
                    source_id="mis",
                    snapshot_code="MIS-DEC-2026-0600",
                    application_id="LN-2026-198",
                    branch_id="BR-GJ-01",
                    loan_type="Personal Loan",
                    loan_processing_state="Pending Verification",
                    reported_amount=Decimal("650000"),
                    reported_outstanding=Decimal("650000"),
                    pending_days_reported=6,
                    snapshot_at=MIS_TIME,
                    is_demo=True,
                )
            )

        # 10. Operational Reports & Saved Reports
        reports_data = [
            ("REP-GJ-01", "lms", "Weekly Pending Loan Applications — Gujarat", "Operations", "December 2026 (W4)", "Branch-wise breakdown of active pending loan applications.", NOW_REF, "mis-vs-lms"),
            ("REP-GJ-02", "cbs", "Branch Outstanding Balance Summary", "Portfolio", "December 2026", "Total outstanding balances and monthly disbursements across Gujarat.", CBS_TIME, "cbs-vs-mis"),
            ("REP-GJ-03", "mis", "MIS vs LMS Reconciliation Sheet", "Verification", "December 2026", "Record-level status comparison between morning MIS snapshot and LMS.", NOW_REF, "mis-vs-lms"),
        ]
        for rid, sid, title, cat, period, desc, gtime, dpair in reports_data:
            if not db.query(OperationalReport).filter(OperationalReport.id == rid).first():
                db.add(
                    OperationalReport(
                        id=rid,
                        source_id=sid,
                        title=title,
                        category=cat,
                        period_label=period,
                        description=desc,
                        generated_at=gtime,
                        summary_metrics={"region": "Gujarat Regional Operations"},
                        default_comparison_pair=dpair,
                        is_demo=True,
                    )
                )
                for bid, *_ in BRANCHES:
                    cnt = db.query(LoanApplication).filter(LoanApplication.branch_id == bid).count()
                    db.add(ReportRecord(report_id=rid, branch_id=bid, metric_name="loan_count", metric_value=Decimal(cnt), unit="count"))

        if not db.query(SavedReport).filter(SavedReport.id == "SAV-01").first():
            db.add(SavedReport(id="SAV-01", user_id="USR-DEMO-01", report_id="REP-GJ-01", label="Vadodara Weekly Pending"))

        # 11. Sync History
        if db.query(DataSyncHistory).count() == 0:
            db.add_all(
                [
                    DataSyncHistory(source_id="cbs", status="success", records_synced=60, message="CBS ledger snapshot synced.", synced_at=CBS_TIME),
                    DataSyncHistory(source_id="lms", status="success", records_synced=60, message="LMS application queue synced.", synced_at=NOW_REF),
                    DataSyncHistory(source_id="crm", status="partial", records_synced=60, message="Overnight CRM export delayed.", synced_at=CRM_TIME),
                    DataSyncHistory(source_id="mis", status="success", records_synced=61, message="MIS 06:00 AM IST snapshot generated.", synced_at=MIS_TIME),
                ]
            )

        db.commit()
        return {
            "branches": db.query(Branch).count(),
            "customers": db.query(Customer).count(),
            "accounts": db.query(Account).count(),
            "loan_applications": db.query(LoanApplication).count(),
            "mis_snapshots": db.query(LoanApplicationSnapshot).count(),
        }
    finally:
        if close_after:
            db.close()


if __name__ == "__main__":
    counts = seed_database()
    print("Seed completed (idempotent):", counts)
