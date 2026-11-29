import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideFakeApiForTests } from '../../../core/api/testing';
import { AuthService, DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../../core/auth/auth.service';
import { MonitoringService } from '../../../core/data/monitoring.service';
import { LocaleService } from '../../../core/i18n/locale.service';
import { routes } from '../../../app.routes';
import en from '../../../../../public/i18n/en.json';
import { AdvisorPlots } from './advisor-plots';

describe('Supervised plots board filters (US44)', () => {
  let harness: RouterTestingHarness;
  let board: AdvisorPlots;
  let root: HTMLElement;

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
    const data = TestBed.inject(MonitoringService);
    harness = await RouterTestingHarness.create();
    await TestBed.inject(AuthService).login({
      email: DEMO_ACCOUNTS.advisor,
      password: DEMO_PASSWORD,
    });
    await vi.waitFor(() => expect(data.plots()).toHaveLength(4));
    await harness.navigateByUrl('/app/plots');
    await settle();
    board = harness.fixture.debugElement.query(By.directive(AdvisorPlots)).componentInstance;
    root = harness.routeNativeElement as HTMLElement;
  });
  const settle = async () => {
    for (let round = 0; round < 3; round++) {
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
  };
  const names = () => board.matches().map((plot) => plot.name);

  it('sorts by salinity level, highest first, and puts that client first', async () => {
    const data = TestBed.inject(MonitoringService);
    expect(names()).toEqual(['Sector Norte', 'El Mirador', 'Campo Este', 'La Quebrada']);
    expect(board.matches().map((plot) => data.level(plot))).toEqual([
      'critical',
      'high',
      'watch',
      'normal',
    ]);
    const headings = [...root.querySelectorAll('section h2')].map((h) => h.textContent?.trim());
    expect(headings).toEqual(['Elena Ramos', 'Carla Mendoza']);

    board.sort.set('name');
    expect(names()).toEqual(['Campo Este', 'El Mirador', 'La Quebrada', 'Sector Norte']);
  });

  it('filters by criticality, crop and client', () => {
    const data = TestBed.inject(MonitoringService);
    board.level.set('critical');
    expect(names()).toEqual(['Sector Norte']);
    board.level.set('');

    const grape = data.plots().find((plot) => plot.name === 'El Mirador')!.cropId;
    board.cropId.set(grape);
    expect(names()).toEqual(['El Mirador', 'La Quebrada']);
    board.cropId.set('');

    const carla = data.plots().find((plot) => plot.name === 'Campo Este')!.ownerId;
    board.clientId.set(carla);
    expect(names()).toEqual(['El Mirador', 'Campo Este']);
  });

  it('says there are no results and offers to clear the filters', async () => {
    const data = TestBed.inject(MonitoringService);
    board.clientId.set(data.plots().find((plot) => plot.name === 'Campo Este')!.ownerId);
    board.level.set('critical');
    await settle();

    expect(board.matches()).toEqual([]);
    const empty = root.querySelector('.no-matches')!;
    expect(empty.textContent).toContain('No supervised plots match these filters.');
    const clear = [...empty.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Clear filters'),
    )!;
    clear.click();
    await settle();

    expect(board.filtered()).toBe(false);
    expect(names()).toHaveLength(4);
    expect(root.querySelector('.no-matches')).toBeNull();
  });
});
