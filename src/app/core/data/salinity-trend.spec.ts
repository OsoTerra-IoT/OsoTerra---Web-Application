import { SoilReading } from '../models';
import { MIN_TREND_READINGS, salinityTrend } from './salinity-trend';

/** `count` daily valid ECe readings starting at `start` dS/m and changing `perDay`. */
function dailyReadings(count: number, start: number, perDay: number): SoilReading[] {
  return Array.from({ length: count }, (_, day) => ({
    id: `r${day}`,
    plotId: '1',
    deviceId: '1',
    recordedAt: new Date(2026, 9, day + 1, 8).toISOString(),
    conductivityDsM: +(start + perDay * day + (day % 2 ? 0.01 : -0.01)).toFixed(3),
    measurementBasis: 'ECe',
    moisturePercent: 30,
    temperatureCelsius: 24,
    quality: 'VALID',
  }));
}

describe('Salinity trend (US29)', () => {
  it('needs at least 30 valid readings for a reliable trend', () => {
    expect(MIN_TREND_READINGS).toBe(30);
    expect(salinityTrend(dailyReadings(29, 1, 0.05))).toEqual({
      kind: 'insufficient',
      count: 29,
      required: 30,
    });
    const suspect = dailyReadings(31, 1, 0.05).map((reading, index) =>
      index < 2 ? { ...reading, quality: 'SUSPECT' as const } : reading,
    );
    expect(salinityTrend(suspect)).toMatchObject({ kind: 'insufficient', count: 29 });
  });

  it('classifies 30 or more readings as ascending, stable or descending', () => {
    const readings = dailyReadings(30, 1, 0.03);
    const up = salinityTrend(readings);
    expect(up).toMatchObject({ kind: 'trend', direction: 'ascending', count: 30 });
    if (up.kind !== 'trend') throw new Error('expected a trend');
    expect(up.perWeekDsM).toBeCloseTo(0.21, 1);
    expect(up.to.value).toBeGreaterThan(up.from.value);
    expect(up.from.at).toBe(readings[0].recordedAt);
    expect(up.to.at).toBe(readings[29].recordedAt);

    expect(salinityTrend(dailyReadings(30, 2, 0.001))).toMatchObject({ direction: 'stable' });
    expect(salinityTrend(dailyReadings(31, 3, -0.04))).toMatchObject({
      direction: 'descending',
    });
  });
});
