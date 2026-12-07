const EARTH_RADIUS_METERS = 6371000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calculates great-circle distance in metres between two WGS84 coordinates using the Haversine formula.
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_METERS * c).toFixed(2));
}

export interface GpsSpoofingAssessment {
  indicators: string[];
  suspicious: boolean;
}

/**
 * Evaluates lightweight server-side spoofing indicators without punishing genuine unreliable signals.
 */
export function evaluateGpsSpoofingIndicators(params: {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestampMs?: number;
  nowMs?: number;
}): GpsSpoofingAssessment {
  const indicators: string[] = [];
  const nowMs = params.nowMs ?? Date.now();

  if (params.accuracy <= 0 || params.accuracy < 0.5) {
    indicators.push('UNREALISTIC_ZERO_ACCURACY');
  }
  if (Number.isInteger(params.latitude) && Number.isInteger(params.longitude)) {
    indicators.push('EXACT_INTEGER_COORDINATES');
  }
  if (params.timestampMs !== undefined) {
    const ageMs = nowMs - params.timestampMs;
    if (ageMs > 120_000) {
      indicators.push('STALE_LOCATION_TIMESTAMP');
    } else if (ageMs < -30_000) {
      indicators.push('FUTURE_LOCATION_TIMESTAMP');
    }
  }

  return {
    indicators,
    suspicious: indicators.length > 0,
  };
}
