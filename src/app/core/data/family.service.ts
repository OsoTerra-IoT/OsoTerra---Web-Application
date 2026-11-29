import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { CorrectiveActionResource, FamilyInvitationResource } from '../api/api.types';
import { FamilyApi } from '../api/family.api';
import { FarmManagementApi } from '../api/farm-management.api';
import { fromId, toAlert, toDevice, toFamilyInvitation, toPlot, toReading } from '../api/mappers';
import { SalinityAlertingApi } from '../api/salinity-alerting.api';
import { SoilMonitoringApi } from '../api/soil-monitoring.api';
import { AuthService } from '../auth/auth.service';
import { Device, FamilyInvitation, Plot, SalinityAlert, SoilReading } from '../models';

/** Outcome of inviting a family member. */
export type FamilyInviteResult = 'sent' | 'invalid' | 'self' | 'duplicate' | 'failed';
/** Outcome of accepting: `expired` (410), `notPending` (409), `forbidden` (403). */
export type FamilyAcceptResult = 'accepted' | 'expired' | 'notPending' | 'forbidden' | 'failed';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A plot shared with the signed-in user, with what its read-only view shows. */
export interface SharedPlot {
  plot: Plot;
  readings: SoilReading[];
  alerts: SalinityAlert[];
  device: Device | undefined;
}

/**
 * Family access of the signed-in user (US14). As a farmer: invite a family member by email,
 * follow the invitations and revoke them. As anyone: accept the invitations received at the
 * account's email and read the plots shared with them, without changing anything.
 */
@Injectable({ providedIn: 'root' })
export class FamilyService {
  private readonly auth = inject(AuthService);
  private readonly api = inject(FamilyApi);
  private readonly farmApi = inject(FarmManagementApi);
  private readonly soilApi = inject(SoilMonitoringApi);
  private readonly alertApi = inject(SalinityAlertingApi);
  private readonly all = signal<FamilyInvitation[]>([]);
  private readonly shared = signal<SharedPlot[]>([]);
  private generation = 0;
  readonly loading = signal(false);
  readonly loadFailed = signal(false);
  readonly sharedLoading = signal(false);
  readonly sharedFailed = signal(false);
  /** Invitations the signed-in farmer sent, newest first. */
  readonly sent = computed(() =>
    this.all().filter((invitation) => invitation.farmerId === this.auth.user()?.id),
  );
  /** Invitations received at the signed-in user's email. */
  readonly received = computed(() =>
    this.all().filter(
      (invitation) =>
        invitation.farmerId !== this.auth.user()?.id &&
        invitation.inviteeEmail.toLowerCase() === this.auth.user()?.email.toLowerCase(),
    ),
  );
  readonly pendingReceived = computed(() =>
    this.received().filter((invitation) => invitation.status === 'PENDING'),
  );
  /** Farmers who share their plots with the signed-in user. */
  readonly sharingFarmers = computed(() =>
    this.received()
      .filter((invitation) => invitation.status === 'ACCEPTED')
      .map((invitation) => invitation.farmerName),
  );
  readonly sharedPlots = this.shared.asReadonly();

  constructor() {
    this.auth.onSessionChange((user) => (user ? this.refresh() : this.clear()));
    if (this.auth.user()) void this.refresh();
  }

  sharedPlot(id: string): SharedPlot | undefined {
    return this.shared().find((entry) => entry.plot.id === id);
  }

