import { HttpBackend, HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';

/** Rain of one calendar day (yyyy-MM-dd) at the plot, in millimetres. */
export interface DailyPrecipitation {
  date: string;
  mm: number;
}

/** Shape of Open-Meteo's daily answer; a day without data comes as `null`. */
interface OpenMeteoDaily {
  daily?: { time?: string[]; precipitation_sum?: (number | null)[] };
}

export const OPEN_METEO_ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';
export const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
/** Days the forecast endpoint gives back, because the archive lags a few days behind. */
const RECENT_DAYS = 7;
const TIMEZONE = 'America/Lima';

/**
 * Daily precipitation from Open-Meteo (no API key). It uses its own `HttpClient` on top of
 * `HttpBackend`, so the call skips the app's interceptors: no OsoSense token goes to a third
 * party and the fake API never answers it.
 */
@Injectable({ providedIn: 'root' })
export class WeatherApi {
  private readonly http = new HttpClient(inject(HttpBackend));

  /**
   * Rain per day between `start` and `end` (both yyyy-MM-dd, inclusive). The archive answers
   * the period; the forecast endpoint (`past_days`) fills the last days the archive does not
   * have yet. Fails when the archive does not answer.
   */
  dailyPrecipitation(
    latitude: number,
    longitude: number,
    start: string,
    end: string,
  ): Observable<DailyPrecipitation[]> {
    const common = { latitude, longitude, daily: 'precipitation_sum', timezone: TIMEZONE };
    const archive = this.http.get<OpenMeteoDaily>(OPEN_METEO_ARCHIVE_URL, {
      params: new HttpParams({ fromObject: { ...common, start_date: start, end_date: end } }),
    });
    const recent = this.http
      .get<OpenMeteoDaily>(OPEN_METEO_FORECAST_URL, {
        params: new HttpParams({
          fromObject: { ...common, past_days: RECENT_DAYS, forecast_days: 1 },
        }),
      })
      .pipe(catchError(() => of<OpenMeteoDaily>({})));
    return forkJoin([archive, recent]).pipe(
      map(([past, latest]) => {
        const days = new Map<string, number>();
        for (const source of [past, latest])
          dayValues(source).forEach(([date, mm]) => {
            if (date >= start && date <= end && !days.has(date)) days.set(date, mm);
          });
        return [...days]
          .map(([date, mm]) => ({ date, mm }))
          .sort((a, b) => a.date.localeCompare(b.date));
      }),
    );
  }
}

/** Days of an answer that carry a value; Open-Meteo sends `null` for days it lacks. */
function dayValues(answer: OpenMeteoDaily): [string, number][] {
  const time = answer.daily?.time ?? [];
  const values = answer.daily?.precipitation_sum ?? [];
  return time
    .map((date, index) => [date, values[index]] as [string, number | null | undefined])
    .filter((entry): entry is [string, number] => typeof entry[1] === 'number');
}
