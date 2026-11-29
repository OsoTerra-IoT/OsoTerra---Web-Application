import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { OPEN_METEO_ARCHIVE_URL, OPEN_METEO_FORECAST_URL, WeatherApi } from './weather.api';

describe('WeatherApi (Open-Meteo, US42)', () => {
  let http: HttpTestingController;
  let intercepted: string[];

  beforeEach(() => {
    intercepted = [];
    TestBed.configureTestingModule({
      providers: [
        // An app interceptor that would add the OsoSense token: the weather call must skip it.
        provideHttpClient(
          withInterceptors([
            (request, next) => {
              intercepted.push(request.url);
              return next(request.clone({ setHeaders: { Authorization: 'Bearer secret' } }));
            },
          ]),
        ),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('merges the archive with the recent days and skips the app interceptors', async () => {
    const answer = firstValueFrom(
      TestBed.inject(WeatherApi).dailyPrecipitation(-11.49, -77.21, '2026-11-20', '2026-11-24'),
    );
    const archive = http.expectOne((request) => request.url === OPEN_METEO_ARCHIVE_URL);
    expect(archive.request.params.get('latitude')).toBe('-11.49');
    expect(archive.request.params.get('start_date')).toBe('2026-11-20');
    expect(archive.request.params.get('end_date')).toBe('2026-11-24');
    expect(archive.request.params.get('daily')).toBe('precipitation_sum');
    expect(archive.request.params.get('timezone')).toBe('America/Lima');
    expect(archive.request.headers.has('Authorization')).toBe(false);
    const recent = http.expectOne((request) => request.url === OPEN_METEO_FORECAST_URL);
    expect(recent.request.params.get('past_days')).toBe('7');
    archive.flush({
      daily: {
        time: ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24'],
        precipitation_sum: [0, 2.4, null, null, null],
      },
    });
    recent.flush({
      daily: {
        time: ['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25'],
        precipitation_sum: [9, 1.2, 0, 0.4, 3],
      },
    });

    // The archive wins where it has data; the forecast fills the days it lags, inside the period.
    expect(await answer).toEqual([
      { date: '2026-11-20', mm: 0 },
      { date: '2026-11-21', mm: 2.4 },
      { date: '2026-11-22', mm: 1.2 },
      { date: '2026-11-23', mm: 0 },
      { date: '2026-11-24', mm: 0.4 },
    ]);
    expect(intercepted).toEqual([]);
    // The app's own HttpClient still goes through its interceptors.
    TestBed.inject(HttpClient).get('/api').subscribe();
    http.expectOne('/api').flush({});
    expect(intercepted).toEqual(['/api']);
  });

  it('fails when the weather service does not answer', async () => {
    const answer = firstValueFrom(
      TestBed.inject(WeatherApi).dailyPrecipitation(-11.49, -77.21, '2026-11-20', '2026-11-24'),
    );
    http
      .expectOne((request) => request.url === OPEN_METEO_FORECAST_URL)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    http
      .expectOne((request) => request.url === OPEN_METEO_ARCHIVE_URL)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await expect(answer).rejects.toMatchObject({ status: 503 });
  });
});