  async refresh(): Promise<void> {
    const generation = ++this.generation;
    if (!this.auth.user()) return this.clear();
    this.loading.set(true);
    this.loadFailed.set(false);
    try {
      const answer = await firstValueFrom(this.api.invitations());
      if (generation === this.generation)
        this.all.set(normalize(answer).map((item) => toFamilyInvitation(item)));
    } catch (error) {
      if ((error as { status?: number }).status === 401) return;
      if (generation === this.generation) this.loadFailed.set(true);
      console.error('Could not load family invitations', error);
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
    await this.loadShared(generation);
  }

  async invite(email: string): Promise<FamilyInviteResult> {
    const inviteeEmail = email.trim().toLowerCase();
    const user = this.auth.user();
    if (user?.role !== 'Farmer' || !EMAIL.test(inviteeEmail)) return 'invalid';
    if (inviteeEmail === user.email.toLowerCase()) return 'self';
    if (
      this.sent().some(
        (item) =>
          item.inviteeEmail.toLowerCase() === inviteeEmail &&
          (item.status === 'PENDING' || item.status === 'ACCEPTED'),
      )
    )
      return 'duplicate';
    let status = 0;
    const saved = await this.attempt(this.api.invite(inviteeEmail), (code) => (status = code));
    if (!saved) return status === 409 ? 'duplicate' : status === 400 ? 'invalid' : 'failed';
    this.all.update((items) => [toFamilyInvitation(saved), ...items]);
    return 'sent';
  }

  async accept(id: string): Promise<FamilyAcceptResult> {
    if (!this.received().some((item) => item.id === id)) return 'forbidden';
    let status = 0;
    const saved = await this.attempt(this.api.accept(fromId(id)), (code) => (status = code));
    if (!saved) {
      const result: FamilyAcceptResult =
        status === 410
          ? 'expired'
          : status === 409
            ? 'notPending'
            : status === 403
              ? 'forbidden'
              : 'failed';
      if (result === 'expired') this.setStatus(id, 'EXPIRED');
      return result;
    }
    this.all.update((items) =>
      items.map((item) => (item.id === id ? toFamilyInvitation(saved) : item)),
    );
    await this.loadShared(this.generation);
    return 'accepted';
  }

  async revoke(id: string): Promise<boolean> {
    if (!this.sent().some((item) => item.id === id)) return false;
    const done = await this.attempt(this.api.revoke(fromId(id)).pipe(map(() => true)));
    if (!done) {
      await this.refresh();
      return false;
    }
    this.setStatus(id, 'REVOKED');
    return true;
  }

  private setStatus(id: string, status: FamilyInvitation['status']): void {
    this.all.update((items) => items.map((item) => (item.id === id ? { ...item, status } : item)));
  }

  /** Loads the shared plots with their readings, alerts and sensor. */
  private async loadShared(generation: number): Promise<void> {
    this.sharedLoading.set(true);
    this.sharedFailed.set(false);
    try {
      const plots = await firstValueFrom(this.api.sharedPlots());
      const entries = await Promise.all(
        plots.map(async (resource) => {
          const [devices, readings, alerts] = await Promise.all([
            firstValueFrom(this.farmApi.devicesOf(resource.id)),
            firstValueFrom(this.soilApi.readingsOf(resource.id)),
            firstValueFrom(
              this.alertApi
                .alertsOf(resource.id)
                .pipe(
                  switchMap((items) =>
                    (items.length
                      ? forkJoin(items.map((alert) => this.alertApi.correctiveActionsOf(alert.id)))
                      : of([] as CorrectiveActionResource[][])
                    ).pipe(
                      map((actions) => items.map((alert, index) => toAlert(alert, actions[index]))),
                    ),
                  ),
                ),
            ),
          ]);
          return {
            plot: toPlot(resource, '', [], devices[0]),
            readings: readings
              .map(toReading)
              .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)),
            alerts,
            device: devices[0] ? toDevice(devices[0]) : undefined,
          } satisfies SharedPlot;
        }),
      );
      if (generation === this.generation) this.shared.set(entries);
    } catch (error) {
      if ((error as { status?: number }).status === 401) return;
      if (generation === this.generation) this.sharedFailed.set(true);
      console.error('Could not load shared plots', error);
    } finally {
      if (generation === this.generation) this.sharedLoading.set(false);
    }
  }

  private clear(): void {
    this.generation++;
    this.all.set([]);
    this.shared.set([]);
    this.loading.set(false);
    this.loadFailed.set(false);
    this.sharedLoading.set(false);
    this.sharedFailed.set(false);
  }

  /** Same convention as MonitoringService: an API rejection or outage is a failed command. */
  private async attempt<T>(
    request: Observable<T>,
    onFailure?: (status: number) => void,
  ): Promise<T | null> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      if (!(error instanceof HttpErrorResponse)) throw error;
      if (error.status === 0 || error.status >= 500)
        console.error('OsoSense API call failed', error);
      onFailure?.(error.status);
      return null;
    }
  }
}

/** The list is a flat array; a `{ sent, received }` answer is accepted too. */
function normalize(
  answer:
    | FamilyInvitationResource[]
    | { sent?: FamilyInvitationResource[]; received?: FamilyInvitationResource[] },
): FamilyInvitationResource[] {
  if (Array.isArray(answer)) return answer;
  const seen = new Set<number>();
  return [...(answer?.sent ?? []), ...(answer?.received ?? [])].filter(
    (item) => !seen.has(item.id) && !!seen.add(item.id),
  );
}
