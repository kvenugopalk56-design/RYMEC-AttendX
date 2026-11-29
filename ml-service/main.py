"""
RYMEC AttendX — Explainable AI/ML Attendance Anomaly & Trend Service
Uses Scikit-learn IsolationForest for unsupervised submission anomaly scoring
combined with explainable feature attribution. Never auto-rejects attendance.
"""

from typing import List, Optional
import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel
from sklearn.ensemble import IsolationForest

app = FastAPI(
    title="RYMEC AttendX ML Analytics Service",
    version="1.0.0",
    description="Explainable anomaly detection & early low-attendance risk insights",
)


def _train_baseline_isolation_forest() -> IsolationForest:
    """
    Trains an IsolationForest baseline on synthetic legitimate classroom submission vectors:
    [shared_device_count, same_ip_count, network_ok, device_ok, barcode_ok,
     subnet_mismatch, seconds_since_issued, prior_incidents]
    """
    rng = np.random.default_rng(42)
    n_samples = 400
    normal_data = np.column_stack(
        [
            np.ones(n_samples),                           # shared_device_count == 1
            rng.integers(1, 3, size=n_samples),           # same_ip_count 1..2
            np.ones(n_samples),                           # network_ok == 1
            np.ones(n_samples),                           # device_ok == 1
            rng.choice([0, 1], size=n_samples, p=[0.1, 0.9]),  # barcode_ok
            np.zeros(n_samples),                          # subnet_mismatch == 0
            rng.uniform(4.0, 85.0, size=n_samples),       # seconds_since_issued
            np.zeros(n_samples),                          # prior_incidents == 0
        ]
    )
    model = IsolationForest(contamination=0.05, random_state=42)
    model.fit(normal_data)
    return model


MODEL = _train_baseline_isolation_forest()


class SubmissionPayload(BaseModel):
    sessionId: str
    studentId: str
    studentUsn: str
    deviceFingerprint: str
    ipAddress: str
    subnetPrefix: str
    secondsSinceCodeIssued: float
    hasEntryBarcode: bool
    barcodeRequired: bool
    networkVerified: bool
    deviceVerified: bool
    sharedDeviceStudentCount: int
    sameIpSubmissionsInSession: int
    entryLogSubnetMismatch: bool
    priorConfirmedIncidentsInSubject: int


class TrendPayload(BaseModel):
    overall_pct: float
    low_attendance_students: List[dict]
    subject_analytics: List[dict]
    trend: List[dict]
    confirmed_incidents: int
    open_alerts: int


@app.get("/health")
def health():
    return {"status": "ok", "model": "IsolationForest(n_estimators=100)"}


