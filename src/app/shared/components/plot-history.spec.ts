import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { Observable, of, Subject, throwError } from 'rxjs';
import { DailyPrecipitation, WeatherApi } from '../../core/api/weather.api';
import { LocaleService } from '../../core/i18n/locale.service';
import { Plot, SoilReading } from '../../core/models';
import en from '../../../../public/i18n/en.json';
import { PlotHistory } from './plot-history';

const PLOT: Plot = {
  id: '1',
  farmId: '1',
  ownerId: '1',
  advisorIds: [],
  name: 'Sector Norte',
  latitude: -11.49,
  longitude: -77.21,
  areaHectares: 4.2,
  cropId: '13',
  createdAt: '2026-09-01T07:00:00',
};

/** `count` daily valid ECe readings from 1 Oct 2026 at 8:00, changing `perDay` dS/m. */
function dailyReadings(count: number, start: number, perDay: number): SoilReading[] {
  return Array.from({ length: count }, (_, day) => ({
    id: `r${day}`,
    plotId: '1',
    deviceId: '1',
    recordedAt: `2026-10-${String(day + 1).padStart(2, '0')}T08:00:00`,
    conductivityDsM: +(start + perDay * day + (day % 2 ? 0.01 : -0.01)).toFixed(3),
    measurementBasis: 'ECe',
    moisturePercent: 30,
    temperatureCelsius: 24,
    quality: 'VALID',
  }));
}

describe('Plot history with weather and salinity trend (US42, US29)', () => {
  let weather: () => Observable<DailyPrecipitation[]>;
  let calls: unknown[][];

  beforeEach(async () => {
    calls = [];
    weather = () => of([]);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        {
          provide: WeatherApi,
          useValue: {
            dailyPrecipitation: (...args: unknown[]) => {
              calls.push(args);
              return weather();
            },
          },
        },
      ],
    });
    TestBed.inject(TranslateService).setTranslation('en', en);
    await TestBed.inject(LocaleService).setLocale('en_US');
  });

  const render = async (readings: SoilReading[], plot: Plot = PLOT) => {
    const fixture = TestBed.createComponent(PlotHistory);
    fixture.componentRef.setInput('plot', plot);
    fixture.componentRef.setInput('readings', readings);
    for (let round = 0; round < 2; round++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
    return fixture.nativeElement as HTMLElement;
  };

  it('overlays the daily rain of the plot as bars on a second axis, with a table', async () => {
    weather = () =>
      of([
        { date: '2026-10-01', mm: 0 },
        { date: '2026-10-02', mm: 4.5 },
        { date: '2026-10-03', mm: 1.2 },
      ]);
    const root = await render(dailyReadings(3, 1.2, 0.02));

    expect(calls).toEqual([[-11.49, -77.21, '2026-10-01', '2026-10-03']]);
    expect(root.querySelectorAll('polyline').length).toBeGreaterThan(0);
    expect(root.querySelectorAll('rect.rain-bar')).toHaveLength(3);
    expect(root.querySelector('.rain-legend')?.textContent).toContain('Rain of the day (mm)');
    expect(root.querySelector('.trend-chart svg')?.getAttribute('aria-label')).toContain(
      'right axis, in mm',
    );
    const rows = root.querySelectorAll('.rain-table tbody tr');
    expect(rows).toHaveLength(3);
    expect(rows[1].textContent).toContain('4.5');
    expect(root.querySelector('.weather-unavailable')).toBeNull();
  });

  it('still shows the readings with a notice when the weather service fails', async () => {
    weather = () => throwError(() => new Error('timeout'));
    const root = await render(dailyReadings(5, 1.2, 0.02));

    expect(root.querySelector('polyline')).not.toBeNull();
    expect(root.querySelectorAll('rect.rain-bar')).toHaveLength(0);
    expect(root.querySelector('.weather-unavailable')?.textContent).toContain(
      'We could not get the weather information',
    );
  });

  it('does not ask for the weather of a plot without coordinates', async () => {
    const root = await render(dailyReadings(5, 1.2, 0.02), { ...PLOT, latitude: 0, longitude: 0 });
    expect(calls).toEqual([]);
    expect(root.querySelector('.weather-no-coordinates')).not.toBeNull();
  });

  it('keeps the readings visible while the weather is on its way', async () => {
    const pending = new Subject<DailyPrecipitation[]>();
    weather = () => pending;
    const root = await render(dailyReadings(5, 1.2, 0.02));
    expect(root.querySelector('polyline')).not.toBeNull();
    expect(root.textContent).toContain('Looking up the rain');
  });

  it('draws and names the salinity trend with 30 or more readings', async () => {
    const root = await render(dailyReadings(30, 1, 0.03));
    expect(root.querySelector('polyline.trend-line')).not.toBeNull();
    const direction = root.querySelector('.trend-direction');
    expect(direction?.getAttribute('data-direction')).toBe('ascending');
    expect(direction?.textContent).toContain('Going up.');
    expect(direction?.textContent).toContain('30 readings');

    const falling = await render(dailyReadings(30, 3, -0.04));
    expect(falling.querySelector('.trend-direction')?.textContent).toContain('Going down.');
    const flat = await render(dailyReadings(30, 2, 0));
    expect(flat.querySelector('.trend-direction')?.textContent).toContain('Stable.');
  });

  it('says the data is not enough for a reliable trend with fewer than 30 readings', async () => {
    const root = await render(dailyReadings(12, 1, 0.03));
    expect(root.querySelector('polyline.trend-line')).toBeNull();
    expect(root.querySelector('.trend-insufficient')?.textContent).toContain(
      'There is not enough data yet for a reliable trend: 12 valid readings so far',
    );
  });
});
