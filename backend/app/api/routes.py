from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import get_db
from app.integrations.adapters import (
    DemoCBSAdapter,
    DemoCRMAdapter,
    DemoLMSAdapter,
    DemoMISAdapter,
)
from app.models.models import (
    Branch,
    Conversation,
    DataSource,
    DiscrepancyGroup,
    DiscrepancyRecord,
    FieldMapping,
    OperationalReport,
    QueryHistory,
    User,
)
from app.schemas.schemas import (
    ComparisonRequest,
    ConversationCreateRequest,
    ConversationMessageRequest,
    DiscrepancyStatusUpdate,
    QueryRequest,
    QueryResponse,
    ReportSummaryRequest,
)
from app.security.auth import (
    enforce_branch_scope,
    enforce_source_permission,
    get_current_user,
    write_audit_log,
)
from app.services.ai.groq_service import GroqAIService
from app.services.comparisons.engine import run_comparison
from app.services.queries.engine import deterministic_parse_plan, execute_query_plan
from app.services.reporting.engine import build_dashboard_overview

router = APIRouter(prefix="/api")


def _get_adapter(db: Session, source_id: str):
    mapping = {
        "cbs": DemoCBSAdapter,
        "lms": DemoLMSAdapter,
        "crm": DemoCRMAdapter,
        "mis": DemoMISAdapter,
    }
    cls = mapping.get(source_id)
    if not cls:
        raise HTTPException(status_code=404, detail=f"Unknown data source '{source_id}'.")
    return cls(db)


def _execute_question(
    question: str,
    db: Session,
    user: User,
    requested_branch_id: str | None = None,
    conversation: Conversation | None = None,
) -> QueryResponse:
    enforced_branch = enforce_branch_scope(user, requested_branch_id)
    prior_plan = conversation.last_query_plan if conversation else None

    groq = GroqAIService()
    ai_provider = "deterministic_fallback"
    ai_error: str | None = None

    plan, plan_err = groq.parse_query_plan(question, prior_plan=prior_plan)
    if plan is not None:
        ai_provider = "groq"
    else:
        ai_error = plan_err
        plan = deterministic_parse_plan(
            question, prior_plan=prior_plan, explicit_branch_id=enforced_branch
        )

    result = execute_query_plan(db, plan, enforced_branch_id=enforced_branch)

    # Generate grounded explanation via Groq when configured; otherwise deterministic summary
    explanation = result["explanation"]
    if groq.is_available:
        ai_text, exp_err = groq.explain_findings(
            task_context=f"Employee asked: {question}",
            calculated_facts={
                "headline": result["headline"],
                "summary_metrics": result["summary_metrics"],
                "record_count": len(result["records"]),
                "sample_record_ids": [r.get("id") or r.get("record_id") for r in result["records"][:5]],
            },
        )
        if ai_text:
            explanation = ai_text
            ai_provider = "groq"
        elif exp_err and not ai_error:
            ai_error = exp_err

    query_id = f"Q-{uuid.uuid4().hex[:10].upper()}"
    plan_dict = plan.model_dump(mode="json")

    if conversation is not None:
        conversation.last_query_plan = plan_dict
        db.add(conversation)

    hist = QueryHistory(
        id=query_id,
        user_id=user.id,
        conversation_id=conversation.id if conversation else None,
        question=question,
        query_plan=plan_dict,
        result_count=len(result["records"]),
        explanation=explanation,
        ai_provider=ai_provider,
        source_labels=[s["short_name"] for s in result["sources"]],
    )
    db.add(hist)
    db.commit()

    write_audit_log(
        db,
        user_id=user.id,
        action="query_executed",
        resource=query_id,
        details={"result_count": len(result["records"]), "ai_provider": ai_provider},
    )

    return QueryResponse(
        query_id=query_id,
        conversation_id=conversation.id if conversation else None,
        question=question,
        headline=result["headline"],
        explanation=explanation,
        ai_provider=ai_provider,
        ai_error=ai_error,
        query_plan=plan_dict,
        summary_metrics=result["summary_metrics"],
        records=result["records"],
        branch_breakdown=result["branch_breakdown"],
        sources=result["sources"],
        last_updated=result["last_updated"],
        follow_up_suggestions=result["follow_up_suggestions"],
        is_demo=True,
    )


@router.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "groq_configured": settings.is_groq_configured,
        "groq_model": settings.groq_model,
        "database_dialect": settings.database_url.split(":")[0],
        "timezone": settings.default_timezone,
        "is_demo": True,
    }


