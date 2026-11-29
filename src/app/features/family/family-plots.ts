import { Component, inject } from '@angular/core';
import { FamilyService } from '../../core/data/family.service';
import { MonitoringService } from '../../core/data/monitoring.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { SalinityStatus } from '../../shared/components/salinity-status';
import { UI_IMPORTS } from '../../shared/ui-imports';
import { ReceivedInvitations } from './received-invitations';

/** Plots a family member shared with the signed-in user: read-only (US14). */
@Component({
  selector: 'app-family-plots',
  imports: [...UI_IMPORTS, SalinityStatus, ReceivedInvitations],
  templateUrl: './family-plots.html',
})
export class FamilyPlots {
  readonly family = inject(FamilyService);
  readonly data = inject(MonitoringService);
  readonly locale = inject(LocaleService);
}
