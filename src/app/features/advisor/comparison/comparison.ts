import { LevelPill } from '../../../shared/components/level-pill';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { AnalyticsReportingApi } from '../../../core/api/analytics-reporting.api';
import { MonitoringService } from '../../../core/data/monitoring.service';
import { LocaleService } from '../../../core/i18n/locale.service';
import { Plot } from '../../../core/models';
import { UI_IMPORTS } from '../../../shared/ui-imports';
import { TrendChart } from '../../../shared/components/trend-chart';

const MAX_PLOTS = 4;
/** Days of history the comparison asks the API for. */
const PERIOD_DAYS = 30;

const day = (date: Date) => date.toISOString().slice(0, 10);

/** Side-by-side comparison of 2 to 4 supervised plots over the same period. */
@Component({
  selector: 'app-comparison',
  imports: [LevelPill, ...UI_IMPORTS, TrendChart],
  templateUrl: './comparison.html',
  styleUrl: './comparison.scss',
})
export class Comparison {
  readonly data = inject(MonitoringService);
  private readonly analytics = inject(AnalyticsReportingApi);
  readonly locale = inject(LocaleService);
  readonly maximum = MAX_PLOTS;
  /** Opened from a plot detail (`?plot=<id>`), the comparison starts with that plot selected. */
  readonly selected = signal<string[]>(
    [inject(ActivatedRoute).snapshot.queryParamMap.get('plot')].filter((id): id is string => !!id),
  );
  readonly plots = computed(() =>
    this.data.plots().filter((plot) => this.selected().includes(plot.id)),
  );
  readonly series = computed(() =>
    this.plots().map((plot) => ({ name: plot.name, readings: this.data.readings(plot.id) })),
  );
  readonly ready = computed(() => this.plots().length >= 2);
  /**
   * ECe series of the selected plots from Analytics & Reporting (`/plot-comparisons`), keyed by
   * plot id. Empty while fewer than 2 plots are selected or when the API cannot answer; the
   * table then falls back to the readings already loaded.
   */
  readonly apiSeries = toSignal(
    toObservable(computed(() => this.plots().map((plot) => Number(plot.id)))).pipe(
      switchMap((ids) => {
        if (ids.length < 2) return of(new Map<string, number[]>());
        const end = new Date();
        const start = new Date(end.getTime() - PERIOD_DAYS * 86_400_000);
        return this.analytics.comparePlots(ids, day(start), day(end)).pipe(
          map(
            (series) =>
              new Map(
                series.map((item) => [
                  String(item.plotId),
                  item.points.map((point) => point.compensatedConductivityDsM),
                ]),
              ),
          ),
          catchError(() => of(new Map<string, number[]>())),
        );
      }),
    ),
    { initialValue: new Map<string, number[]>() },
  );
  isSelected(id: string): boolean {
    return this.selected().includes(id);
  }
  isDisabled(id: string): boolean {
    return !this.isSelected(id) && this.selected().length >= MAX_PLOTS;
  }
  toggle(id: string): void {
    this.selected.update((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < MAX_PLOTS
          ? [...current, id]
          : current,
    );
  }
  /**
   * Difference between the first and the last ECe of the period, from the API's comparison when
   * it answered, otherwise from the valid readings already loaded.
   */
  delta(plot: Plot): number | null {
    const points = this.apiSeries().get(plot.id);
    if (points && points.length >= 2) return points.at(-1)! - points[0];
    const readings = this.data.readings(plot.id).filter((reading) => reading.quality === 'VALID');
    return readings.length < 2
      ? null
      : readings.at(-1)!.conductivityDsM - readings[0].conductivityDsM;
  }
  ratio(plot: Plot): number | null {
    const risk = this.data.risk(plot);
    return risk < 0 ? null : risk * 100;
  }
}