@router.get("/dashboard/overview")
def dashboard_overview(
    branch_id: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    enforced_branch = enforce_branch_scope(user, branch_id)
    return build_dashboard_overview(db, branch_id=enforced_branch)


@router.post("/queries", response_model=QueryResponse)
def submit_query(
    payload: QueryRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = None
    if payload.conversation_id:
        conversation = (
            db.query(Conversation)
            .filter(Conversation.id == payload.conversation_id, Conversation.user_id == user.id)
            .first()
        )
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    return _execute_question(
        question=payload.question,
        db=db,
        user=user,
        requested_branch_id=payload.branch_id,
        conversation=conversation,
    )


@router.get("/queries/history")
def list_query_history(
    limit: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(QueryHistory)
        .filter(QueryHistory.user_id == user.id)
        .order_by(QueryHistory.created_at.desc())
        .limit(limit)
        .all()
    )
    return {
        "items": [
            {
                "id": r.id,
                "conversation_id": r.conversation_id,
                "question": r.question,
                "result_count": r.result_count,
                "ai_provider": r.ai_provider,
                "source_labels": r.source_labels,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@router.get("/queries/{query_id}")
def get_query(
    query_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(QueryHistory)
        .filter(QueryHistory.id == query_id, QueryHistory.user_id == user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Query not found.")
    return {
        "id": row.id,
        "conversation_id": row.conversation_id,
        "question": row.question,
        "query_plan": row.query_plan,
        "result_count": row.result_count,
        "explanation": row.explanation,
        "ai_provider": row.ai_provider,
        "source_labels": row.source_labels,
    }


@router.post("/conversations", status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = Conversation(
        id=f"CONV-{uuid.uuid4().hex[:8].upper()}",
        user_id=user.id,
        title=payload.title,
        last_query_plan=None,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return {"id": conv.id, "title": conv.title, "user_id": conv.user_id}


@router.get("/conversations/{conversation_id}")
def get_conversation(
    conversation_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    msgs = (
        db.query(QueryHistory)
        .filter(QueryHistory.conversation_id == conv.id, QueryHistory.user_id == user.id)
        .order_by(QueryHistory.created_at.asc())
        .all()
    )
    return {
        "id": conv.id,
        "title": conv.title,
        "last_query_plan": conv.last_query_plan,
        "messages": [
            {
                "query_id": m.id,
                "question": m.question,
                "result_count": m.result_count,
                "explanation": m.explanation,
                "ai_provider": m.ai_provider,
            }
            for m in msgs
        ],
    }


@router.post("/conversations/{conversation_id}/messages", response_model=QueryResponse)
def post_conversation_message(
    conversation_id: str,
    payload: ConversationMessageRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return _execute_question(
        question=payload.question,
        db=db,
        user=user,
        requested_branch_id=payload.branch_id,
        conversation=conv,
    )


@router.get("/data-sources")
def list_data_sources(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.query(DataSource).all()
    allowed = set(user.role.allowed_source_codes or [])
    items = []
    for s in rows:
        if allowed and s.id not in allowed:
            continue
        adapter = _get_adapter(db, s.id)
        items.append(
            {
                "id": s.id,
                "code": s.code,
                "name": s.name,
                "short_name": s.short_name,
                "adapter_type": s.adapter_type,
                "connection_status": s.connection_status,
                "description": s.description,
                "sync_owner": s.sync_owner,
                "data_categories": s.data_categories,
                "last_sync_at": s.last_sync_at.isoformat() if s.last_sync_at else None,
                "sync_issue": s.sync_issue,
                "record_count": len(adapter.fetch_records(limit=200)),
                "is_simulated": s.is_simulated,
            }
        )
    return {"items": items}


@router.get("/data-sources/{source_id}")
def get_data_source(
    source_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    enforce_source_permission(user, source_id)
    adapter = _get_adapter(db, source_id)
    return {
        "freshness": adapter.check_freshness(),
        "field_metadata": adapter.get_field_metadata(),
        "sample_records": adapter.fetch_records(
            branch_id=enforce_branch_scope(user, None), limit=10
        ),
    }


@router.get("/semantic-mappings")
def list_semantic_mappings(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.query(FieldMapping).all()
    return {
        "items": [
            {
                "canonical_field": r.canonical_field,
                "source_id": r.source_id,
                "source_field": r.source_field,
                "data_type": r.data_type,
                "mapping_rule": r.mapping_rule,
                "is_exact_match": r.is_exact_match,
                "description": r.description,
            }
            for r in rows
        ]
    }


@router.post("/comparisons")
def create_comparison(
    payload: ComparisonRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    enforced_branch = enforce_branch_scope(user, payload.branch_id)
    group = run_comparison(
        db=db,
        dataset_pair=payload.dataset_pair,
        period_label=payload.period_label,
        branch_id=enforced_branch,
    )
    write_audit_log(
        db,
        user_id=user.id,
        action="comparison_run",
        resource=group.id,
        details={"dataset_pair": payload.dataset_pair, "branch_id": enforced_branch},
    )
    return _serialize_group(group, db)


@router.get("/comparisons/{comparison_id}")
def get_comparison(
    comparison_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group = db.query(DiscrepancyGroup).filter(DiscrepancyGroup.id == comparison_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Comparison not found.")
    return _serialize_group(group, db)


@router.get("/discrepancies")
def list_discrepancies(
    branch_id: str | None = Query(default=None),
    category: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    enforced_branch = enforce_branch_scope(user, branch_id)
    q = db.query(DiscrepancyRecord).filter(DiscrepancyRecord.category != "match")
    if enforced_branch:
        q = q.filter(DiscrepancyRecord.branch_id == enforced_branch)
    if category:
        q = q.filter(DiscrepancyRecord.category == category)
    rows = q.all()
    branches = {b.id: b.name for b in db.query(Branch).all()}
    return {
        "items": [_serialize_discrepancy(r, branches) for r in rows],
    }


@router.get("/discrepancies/{discrepancy_id}")
def get_discrepancy(
    discrepancy_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.query(DiscrepancyRecord).filter(DiscrepancyRecord.id == discrepancy_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Discrepancy not found.")
    enforce_branch_scope(user, row.branch_id)
    branches = {b.id: b.name for b in db.query(Branch).all()}
    return _serialize_discrepancy(row, branches)


@router.patch("/discrepancies/{discrepancy_id}")
def update_discrepancy_status(
    discrepancy_id: str,
    payload: DiscrepancyStatusUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.query(DiscrepancyRecord).filter(DiscrepancyRecord.id == discrepancy_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Discrepancy not found.")
    enforce_branch_scope(user, row.branch_id)
    row.investigation_status = payload.investigation_status
    db.commit()
    db.refresh(row)
    write_audit_log(
        db,
        user_id=user.id,
        action="discrepancy_status_updated",
        resource=row.id,
        details={"status": payload.investigation_status},
    )
    branches = {b.id: b.name for b in db.query(Branch).all()}
    return _serialize_discrepancy(row, branches)


@router.get("/reports")
def list_reports(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.query(OperationalReport).all()
    return {
        "items": [
            {
                "id": r.id,
                "source_id": r.source_id,
                "title": r.title,
                "category": r.category,
                "period_label": r.period_label,
                "description": r.description,
                "generated_at": r.generated_at.isoformat(),
                "default_comparison_pair": r.default_comparison_pair,
                "is_demo": r.is_demo,
            }
            for r in rows
        ]
    }


@router.post("/reports/summaries")
def generate_report_summary(
    payload: ReportSummaryRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    enforced_branch = enforce_branch_scope(user, payload.branch_id)
    overview = build_dashboard_overview(db, branch_id=enforced_branch)
    metrics = overview["metrics"]
    deterministic_summary = (
        f"{overview['region']} has {metrics['pending_applications']} pending loan applications, "
        f"of which {metrics['pending_over_7_days']} have been pending for more than 7 days. "
        f"Total outstanding stands at {metrics['total_outstanding_formatted']}."
    )
    groq = GroqAIService()
    ai_provider = "deterministic_fallback"
    ai_error: str | None = None
    summary_text = deterministic_summary

    if groq.is_available:
        ai_text, err = groq.explain_findings(
            task_context="Summarise this operational report for a bank manager.",
            calculated_facts=metrics,
        )
        if ai_text:
            summary_text = ai_text
            ai_provider = "groq"
        else:
            ai_error = err

    return {
        "summary": summary_text,
        "ai_provider": ai_provider,
        "ai_error": ai_error,
        "metrics": metrics,
        "is_demo": True,
    }


@router.get("/reports/{report_id}")
def get_report(
    report_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    r = db.query(OperationalReport).filter(OperationalReport.id == report_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found.")
    return {
        "id": r.id,
        "source_id": r.source_id,
        "title": r.title,
        "category": r.category,
        "period_label": r.period_label,
        "description": r.description,
        "generated_at": r.generated_at.isoformat(),
        "summary_metrics": r.summary_metrics,
        "default_comparison_pair": r.default_comparison_pair,
        "is_demo": r.is_demo,
    }


def _serialize_discrepancy(r: DiscrepancyRecord, branches: dict[str, str]) -> dict[str, Any]:
    return {
        "id": r.id,
        "group_id": r.group_id,
        "record_id": r.record_id,
        "branch_id": r.branch_id,
        "branch_name": branches.get(r.branch_id, r.branch_id),
        "field_name": r.field_name,
        "category": r.category,
        "source_a_name": r.source_a_name,
        "value_a": r.value_a,
        "source_a_updated": r.source_a_updated,
        "source_b_name": r.source_b_name,
        "value_b": r.value_b,
        "source_b_updated": r.source_b_updated,
        "investigation_status": r.investigation_status,
        "confirmed_finding": r.confirmed_finding,
        "possible_explanations": r.possible_explanations,
        "missing_information": r.missing_information,
        "evidence_refs": r.evidence_refs,
    }


def _serialize_group(group: DiscrepancyGroup, db: Session) -> dict[str, Any]:
    branches = {b.id: b.name for b in db.query(Branch).all()}
    return {
        "id": group.id,
        "dataset_pair": group.dataset_pair,
        "source_a_id": group.source_a_id,
        "source_b_id": group.source_b_id,
        "period_label": group.period_label,
        "total_compared": group.total_compared,
        "matching_count": group.matching_count,
        "diff_count": group.diff_count,
        "missing_count": group.missing_count,
        "summary_text": group.summary_text,
        "records": [_serialize_discrepancy(r, branches) for r in group.records],
        "is_demo": True,
    }
