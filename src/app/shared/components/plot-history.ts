import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { DailyPrecipitation, WeatherApi } from '../../core/api/weather.api';
import { salinityTrend } from '../../core/data/salinity-trend';
import { LocaleService } from '../../core/i18n/locale.service';
import { Plot, SoilReading } from '../../core/models';
import { UI_IMPORTS } from '../ui-imports';
import { TrendChart } from './trend-chart';

export type WeatherState =
  | { status: 'noCoordinates' }
  | { status: 'loading' }
  | { status: 'ready'; days: DailyPrecipitation[] }
  | { status: 'unavailable' };

/** Local calendar day of today, as the readings' local date-times use. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** True when the plot has real coordinates (0, 0 means they were never entered). */
export function hasCoordinates(plot: Pick<Plot, 'latitude' | 'longitude'>): boolean {
  return (
    Number.isFinite(plot.latitude) &&
    Number.isFinite(plot.longitude) &&
    Math.abs(plot.latitude) <= 90 &&
    Math.abs(plot.longitude) <= 180 &&
    !(plot.latitude === 0 && plot.longitude === 0)
  );
}

/**
 * Historical series of one plot: the readings chart with the daily rain of the plot's location
 * (Open-Meteo) and the salinity trend of the period. When the weather service does not answer,
 * the readings are still shown with a notice.
 */
@Component({
  selector: 'app-plot-history',
  imports: [...UI_IMPORTS, TrendChart],
  template: `
    <app-trend-chart [series]="series()" [precipitation]="rain()" [trendLine]="trendLine()" />
    @if (readings().length) {
      <section class="trend-summary" aria-labelledby="salinity-trend-title">
        <h3 id="salinity-trend-title">{{ 'trend.title' | translate }}</h3>
        @let value = trend();
        @if (value.kind === 'trend') {
          <p class="trend-direction" [attr.data-direction]="value.direction">
            <strong>{{ 'trend.' + value.direction | translate }}</strong>
            {{
              'trend.detail'
                | translate: { change: locale.ece(value.perWeekDsM), count: value.count }
            }}
          </p>
        } @else {
          <p class="trend-insufficient">
            {{ 'trend.insufficient' | translate: { count: value.count, required: value.required } }}
          </p>
        }
      </section>
      @switch (weather().status) {
        @case ('unavailable') {
          <p class="notice weather-unavailable" role="status">
            <mat-icon aria-hidden="true">cloud_off</mat-icon>
            {{ 'weather.unavailable' | translate }}
          </p>
        }
        @case ('noCoordinates') {
          <p class="muted weather-no-coordinates">{{ 'weather.noCoordinates' | translate }}</p>
        }
        @case ('loading') {
          <p class="muted" role="status">{{ 'weather.loading' | translate }}</p>
        }
        @case ('ready') {
          <p class="muted weather-source">{{ 'weather.source' | translate }}</p>
        }
      }
    }
  `,
})
export class PlotHistory {
  private readonly weatherApi = inject(WeatherApi);
  readonly locale = inject(LocaleService);
  readonly plot = input.required<Plot>();
  readonly readings = input<SoilReading[]>([]);
  readonly series = computed(() => [{ name: this.plot().name, readings: this.readings() }]);
  readonly trend = computed(() => salinityTrend(this.readings()));
  readonly trendLine = computed(() => {
    const trend = this.trend();
    return trend.kind === 'trend' ? { from: trend.from, to: trend.to } : null;
  });
  /** What to ask the weather service for; `null` without coordinates or readings. */
  private readonly query = computed(() => {
    const plot = this.plot();
    const readings = this.readings();
    if (!readings.length) return { kind: 'none' as const };
    if (!hasCoordinates(plot)) return { kind: 'noCoordinates' as const };
    const days = readings.map((reading) => reading.recordedAt.slice(0, 10)).sort();
    const end = days.at(-1)! < today() ? days.at(-1)! : today();
    return {
      kind: 'ask' as const,
      latitude: plot.latitude,
      longitude: plot.longitude,
      start: days[0] < end ? days[0] : end,
      end,
    };
  });
  private readonly queryKey = computed(() => JSON.stringify(this.query()));
  readonly weather = toSignal(
    toObservable(this.queryKey).pipe(
      switchMap(() => {
        const query = this.query();
        if (query.kind === 'none') return of<WeatherState>({ status: 'loading' });
        if (query.kind === 'noCoordinates') return of<WeatherState>({ status: 'noCoordinates' });
        return this.weatherApi
          .dailyPrecipitation(query.latitude, query.longitude, query.start, query.end)
          .pipe(
            map((days): WeatherState => ({ status: 'ready', days })),
            catchError(() => of<WeatherState>({ status: 'unavailable' })),
            startWith<WeatherState>({ status: 'loading' }),
          );
      }),
    ),
    { initialValue: { status: 'loading' } as WeatherState },
  );
  readonly rain = computed(() => {
    const state = this.weather();
    return state.status === 'ready' ? state.days : [];
  });
}
