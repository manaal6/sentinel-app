from __future__ import annotations

import csv
import io

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Event, User
from ..schemas import TestResultRow, TestResultsSummary

router = APIRouter(prefix="/api/v1/test-results", tags=["test-results"])


def _is_correct(result: str, expected: str) -> bool:
    return result.upper() == expected.upper()


def _summarise(events: list[Event]) -> TestResultsSummary:
    total = len(events)
    rows: list[TestResultRow] = []
    correct = false_accepts = false_rejects = 0
    latencies: list[int] = []

    for e in events:
        expected = (e.expected_label or "").upper()
        is_correct = bool(expected) and _is_correct(e.result, expected)
        if expected:
            if is_correct:
                correct += 1
            if e.result.upper() == "KNOWN" and expected != "KNOWN":
                false_accepts += 1
            if expected == "KNOWN" and e.result.upper() != "KNOWN":
                false_rejects += 1
            if e.latency_ms is not None:
                latencies.append(e.latency_ms)
        rows.append(
            TestResultRow(
                id=e.id,
                created_at=e.created_at,
                result=e.result,
                name=e.name,
                expected_label=e.expected_label,
                correct=is_correct if expected else None,
                latency_ms=e.latency_ms,
            )
        )

    accuracy = round(correct / total * 100.0, 1) if total else 0.0
    avg_latency = round(sum(latencies) / len(latencies), 1) if latencies else 0.0
    return TestResultsSummary(
        total=total,
        labelled=total,
        correct=correct,
        accuracy=accuracy,
        false_accepts=false_accepts,
        false_rejects=false_rejects,
        avg_latency_ms=avg_latency,
        rows=rows,
    )


def _labelled_query(db: Session):
    return db.query(Event).filter(Event.expected_label.isnot(None))


@router.get("", response_model=TestResultsSummary)
def test_results(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    limit: int = Query(500, ge=1, le=5000),
) -> TestResultsSummary:
    query = _labelled_query(db).order_by(Event.created_at.desc(), Event.id.desc())
    events = query.limit(limit).all()
    return _summarise(events)


@router.get("/export.csv")
def export_test_results(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> StreamingResponse:
    events = _labelled_query(db).order_by(Event.created_at.asc()).limit(50000).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["id", "created_at", "result", "name", "expected_label", "correct", "latency_ms"]
    )
    for e in events:
        expected = (e.expected_label or "").upper()
        writer.writerow(
            [
                e.id,
                e.created_at.isoformat(),
                e.result,
                e.name or "",
                e.expected_label or "",
                "yes" if expected and _is_correct(e.result, expected) else "no",
                "" if e.latency_ms is None else e.latency_ms,
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="sentinel-test-results.csv"'},
    )
