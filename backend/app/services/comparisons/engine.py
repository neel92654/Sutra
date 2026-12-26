"""Deterministic record-level comparison & discrepancy engine.

- Never modifies source financial records.
- Never silently declares one conflicting source authoritative.
- Persists reproducible DiscrepancyGroup and DiscrepancyRecord entries.
"""

from __future__ import annotations

from decimal import Decimal
import uuid

from sqlalchemy.orm import Session

from app.models.models import (
    Branch,
    DiscrepancyGroup,
    DiscrepancyRecord,
    LoanApplication,
    LoanApplicationSnapshot,
)


def run_comparison(
    db: Session,
    dataset_pair: str = "mis-vs-lms",
    period_label: str = "December 2026",
    branch_id: str | None = None,
) -> DiscrepancyGroup:
    group_id = f"CMP-{dataset_pair.upper()}-{(branch_id or 'ALL').upper()}"

    existing = db.query(DiscrepancyGroup).filter(DiscrepancyGroup.id == group_id).first()
    if existing:
        db.delete(existing)
        db.flush()

    branches = {b.id: b.name for b in db.query(Branch).all()}
    lq = db.query(LoanApplication)
    mq = db.query(LoanApplicationSnapshot).filter(
        LoanApplicationSnapshot.snapshot_code == "MIS-DEC-2026-0600"
    )
    if branch_id:
        lq = lq.filter(LoanApplication.branch_id == branch_id)
        mq = mq.filter(LoanApplicationSnapshot.branch_id == branch_id)

    lms_map = {r.id: r for r in lq.all()}
    mis_map = {r.application_id: r for r in mq.all()}

    all_ids = sorted(set(lms_map.keys()) | set(mis_map.keys()))
    records: list[DiscrepancyRecord] = []
    matching = 0
    diffs = 0
    missing = 0

    for app_id in all_ids:
        lrec = lms_map.get(app_id)
        mrec = mis_map.get(app_id)

        if mrec and not lrec:
            missing += 1
            records.append(
                DiscrepancyRecord(
                    id=f"DISC-{uuid.uuid4().hex[:8].upper()}",
                    group_id=group_id,
                    record_id=app_id,
                    branch_id=mrec.branch_id,
                    field_name="record_presence",
                    category="missing",
                    source_a_name="MIS Snapshot (Demo)",
                    value_a=f"Included ({mrec.loan_processing_state})",
                    source_a_updated=mrec.snapshot_at.isoformat(),
                    source_b_name="LMS (Demo)",
                    value_b="Not found in active queue",
                    source_b_updated="2026-12-26T09:15:00+05:30",
                    investigation_status="open",
                    confirmed_finding=f"{app_id} is present in the MIS 06:00 AM IST snapshot ({branches.get(mrec.branch_id, mrec.branch_id)}) but absent from the active LMS extract.",
                    possible_explanations=[
                        "Application may have been withdrawn or archived after the MIS snapshot.",
                        "MIS report filter criteria may include paused items excluded by LMS.",
                    ],
                    missing_information=[
                        "Withdrawn/archived application register from LMS.",
                        "Exact filter definition used for the 06:00 AM IST MIS report.",
                    ],
                    evidence_refs=[{"source": "mis", "record_id": app_id}],
                )
            )
            continue

        if lrec and not mrec:
            missing += 1
            records.append(
                DiscrepancyRecord(
                    id=f"DISC-{uuid.uuid4().hex[:8].upper()}",
                    group_id=group_id,
                    record_id=app_id,
                    branch_id=lrec.branch_id,
                    field_name="record_presence",
                    category="missing",
                    source_a_name="MIS Snapshot (Demo)",
                    value_a="Not in snapshot",
                    source_a_updated="2026-12-26T06:00:00+05:30",
                    source_b_name="LMS (Demo)",
                    value_b=f"Included ({lrec.application_status})",
                    source_b_updated=lrec.source_updated_at.isoformat(),
                    investigation_status="open",
                    confirmed_finding=f"{app_id} exists in LMS but is absent from the morning MIS snapshot.",
                    possible_explanations=["Record may have been created after 06:00 AM IST."],
                    missing_information=["Application creation timestamp audit entry."],
                    evidence_refs=[{"source": "lms", "record_id": app_id}],
                )
            )
            continue

        assert lrec and mrec
        if dataset_pair == "cbs-vs-mis":
            if Decimal(lrec.outstanding_amount) != Decimal(mrec.reported_outstanding):
                diffs += 1
                diff_amt = abs(Decimal(mrec.reported_outstanding) - Decimal(lrec.outstanding_amount))
                records.append(
                    DiscrepancyRecord(
                        id=f"DISC-{uuid.uuid4().hex[:8].upper()}",
                        group_id=group_id,
                        record_id=app_id,
                        branch_id=lrec.branch_id,
                        field_name="outstanding_amount",
                        category="value_mismatch",
                        source_a_name="MIS Snapshot (Demo)",
                        value_a=f"₹{int(mrec.reported_outstanding):,}",
                        source_a_updated=mrec.snapshot_at.isoformat(),
                        source_b_name="Core Banking / LMS (Demo)",
                        value_b=f"₹{int(lrec.outstanding_amount):,}",
                        source_b_updated=lrec.source_updated_at.isoformat(),
                        investigation_status="open",
                        confirmed_finding=f"{app_id} differs by ₹{int(diff_amt):,} between MIS snapshot and Core Banking/LMS balance.",
                        possible_explanations=[
                            "Late-posted disbursement or reversal entry may have settled after the MIS snapshot.",
                        ],
                        missing_information=["End-of-day voucher listing for reconciliation."],
                        evidence_refs=[
                            {"source": "mis", "record_id": app_id},
                            {"source": "cbs", "record_id": app_id},
                        ],
                    )
                )
            else:
                matching += 1
        else:
            if lrec.application_status != mrec.loan_processing_state:
                diffs += 1
                records.append(
                    DiscrepancyRecord(
                        id=f"DISC-{uuid.uuid4().hex[:8].upper()}",
                        group_id=group_id,
                        record_id=app_id,
                        branch_id=lrec.branch_id,
                        field_name="application_status",
                        category="status_mismatch",
                        source_a_name="MIS Snapshot (Demo)",
                        value_a=mrec.loan_processing_state,
                        source_a_updated=mrec.snapshot_at.isoformat(),
                        source_b_name="LMS (Demo)",
                        value_b=lrec.application_status,
                        source_b_updated=lrec.source_updated_at.isoformat(),
                        investigation_status="open",
                        confirmed_finding=f"{app_id} reports '{mrec.loan_processing_state}' in MIS (06:00 AM IST) and '{lrec.application_status}' in LMS.",
                        possible_explanations=[
                            "Timing difference: the MIS snapshot was generated earlier than the latest LMS update.",
                        ],
                        missing_information=["Exact credit approval timestamp to confirm sequence."],
                        evidence_refs=[
                            {"source": "mis", "record_id": app_id},
                            {"source": "lms", "record_id": app_id},
                        ],
                    )
                )
            else:
                matching += 1

    group = DiscrepancyGroup(
        id=group_id,
        dataset_pair=dataset_pair,
        source_a_id="mis",
        source_b_id="cbs" if dataset_pair == "cbs-vs-mis" else "lms",
        period_label=period_label,
        total_compared=len(all_ids),
        matching_count=matching,
        diff_count=diffs,
        missing_count=missing,
        summary_text=(
            f"Compared {len(all_ids)} records ({dataset_pair}): "
            f"{matching} matching, {diffs} differing, {missing} missing. "
            "Neither source is automatically marked correct."
        ),
        records=records,
    )
    db.add(group)
    db.commit()
    db.refresh(group)
    return group
