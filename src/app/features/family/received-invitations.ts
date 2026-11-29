import { Component, computed, inject, signal } from '@angular/core';
import { FamilyAcceptResult, FamilyService } from '../../core/data/family.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { FamilyInvitation } from '../../core/models';
import { UI_IMPORTS } from '../../shared/ui-imports';

const ACCEPT_MESSAGES: Record<Exclude<FamilyAcceptResult, 'accepted'>, string> = {
  expired: 'family.acceptExpired',
  notPending: 'family.acceptNotPending',
  forbidden: 'family.acceptForbidden',
  failed: 'family.actionFailed',
};

/** Invitations received at the signed-in user's email that still need an answer. */
@Component({
  selector: 'app-received-invitations',
  imports: [...UI_IMPORTS],
  template: `
    @if (open().length) {
      <section class="surface form-surface" aria-labelledby="family-received-title">
        <h2 id="family-received-title">{{ 'family.receivedTitle' | translate }}</h2>
        <p class="muted">{{ 'family.receivedHint' | translate }}</p>
        @if (error()) {
          <p role="alert" class="form-error">{{ error() | translate }}</p>
        }
        @if (acceptedFrom()) {
          <p role="status" class="form-success">
            <mat-icon aria-hidden="true">check_circle</mat-icon
            >{{ 'family.accepted' | translate: { name: acceptedFrom() } }}
          </p>
        }
        <ul class="link-list family-received">
          @for (invitation of open(); track invitation.id) {
            <li>
              <div>
                <strong>{{ invitation.farmerName }}</strong>
                <small class="muted">{{
                  (invitation.status === 'EXPIRED' ? 'family.expiredOn' : 'family.expiresOn')
                    | translate: { date: locale.date(invitation.expiresAt) }
                }}</small>
              </div>
              @if (invitation.status === 'PENDING') {
                <button
                  mat-flat-button
                  type="button"
                  [disabled]="answering() === invitation.id"
                  (click)="accept(invitation)"
                >
                  {{ 'family.accept' | translate }}
                </button>
              } @else {
                <span class="status-pill high">{{ 'familyStatus.EXPIRED' | translate }}</span>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class ReceivedInvitations {
  readonly family = inject(FamilyService);
  readonly locale = inject(LocaleService);
  readonly answering = signal('');
  readonly error = signal('');
  readonly acceptedFrom = signal('');
  /** Pending ones to answer and expired ones, so the person knows to ask for a new one. */
  readonly open = computed(() =>
    this.family
      .received()
      .filter((invitation) => invitation.status === 'PENDING' || invitation.status === 'EXPIRED'),
  );

  async accept(invitation: FamilyInvitation) {
    this.answering.set(invitation.id);
    this.error.set('');
    this.acceptedFrom.set('');
    const result = await this.family.accept(invitation.id);
    this.answering.set('');
    if (result === 'accepted') this.acceptedFrom.set(invitation.farmerName);
    else this.error.set(ACCEPT_MESSAGES[result]);
  }
}
