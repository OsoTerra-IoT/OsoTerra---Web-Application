import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_CONFIG } from './api-config';
import { GeneratePlotReportResource, PlotReportResource, PlotSeriesResource } from './api.types';

/**
 * Analytics and Reporting endpoints: plot reports kept by the platform and their PDF, and the
 * side-by-side conductivity series of 2 to 4 plots.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsReportingApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(API_CONFIG).baseUrl;

  generateReport(body: GeneratePlotReportResource) {
    return this.http.post<PlotReportResource>(`${this.url}/plot-reports`, body);
  }
  reportsOf(plotId: number) {
    return this.http.get<PlotReportResource[]>(`${this.url}/plot-reports`, {
      params: { plotId },
    });
  }
  /** Dates are calendar days (yyyy-MM-dd); the API accepts 2 to 4 plots. */
  comparePlots(plotIds: number[], periodStart: string, periodEnd: string) {
    return this.http.get<PlotSeriesResource[]>(`${this.url}/plot-comparisons`, {
      params: { plotIds, periodStart, periodEnd },
    });
  }
  exportReport(reportId: number) {
    return this.http.get(`${this.url}/plot-reports/${reportId}/export`, { responseType: 'blob' });
  }
}
