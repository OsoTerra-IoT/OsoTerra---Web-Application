import { SoilReading } from '../models';

/** Fewest valid ECe readings in the period for a trend worth trusting. */
export const MIN_TREND_READINGS = 30;
/** A fitted change smaller than this, in dS/m per week, counts as stable. */
export const STABLE_DSM_PER_WEEK = 0.05;

const DAY_MS = 86_400_000;

export type TrendDirection = 'ascending' | 'stable' | 'descending';
export interface TrendPoint {
  at: string;
  value: number;
}
export type SalinityTrend =
  | { kind: 'insufficient'; count: number; required: number }
  | {
      kind: 'trend';
      direction: TrendDirection;
      count: number;
      /** Slope of the fitted line, in dS/m per week. */
      perWeekDsM: number;
      /** Ends of the fitted line, to draw it over the series. */
      from: TrendPoint;
      to: TrendPoint;
    };

/**
 * Salinity trend of a period: a least-squares line over the valid ECe readings, classified as
 * ascending, stable or descending by its weekly change. With fewer than
 * {@link MIN_TREND_READINGS} readings the trend is not reliable and none is given.
 */
export function salinityTrend(readings: readonly SoilReading[]): SalinityTrend {
  const valid = readings
    .filter((reading) => reading.quality === 'VALID' && reading.measurementBasis === 'ECe')
    .map((reading) => ({
      at: reading.recordedAt,
      t: Date.parse(reading.recordedAt),
      v: reading.conductivityDsM,
    }))
    .filter((point) => Number.isFinite(point.t) && Number.isFinite(point.v))
    .sort((a, b) => a.t - b.t);
  if (valid.length < MIN_TREND_READINGS)
    return { kind: 'insufficient', count: valid.length, required: MIN_TREND_READINGS };
  const origin = valid[0].t;
  const xs = valid.map((point) => (point.t - origin) / DAY_MS);
  const meanX = xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const meanY = valid.reduce((sum, point) => sum + point.v, 0) / valid.length;
  let covariance = 0;
  let variance = 0;
  xs.forEach((x, index) => {
    covariance += (x - meanX) * (valid[index].v - meanY);
    variance += (x - meanX) ** 2;
  });
  const perDay = variance === 0 ? 0 : covariance / variance;
  const at = (x: number) => meanY + perDay * (x - meanX);
  const perWeekDsM = perDay * 7;
  const direction: TrendDirection =
    Math.abs(perWeekDsM) < STABLE_DSM_PER_WEEK
      ? 'stable'
      : perWeekDsM > 0
        ? 'ascending'
        : 'descending';
  return {
    kind: 'trend',
    direction,
    count: valid.length,
    perWeekDsM,
    from: { at: valid[0].at, value: at(xs[0]) },
    to: { at: valid.at(-1)!.at, value: at(xs.at(-1)!) },
  };
}
