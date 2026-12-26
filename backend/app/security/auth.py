from typing import Any

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.models import AuditLog, User


DEFAULT_DEMO_USER_ID = "USR-DEMO-01"


def get_current_user(
    x_demo_user_id: str | None = Header(default=None, alias="X-Demo-User-Id"),
    db: Session = Depends(get_db),
) -> User:
    """Resolve authenticated demo user (supports role/branch permission tests via header)."""
    target_id = (x_demo_user_id or DEFAULT_DEMO_USER_ID).strip()
    user = db.query(User).filter(User.id == target_id, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Active user not found or unauthorised.",
        )
    return user


def enforce_branch_scope(user: User, requested_branch_id: str | None) -> str | None:
    """Ensure a branch-scoped user cannot read records outside their authorised branch."""
    if user.role.can_view_all_branches:
        return requested_branch_id if requested_branch_id not in (None, "", "all") else None

    if not user.branch_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User has no authorised branch assignment.",
        )

    if requested_branch_id and requested_branch_id not in ("all", user.branch_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You are not authorised to access records for branch '{requested_branch_id}'.",
        )
    return user.branch_id


def enforce_source_permission(user: User, source_id: str) -> None:
    allowed = set(user.role.allowed_source_codes or [])
    if allowed and source_id not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You are not authorised to access data source '{source_id}'.",
        )


def write_audit_log(
    db: Session,
    user_id: str | None,
    action: str,
    resource: str,
    details: dict[str, Any] | None = None,
) -> None:
    log = AuditLog(
        user_id=user_id,
        action=action,
        resource=resource,
        details=details or {},
    )
    db.add(log)
    db.commit()
