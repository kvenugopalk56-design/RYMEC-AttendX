from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_shared_device_anomaly():
    res = client.post(
        "/analyze-submission",
        json={
            "sessionId": "s1",
            "studentId": "st1",
            "studentUsn": "3VC24CS002",
            "deviceFingerprint": "shared-fp",
            "ipAddress": "10.20.4.22",
            "subnetPrefix": "10.20.4",
            "secondsSinceCodeIssued": 12.0,
            "hasEntryBarcode": True,
            "barcodeRequired": False,
            "networkVerified": True,
            "deviceVerified": False,
            "sharedDeviceStudentCount": 2,
            "sameIpSubmissionsInSession": 1,
            "entryLogSubnetMismatch": False,
            "priorConfirmedIncidentsInSubject": 0,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["flagged"] is True
    assert data["risk_score"] >= 0.75
    assert len(data["reasons"]) >= 1
