import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { AnalyticsReportingApi } from '../../../core/api/analytics-reporting.api';
import { provideFakeApiForTests } from '../../../core/api/testing';
import { AuthService, DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../../core/auth/auth.service';
import { MonitoringService } from '../../../core/data/monitoring.service';
import { LocaleService } from '../../../core/i18n/locale.service';
import { routes } from '../../../app.routes';
import { Comparison } from './comparison';
import en from '../../../../../public/i18n/en.json';

describe('Plot comparison with Analytics & Reporting', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideTranslateService(),
        provideFakeApiForTests(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    TestBed.inject(TranslateService).setTranslation('en', en);
    await TestBed.inject(LocaleService).setLocale('en_US');
    TestBed.inject(MonitoringService);
    harness = await RouterTestingHarness.create();
    await TestBed.inject(AuthService).login({
      email: DEMO_ACCOUNTS.advisor,
      password: DEMO_PASSWORD,
    });
  });
  const settle = async () => {
    for (let round = 0; round < 3; round++) {
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
  };
  const open = async <T>(url: string, page: Type<T>): Promise<T> => {
    await harness.navigateByUrl(url);
    await settle();
    return harness.fixture.debugElement.query(By.directive(page)).componentInstance as T;
  };

  it('asks the API for the series of the selected plots', async () => {
    const comparison = await open('/app/advisor/compare', Comparison);
    const [first, second] = TestBed.inject(MonitoringService).plots();
    expect(comparison.apiSeries().size).toBe(0);

    comparison.toggle(first.id);
    comparison.toggle(second.id);
    await settle();

    expect([...comparison.apiSeries().keys()].sort()).toEqual([first.id, second.id].sort());
  });

  it('rejects a comparison of a single plot, like the Backend', async () => {
    const plot = TestBed.inject(MonitoringService).plots()[0];
    await expect(
      firstValueFrom(
        TestBed.inject(AnalyticsReportingApi).comparePlots([+plot.id], '2026-01-01', '2026-12-31'),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
});
