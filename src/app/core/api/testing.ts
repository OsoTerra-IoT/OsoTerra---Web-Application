import { EnvironmentProviders, Provider } from '@angular/core';
import { API_CONFIG } from './api-config';
import { provideApi } from './provide-api';
import { throwError } from 'rxjs';
import { WeatherApi } from './weather.api';

/**
 * Test providers: the real HTTP stack answered by a fresh fake API without latency.
 * Clears the stored session so each test starts signed out. The third-party weather service
 * is never called from tests: it answers as unavailable unless a test provides its own.
 */
export function provideFakeApiForTests(): (Provider | EnvironmentProviders)[] {
  try {
    sessionStorage.clear();
  } catch {
    // No storage in this environment.
  }
  return [
    provideApi(),
    {
      provide: WeatherApi,
      useValue: { dailyPrecipitation: () => throwError(() => new Error('No weather in tests')) },
    },
    {
      provide: API_CONFIG,
      useValue: { baseUrl: 'http://localhost:8080/api/v1', useFakeApi: true, fakeLatencyMs: 0 },
    },
  ];
}
