"""Groq AI Service — natural-language understanding & grounded explanations.

Security rules:
- API key is read exclusively from backend environment (`GROQ_API_KEY`).
- Never logs API keys or sensitive customer information.
- Never generates or executes SQL.
- Always degrades gracefully when Groq is unconfigured, times out, or errors.
"""

from __future__ import annotations

import json
import logging
from typing import Any

from groq import Groq
from pydantic import ValidationError

from app.core.config import settings
from app.schemas.schemas import QueryPlan

logger = logging.getLogger("sutra.ai.groq")

QUERY_PLAN_SYSTEM_PROMPT = """You are Sutra's query-understanding assistant for Indian banking operations (Gujarat Regional Operations, demo data).
Convert the employee's plain-language question into a strict JSON object matching this schema.
DO NOT write SQL. DO NOT invent records or numbers.

Allowed intents: search_records, count_summary, branch_comparison, compare_sources, discrepancy_summary, report_summary
Allowed entities: loan_applications, accounts, branches, discrepancies, reports
Allowed source_systems: cbs, lms, crm, mis
Allowed sort_by: pending_days, requested_amount, application_date, id
Allowed sort_order: asc, desc
Known Gujarat cities: Ahmedabad, Vadodara, Surat, Rajkot, Gandhinagar, Anand, Bhavnagar.

Return ONLY valid JSON:
{
  "intent": "...",
  "entity": "...",
  "filters": {
    "city": string|null,
    "status": string|null,
    "loan_type": string|null,
    "pending_days_gt": integer|null,
    "sort_by": "pending_days",
    "sort_order": "desc",
    "dataset_pair": "mis-vs-lms"|"cbs-vs-mis"|null,
    "search_text": string|null
  },
  "requested_output": "records_and_summary"|"summary_only"|"comparison",
  "source_systems": ["lms"],
  "clarification_needed": string|null
}"""

EXPLANATION_SYSTEM_PROMPT = """You are Sutra's concise financial explanation assistant.
Explain the provided BACKEND-CALCULATED facts in 2-3 clear sentences for a non-technical Indian bank employee.
Rules:
- Use ONLY numbers, names, dates, and statuses present in the provided JSON facts.
- NEVER invent figures, records, or conclusions.
- For discrepancies, clearly distinguish confirmed facts from possible timing/filter explanations and state that human verification is required.
- Use Indian rupee notation (₹) when citing amounts already provided."""


class GroqAIService:
    def __init__(self, api_key: str | None = None, model: str | None = None):
        self.api_key = (api_key if api_key is not None else settings.groq_api_key).strip()
        self.model = (model if model is not None else settings.groq_model).strip()
        self.timeout = settings.groq_timeout_seconds

    @property
    def is_available(self) -> bool:
        return bool(self.api_key) and self.api_key != "your_groq_api_key"

    def _client(self) -> Groq:
        return Groq(api_key=self.api_key, timeout=self.timeout)

    def parse_query_plan(
        self, question: str, prior_plan: dict[str, Any] | None = None
    ) -> tuple[QueryPlan | None, str | None]:
        """Use Groq to produce a validated QueryPlan. Returns (plan, error_message)."""
        if not self.is_available:
            return None, "Groq API key is not configured. Using deterministic query interpretation."

        user_payload = f"Question: {question}"
        if prior_plan:
            user_payload = (
                f"Previous query plan context (for follow-up merging if applicable): "
                f"{json.dumps(prior_plan)}\nFollow-up question: {question}"
            )

        try:
            completion = self._client().chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": QUERY_PLAN_SYSTEM_PROMPT},
                    {"role": "user", "content": user_payload},
                ],
                temperature=0.0,
                max_tokens=400,
                response_format={"type": "json_object"},
            )
            content = completion.choices[0].message.content or "{}"
            parsed = json.loads(content)
            plan = QueryPlan.model_validate(parsed)
            return plan, None
        except (ValidationError, json.JSONDecodeError) as exc:
            logger.warning("Groq returned invalid query plan schema: %s", type(exc).__name__)
            return None, "AI returned an invalid query plan format. Using deterministic search instead."
        except Exception as exc:
            logger.warning("Groq query-plan request failed: %s", type(exc).__name__)
            return None, "Groq AI is temporarily unavailable. Deterministic search was used."

    def explain_findings(
        self, task_context: str, calculated_facts: dict[str, Any]
    ) -> tuple[str | None, str | None]:
        """Use Groq to generate a grounded plain-language explanation from verified facts."""
        if not self.is_available:
            return None, "Groq API key is not configured."

        try:
            completion = self._client().chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": EXPLANATION_SYSTEM_PROMPT},
                    {
                        "role": "user",
                        "content": (
                            f"Context: {task_context}\n"
                            f"Verified backend facts JSON:\n{json.dumps(calculated_facts, default=str)}"
                        ),
                    },
                ],
                temperature=0.1,
                max_tokens=220,
            )
            text = (completion.choices[0].message.content or "").strip()
            return (text or None), None
        except Exception as exc:
            logger.warning("Groq explanation request failed: %s", type(exc).__name__)
            return None, "Groq AI explanation is unavailable; showing deterministic summary."
