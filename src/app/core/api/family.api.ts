import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_CONFIG } from './api-config';
import { FamilyInvitationResource, PlotResource } from './api.types';

/**
 * Family access endpoints (US14): a farmer invites a family member by email, the invitee
 * accepts within seven days and then reads the farmer's plots without changing them.
 */
@Injectable({ providedIn: 'root' })
export class FamilyApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(API_CONFIG).baseUrl;

  invite(inviteeEmail: string) {
    return this.http.post<FamilyInvitationResource>(`${this.url}/family-invitations`, {
      inviteeEmail,
    });
  }
  /** Invitations the caller sent as farmer and the ones received at the caller's email. */
  invitations() {
    return this.http.get<FamilyInvitationResource[]>(`${this.url}/family-invitations`);
  }
  /** 409 when not pending, 410 when expired, 403 when the caller is not the invitee. */
  accept(id: number) {
    return this.http.post<FamilyInvitationResource>(
      `${this.url}/family-invitations/${id}/acceptance`,
      {},
    );
  }
  revoke(id: number) {
    return this.http.delete<void>(`${this.url}/family-invitations/${id}`);
  }
  /** Plots shared with the caller by accepted invitations, same resource as `GET /plots`. */
  sharedPlots() {
    return this.http.get<PlotResource[]>(`${this.url}/shared-plots`);
  }
}
