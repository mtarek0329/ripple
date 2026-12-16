import type { ConfigScoring, SeverityBand } from '../api/types';

/**
 * Band thresholds are exclusive upper bounds: LOW < low, MEDIUM < medium, HIGH < high,
 * and anything at or above `high` is CRITICAL (`critical` mirrors `high`).
 */
export function getSeverityBand(total: number, bands: ConfigScoring['severityBands']): SeverityBand {
  if (total < bands.low) return 'LOW';
  if (total < bands.medium) return 'MEDIUM';
  if (total < bands.high) return 'HIGH';
  return 'CRITICAL';
}

export const bandVariant = (band: SeverityBand) => band.toLowerCase() as 'low' | 'medium' | 'high' | 'critical';
