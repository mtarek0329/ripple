import { describe, it, expect } from 'vitest';

import { getSeverityBand } from '../lib/severity';

// Thresholds are exclusive upper bounds; `critical` mirrors `high`.
const DEFAULT_BANDS = { low: 25, medium: 100, high: 300, critical: 300 };

describe('severity band helper', () => {
  it('returns LOW for severity below low threshold', () => {
    expect(getSeverityBand(10, DEFAULT_BANDS)).toBe('LOW');
    expect(getSeverityBand(24, DEFAULT_BANDS)).toBe('LOW');
    expect(getSeverityBand(0, DEFAULT_BANDS)).toBe('LOW');
  });

  it('returns MEDIUM for severity between low and high thresholds', () => {
    expect(getSeverityBand(25, DEFAULT_BANDS)).toBe('MEDIUM');
    expect(getSeverityBand(50, DEFAULT_BANDS)).toBe('MEDIUM');
    expect(getSeverityBand(98, DEFAULT_BANDS)).toBe('MEDIUM');
    expect(getSeverityBand(99, DEFAULT_BANDS)).toBe('MEDIUM');
  });

  it('returns HIGH for severity between medium and critical thresholds', () => {
    expect(getSeverityBand(100, DEFAULT_BANDS)).toBe('HIGH');
    expect(getSeverityBand(214.5, DEFAULT_BANDS)).toBe('HIGH');
    expect(getSeverityBand(298, DEFAULT_BANDS)).toBe('HIGH');
    expect(getSeverityBand(299, DEFAULT_BANDS)).toBe('HIGH');
  });

  it('returns CRITICAL for severity at or above critical threshold', () => {
    expect(getSeverityBand(300, DEFAULT_BANDS)).toBe('CRITICAL');
    expect(getSeverityBand(500, DEFAULT_BANDS)).toBe('CRITICAL');
  });

  it('uses custom band thresholds', () => {
    const custom = { low: 10, medium: 50, high: 100, critical: 200 };
    expect(getSeverityBand(5, custom)).toBe('LOW');
    expect(getSeverityBand(10, custom)).toBe('MEDIUM');
    expect(getSeverityBand(50, custom)).toBe('HIGH');
    expect(getSeverityBand(100, custom)).toBe('CRITICAL');
  });
});