import { Component, computed, inject, input, signal } from '@angular/core';
import { LocaleService } from '../../core/i18n/locale.service';
import { SoilReading } from '../../core/models';
import { DailyPrecipitation } from '../../core/api/weather.api';
import { TrendPoint } from '../../core/data/salinity-trend';
import { UI_IMPORTS } from '../ui-imports';
export interface ChartSeries {
  name: string;
  readings: SoilReading[];
}
/** Fitted salinity line drawn over the conductivity series. */
export interface ChartTrendLine {
  from: TrendPoint;
  to: TrendPoint;
}
type Metric = 'conductivityDsM' | 'moisturePercent' | 'temperatureCelsius';
const LEFT = 55;
const TOP = 20;
const BOTTOM = 200;
const DAY_MS = 86_400_000;
let nextId = 0;

/**
 * Line chart of the readings over time. On the conductivity view it can also show the daily
 * rain of the plot as bars on a second axis (right, mm) and the fitted salinity trend.
 */
@Component({
  selector: 'app-trend-chart',
  imports: [...UI_IMPORTS],
  templateUrl: './trend-chart.html',
})
export class TrendChart {
  readonly locale = inject(LocaleService);
  readonly series = input<ChartSeries[]>([]);
  /** Daily rain of the plot; drawn only with the conductivity metric. */
  readonly precipitation = input<DailyPrecipitation[]>([]);
  readonly trendLine = input<ChartTrendLine | null>(null);
  readonly metric = signal<Metric>('conductivityDsM');
  readonly tableId = `trend-chart-table-${nextId++}`;
  readonly rainTableId = `${this.tableId}-rain`;
  readonly colors = ['#047857', '#b45309', '#2563eb', '#7c3aed'];
  readonly rainColor = '#60a5fa';
  readonly trendColor = '#111827';
  readonly dashes = ['', '10 5', '3 4', '12 4 3 4'];
  readonly markers = ['━', '┄', '┈', '┅'];
  readonly metrics = [
    { value: 'conductivityDsM', label: 'metrics.conductivity' },
    { value: 'moisturePercent', label: 'metrics.moisture' },
    { value: 'temperatureCelsius', label: 'metrics.temperature' },
  ];
  readonly unit = computed(
    () =>
      ({
        conductivityDsM: 'units.dsM',
        moisturePercent: 'units.percent',
        temperatureCelsius: 'units.celsius',
      })[this.metric()],
  );
  readonly hasData = computed(() => this.series().some((series) => series.readings.length > 0));
  readonly rain = computed(() => (this.metric() === 'conductivityDsM' ? this.precipitation() : []));
  readonly trend = computed(() => (this.metric() === 'conductivityDsM' ? this.trendLine() : null));
  /** Right edge of the plot area; it leaves room for the rain axis when there is rain data. */
  readonly right = computed(() => (this.rain().length ? 730 : 775));
  readonly maximum = computed(
    () =>
      Math.max(
        1,
        ...this.series().flatMap((series) =>
          series.readings.map((reading) => reading[this.metric()]),
        ),
        ...(this.trend() ? [this.trend()!.from.value, this.trend()!.to.value] : []),
      ) * 1.15,
  );
  readonly rainMaximum = computed(() => Math.max(1, ...this.rain().map((day) => day.mm)) * 1.15);
  /** Time span of the x axis: every reading and every rain day. */
  private readonly span = computed(() => {
    const times = [
      ...this.series().flatMap((series) =>
        series.readings.map((reading) => Date.parse(reading.recordedAt)),
      ),
      ...this.rain().flatMap((day) => [this.dayStart(day.date), this.dayStart(day.date) + DAY_MS]),
    ].filter(Number.isFinite);
    const start = Math.min(...times);
    const end = Math.max(...times);
    return times.length ? { start, end: end > start ? end : start + 1 } : { start: 0, end: 1 };
  });
  readonly rainBars = computed(() => {
    const { start, end } = this.span();
    const width = Math.max(2, ((this.right() - LEFT) * DAY_MS) / (end - start) - 2);
    return this.rain().map((day) => {
      const height = (day.mm / this.rainMaximum()) * (BOTTOM - TOP);
      return {
        ...day,
        x: this.x(this.dayStart(day.date) + DAY_MS / 2) - width / 2,
        y: BOTTOM - height,
        width,
        height,
      };
    });
  });
  readonly trendPoints = computed(() => {
    const trend = this.trend();
    if (!trend) return '';
    return [trend.from, trend.to]
      .map((point) => `${this.x(Date.parse(point.at))},${this.y(point.value)}`)
      .join(' ');
  });

  points(readings: SoilReading[]): string {
    return readings
      .map(
        (reading) => `${this.x(Date.parse(reading.recordedAt))},${this.y(reading[this.metric()])}`,
      )
      .join(' ');
  }
  private x(time: number): number {
    const { start, end } = this.span();
    const ratio = Number.isFinite(time) ? (time - start) / (end - start) : 0;
    return LEFT + Math.min(1, Math.max(0, ratio)) * (this.right() - LEFT);
  }
  private y(value: number): number {
    return BOTTOM - (value / this.maximum()) * (BOTTOM - TOP);
  }
  /** Midnight of a calendar day in local time, like the readings' local date-times. */
  private dayStart(date: string): number {
    return Date.parse(`${date}T00:00:00`);
  }
}
