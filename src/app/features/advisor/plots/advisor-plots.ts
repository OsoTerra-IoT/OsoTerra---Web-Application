import { Component, computed, inject, signal } from '@angular/core';
import { MonitoringService } from '../../../core/data/monitoring.service';
import { LocaleService } from '../../../core/i18n/locale.service';
import { UI_IMPORTS } from '../../../shared/ui-imports';
import { SalinityStatus } from '../../../shared/components/salinity-status';

export type PlotSort = 'risk' | 'name';

/**
 * Supervised plots grouped by client (US44). Sorted by salinity, highest first, by default:
 * Very high plots and the clients that own them come first. Filters by client, crop and
 * salinity level; a filter with no matches offers to clear them. The advisor never creates
 * or edits plots.
 */
@Component({
  selector: 'app-advisor-plots',
  imports: [...UI_IMPORTS, SalinityStatus],
  templateUrl: './advisor-plots.html',
  styleUrl: './advisor-plots.scss',
})
export class AdvisorPlots {
  readonly data = inject(MonitoringService);
  readonly locale = inject(LocaleService);
  readonly clientId = signal('');
  readonly cropId = signal('');
  readonly level = signal('');
  readonly sort = signal<PlotSort>('risk');
  readonly levels = ['critical', 'high', 'watch', 'normal', 'unknown'];
  readonly filtered = computed(
    () => !!(this.clientId() || this.cropId() || this.level() || this.data.search().trim()),
  );
  readonly matches = computed(() =>
    this.data
      .filteredPlots()
      .filter(
        (plot) =>
          (!this.clientId() || plot.ownerId === this.clientId()) &&
          (!this.cropId() || plot.cropId === this.cropId()) &&
          (!this.level() || this.data.level(plot) === this.level()),
      )
      .sort((a, b) =>
        this.sort() === 'name'
          ? a.name.localeCompare(b.name)
          : this.data.risk(b) - this.data.risk(a) || a.name.localeCompare(b.name),
      ),
  );
  readonly groups = computed(() =>
    this.data
      .clients()
      .map((client) => ({
        client,
        plots: this.matches().filter((plot) => plot.ownerId === client.id),
      }))
      .filter((group) => group.plots.length > 0)
      // Matches are already in order, so the client of the first plot goes first.
      .sort((a, b) => this.matches().indexOf(a.plots[0]) - this.matches().indexOf(b.plots[0])),
  );

  clearFilters(): void {
    this.clientId.set('');
    this.cropId.set('');
    this.level.set('');
    this.data.search.set('');
  }
}