@app.post("/analyze-submission")
def analyze_submission(payload: SubmissionPayload):
    vec = np.array(
        [
            [
                float(payload.sharedDeviceStudentCount),
                float(payload.sameIpSubmissionsInSession),
                1.0 if payload.networkVerified else 0.0,
                1.0 if payload.deviceVerified else 0.0,
                1.0 if payload.hasEntryBarcode else 0.0,
                1.0 if payload.entryLogSubnetMismatch else 0.0,
                float(payload.secondsSinceCodeIssued),
                float(payload.priorConfirmedIncidentsInSubject),
            ]
        ]
    )

    # IsolationForest raw decision_function: negative => anomalous, positive => normal
    decision = float(MODEL.decision_function(vec)[0])
    # Map decision into [0.02, 0.98] anomaly probability
    ml_risk = float(np.clip(0.5 - decision * 1.4, 0.02, 0.98))

    reasons: List[str] = []
    alert_type = "NORMAL_SUBMISSION"

    if payload.sharedDeviceStudentCount > 1:
        ml_risk = max(ml_risk, 0.78)
        alert_type = "SHARED_DEVICE_DETECTED"
        reasons.append(
            f"Shared device fingerprint across {payload.sharedDeviceStudentCount} student accounts"
        )
    if not payload.deviceVerified:
        ml_risk = max(ml_risk, 0.52)
        if alert_type == "NORMAL_SUBMISSION":
            alert_type = "UNREGISTERED_DEVICE"
        reasons.append("Unregistered or pending-approval device used for submission")
    if payload.sameIpSubmissionsInSession >= 3:
        ml_risk = max(ml_risk, 0.65)
        if alert_type == "NORMAL_SUBMISSION":
            alert_type = "BURST_SUBMISSION_PATTERN"
        reasons.append(
            f"Multiple ({payload.sameIpSubmissionsInSession}) submissions originated from same IP"
        )
    if payload.entryLogSubnetMismatch:
        ml_risk = max(ml_risk, 0.58)
        if alert_type == "NORMAL_SUBMISSION":
            alert_type = "NETWORK_SUBNET_SHIFT"
        reasons.append("Network subnet shifted between entry check-in and code submission")
    if payload.barcodeRequired and not payload.hasEntryBarcode:
        ml_risk = max(ml_risk, 0.48)
        if alert_type == "NORMAL_SUBMISSION":
            alert_type = "MISSING_ENTRY_EVIDENCE"
        reasons.append("Classroom ID barcode verification missing")
    if payload.secondsSinceCodeIssued < 1.5:
        ml_risk = max(ml_risk, 0.55)
        if alert_type == "NORMAL_SUBMISSION":
            alert_type = "ABNORMAL_RESPONSE_LATENCY"
        reasons.append(
            f"Extremely fast response ({payload.secondsSinceCodeIssued:.1f}s) suggests relay"
        )
    if payload.priorConfirmedIncidentsInSubject > 0:
        ml_risk = min(0.99, ml_risk + 0.12)
        reasons.append(
            f"{payload.priorConfirmedIncidentsInSubject} prior confirmed incident(s) in this subject"
        )

    severity = "LOW"
    if ml_risk >= 0.75:
        severity = "CRITICAL"
    elif ml_risk >= 0.55:
        severity = "HIGH"
    elif ml_risk >= 0.35:
        severity = "MEDIUM"

    return {
        "risk_score": round(ml_risk, 2),
        "flagged": bool(ml_risk >= 0.35 and len(reasons) > 0),
        "severity": severity,
        "reasons": reasons,
        "alert_type": alert_type,
        "model": "scikit-learn-isolation-forest",
    }


@app.post("/analyze-trends")
def analyze_trends(payload: TrendPayload):
    insights = []

    if len(payload.low_attendance_students) > 0:
        lowest = payload.low_attendance_students[0]
        insights.append(
            {
                "title": "ML Early Low-Attendance Warning",
                "severity": "HIGH",
                "explanation": (
                    f"{len(payload.low_attendance_students)} student(s) projected below 75% threshold. "
                    f"Lowest: {lowest.get('usn')} ({lowest.get('percentage')}%)."
                ),
                "metric": f"{len(payload.low_attendance_students)} at-risk",
            }
        )

    # Simple linear slope on daily trend
    if len(payload.trend) >= 3:
        rates = np.array([float(p.get("rate", 0)) for p in payload.trend])
        x = np.arange(len(rates))
        slope = float(np.polyfit(x, rates, 1)[0])
        if slope < -1.0:
            insights.append(
                {
                    "title": "Downward Attendance Trajectory Detected",
                    "severity": "MEDIUM",
                    "explanation": f"Linear regression slope shows {slope:.1f}% attendance drift per session.",
                    "metric": f"{slope:.1f}%/session",
                }
            )
        else:
            insights.append(
                {
                    "title": "Stable Attendance Velocity",
                    "severity": "LOW",
                    "explanation": f"Session trend slope is {slope:+.1f}%/session across {len(rates)} recent classes.",
                    "metric": f"{slope:+.1f}%/session",
                }
            )

    if payload.confirmed_incidents > 0 or payload.open_alerts > 0:
        insights.append(
            {
                "title": "Integrity & Proxy Cluster Summary",
                "severity": "HIGH" if payload.confirmed_incidents > 0 else "MEDIUM",
                "explanation": (
                    f"{payload.confirmed_incidents} confirmed proxy incident(s) and "
                    f"{payload.open_alerts} open anomaly flag(s) identified for faculty review."
                ),
                "metric": f"{payload.confirmed_incidents + payload.open_alerts} flags",
            }
        )

    return {
        "source": "FASTAPI_SKLEARN",
        "summary": "Scikit-learn IsolationForest & linear trend diagnostics active.",
        "insights": insights,
    }
