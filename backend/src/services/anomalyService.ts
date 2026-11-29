import { AlertSeverity, Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { emitSessionEvent, emitTerminalLog } from '../lib/socket';

export interface SubmissionAnalysisInput {
  sessionId: string;
  studentId: string;
  studentUsn: string;
  deviceFingerprint: string;
  ipAddress: string;
  subnetPrefix: string;
  secondsSinceCodeIssued: number;
  hasEntryBarcode: boolean;
  barcodeRequired: boolean;
  networkVerified: boolean;
  deviceVerified: boolean;
  sharedDeviceStudentCount: number;
  sameIpSubmissionsInSession: number;
  entryLogSubnetMismatch: boolean;
  priorConfirmedIncidentsInSubject: number;
}

export interface AnomalyEvaluationResult {
  riskScore: number;
  severity: AlertSeverity;
  reasons: string[];
  alertType: string;
  mlSource: 'FASTAPI_SKLEARN' | 'RULES_ENGINE';
  flagged: boolean;
}

function runDeterministicFallback(input: SubmissionAnalysisInput): AnomalyEvaluationResult {
  let score = 0.04;
  const reasons: string[] = [];
  let alertType = 'NORMAL_SUBMISSION';

  if (input.sharedDeviceStudentCount > 1) {
    score += 0.48;
    alertType = 'SHARED_DEVICE_DETECTED';
    reasons.push(
      `Device fingerprint is linked to ${input.sharedDeviceStudentCount} distinct student accounts`
    );
  }

  if (!input.deviceVerified) {
    score += 0.24;
    if (alertType === 'NORMAL_SUBMISSION') alertType = 'UNREGISTERED_DEVICE';
    reasons.push('Submission originated from an unregistered or unapproved device');
  }

  if (input.sameIpSubmissionsInSession >= 3) {
    score += 0.25;
    if (alertType === 'NORMAL_SUBMISSION') alertType = 'BURST_SUBMISSION_PATTERN';
    reasons.push(
      `${input.sameIpSubmissionsInSession} submissions detected from identical IP address in this session`
    );
  }

  if (input.entryLogSubnetMismatch) {
    score += 0.22;
    if (alertType === 'NORMAL_SUBMISSION') alertType = 'NETWORK_SUBNET_SHIFT';
    reasons.push('Network subnet changed unexpectedly between classroom entry check and code submission');
  }

  if (input.barcodeRequired && !input.hasEntryBarcode) {
    score += 0.2;
    if (alertType === 'NORMAL_SUBMISSION') alertType = 'MISSING_ENTRY_EVIDENCE';
    reasons.push('No classroom entry barcode/QR verification recorded prior to code submission');
  }

  if (!input.networkVerified) {
    score += 0.14;
    reasons.push('Request IP is outside configured authorized campus Wi-Fi subnets');
  }

  if (input.secondsSinceCodeIssued < 1.5) {
    score += 0.18;
    if (alertType === 'NORMAL_SUBMISSION') alertType = 'ABNORMAL_RESPONSE_LATENCY';
    reasons.push(`Code submitted ${input.secondsSinceCodeIssued.toFixed(1)}s after generation (automated relay pattern)`);
  }

  if (input.priorConfirmedIncidentsInSubject > 0) {
    score += 0.15;
    reasons.push(
      `Student has ${input.priorConfirmedIncidentsInSubject} prior confirmed integrity incident(s) in this subject`
    );
  }

  const clamped = Math.min(0.99, Number(score.toFixed(2)));
  let severity: AlertSeverity = AlertSeverity.LOW;
  if (clamped >= 0.75) severity = AlertSeverity.CRITICAL;
  else if (clamped >= 0.55) severity = AlertSeverity.HIGH;
  else if (clamped >= 0.35) severity = AlertSeverity.MEDIUM;

  return {
    riskScore: clamped,
    severity,
    reasons,
    alertType,
    mlSource: 'RULES_ENGINE',
    flagged: clamped >= 0.35 && reasons.length > 0,
  };
}

export async function evaluateSubmissionAnomaly(
  input: SubmissionAnalysisInput
): Promise<AnomalyEvaluationResult> {
  // Always compute deterministic baseline first so fallback is instantaneous
  const fallback = runDeterministicFallback(input);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${env.ML_SERVICE_URL}/analyze-submission`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const mlData = (await res.json()) as {
        risk_score: number;
        flagged: boolean;
        severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
        reasons: string[];
        alert_type: string;
      };

      // Merge ML score with deterministic explainability
      const mergedScore = Math.min(0.99, Number(Math.max(mlData.risk_score, fallback.riskScore).toFixed(2)));
      const mergedReasons = [...new Set([...mlData.reasons, ...fallback.reasons])];
      const severityMap: Record<string, AlertSeverity> = {
        LOW: AlertSeverity.LOW,
        MEDIUM: AlertSeverity.MEDIUM,
        HIGH: AlertSeverity.HIGH,
        CRITICAL: AlertSeverity.CRITICAL,
      };

      return {
        riskScore: mergedScore,
        severity: severityMap[mlData.severity] ?? fallback.severity,
        reasons: mergedReasons,
        alertType: mlData.alert_type || fallback.alertType,
        mlSource: 'FASTAPI_SKLEARN',
        flagged: mlData.flagged || fallback.flagged,
      };
    }
  } catch {
    // ML microservice optional — cleanly fall back to deterministic rules engine
  }

  return fallback;
}

export async function persistProxyAlertIfFlagged(
  input: SubmissionAnalysisInput,
  evaluation: AnomalyEvaluationResult
) {
  if (!evaluation.flagged) return null;

  const alert = await prisma.proxyAlert.create({
    data: {
      sessionId: input.sessionId,
      studentId: input.studentId,
      alertType: evaluation.alertType,
      severity: evaluation.severity,
      confidenceScore: evaluation.riskScore,
      title: `${evaluation.alertType.replace(/_/g, ' ')} (${input.studentUsn})`,
      explanation: evaluation.reasons.join(' | '),
      evidence: {
        ipAddress: input.ipAddress,
        subnetPrefix: input.subnetPrefix,
        sharedDeviceStudentCount: input.sharedDeviceStudentCount,
        sameIpSubmissionsInSession: input.sameIpSubmissionsInSession,
        hasEntryBarcode: input.hasEntryBarcode,
        deviceVerified: input.deviceVerified,
        networkVerified: input.networkVerified,
        secondsSinceCodeIssued: input.secondsSinceCodeIssued,
      } as Prisma.InputJsonValue,
      mlSource: evaluation.mlSource,
    },
  });

  emitSessionEvent(input.sessionId, 'alert:proxy_created', alert);
  emitTerminalLog({
    level: 'ALERT',
    source: evaluation.mlSource,
    message: `Anomaly flagged for ${input.studentUsn} (score ${(evaluation.riskScore * 100).toFixed(0)}%): ${evaluation.reasons[0]}`,
  });

  return alert;
}
