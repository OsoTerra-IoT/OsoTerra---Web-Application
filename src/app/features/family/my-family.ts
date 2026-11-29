import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroupDirective, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { FamilyInviteResult, FamilyService } from '../../core/data/family.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { FamilyInvitation } from '../../core/models';
import { confirmAction } from '../../shared/components/confirm-dialog';
import { UI_IMPORTS } from '../../shared/ui-imports';
import { ReceivedInvitations } from './received-invitations';

const INVITE_MESSAGES: Record<Exclude<FamilyInviteResult, 'sent'>, string> = {
  invalid: 'family.inviteInvalid',
  self: 'family.inviteSelf',
  duplicate: 'family.inviteDuplicate',
  failed: 'family.actionFailed',
};
/** Pill color of each invitation status. */
export const FAMILY_STATUS_CLASS: Record<FamilyInvitation['status'], string> = {
  PENDING: 'watch',
  ACCEPTED: 'normal',
  REVOKED: '',
  EXPIRED: 'high',
};

/**
 * "My family" for the farmer (US14): invite a family member by email so they can see the
 * plots without changing anything, follow each invitation and revoke it.
 */
@Component({
  selector: 'app-my-family',
  imports: [...UI_IMPORTS, ReceivedInvitations],
  templateUrl: './my-family.html',
})
export class MyFamily {
  readonly family = inject(FamilyService);
  readonly locale = inject(LocaleService);
  private readonly dialog = inject(MatDialog);
  readonly statusClass = FAMILY_STATUS_CLASS;
  readonly sending = signal(false);
  readonly sentTo = signal('');
  readonly inviteError = signal('');
  readonly actionError = signal(false);
  readonly revoking = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  async invite(directive?: FormGroupDirective) {
    const control = this.form.controls.email;
    control.setValue(control.value.trim());
    this.sentTo.set('');
    this.inviteError.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    const result = await this.family.invite(control.value);
    this.sending.set(false);
    if (result === 'sent') {
      this.sentTo.set(control.value.toLowerCase());
      if (directive) directive.resetForm();
      else this.form.reset();
    } else this.inviteError.set(INVITE_MESSAGES[result]);
  }

  revoke(invitation: FamilyInvitation) {
    confirmAction(this.dialog, {
      title: 'family.revokeTitle',
      message: 'family.revokeMessage',
      confirm: 'family.revoke',
      params: { email: invitation.inviteeEmail },
    }).subscribe(async (confirmed) => {
      if (!confirmed) return;
      this.revoking.set(invitation.id);
      this.actionError.set(!(await this.family.revoke(invitation.id)));
      this.revoking.set('');
    });
  }
}
