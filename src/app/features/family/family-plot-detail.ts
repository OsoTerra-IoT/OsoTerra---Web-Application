import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatTabsModule } from '@angular/material/tabs';
import { ActivatedRoute } from '@angular/router';
import { FamilyService } from '../../core/data/family.service';
import { MonitoringService } from '../../core/data/monitoring.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { LevelPill } from '../../shared/components/level-pill';
import { PlotHistory } from '../../shared/components/plot-history';
import { SalinityStatus } from '../../shared/components/salinity-status';
import { UI_IMPORTS } from '../../shared/ui-imports';

/**
 * Read-only detail of a plot a family member shared (US14): current status, readings and
 * alerts. There is deliberately no action here: no registering, acknowledging or editing.
 */
@Component({
  selector: 'app-family-plot-detail',
  imports: [...UI_IMPORTS, MatTabsModule, LevelPill, PlotHistory, SalinityStatus],
  templateUrl: './family-plot-detail.html',
})
export class FamilyPlotDetail {
  readonly family = inject(FamilyService);
  readonly data = inject(MonitoringService);
  readonly locale = inject(LocaleService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);
  readonly entry = computed(() => this.family.sharedPlot(this.params()?.get('id') ?? ''));
}
