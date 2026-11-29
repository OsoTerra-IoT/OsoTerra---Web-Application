import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { FamilyApi } from '../../core/api/family.api';
import { FarmManagementApi } from '../../core/api/farm-management.api';
import { SalinityAlertingApi } from '../../core/api/salinity-alerting.api';
import { provideFakeApiForTests } from '../../core/api/testing';
import { AuthService, DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../core/auth/auth.service';
import { FamilyService } from '../../core/data/family.service';
import { MonitoringService } from '../../core/data/monitoring.service';
import { LocaleService } from '../../core/i18n/locale.service';
import { routes } from '../../app.routes';
import en from '../../../../public/i18n/en.json';
import { FamilyPlotDetail } from './family-plot-detail';
import { FamilyPlots } from './family-plots';
import { MyFamily } from './my-family';

describe('Family access (US14)', () => {
  let harness: RouterTestingHarness;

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
    TestBed.inject(MonitoringService);
    TestBed.inject(FamilyService);
    harness = await RouterTestingHarness.create();
  });
  const login = async (email: string) => {
    await TestBed.inject(AuthService).login({ email, password: DEMO_PASSWORD });
    const family = TestBed.inject(FamilyService);
    await vi.waitFor(() => expect(family.loading() || family.sharedLoading()).toBe(false));
    return family;
  };
  const settle = async () => {
    for (let round = 0; round < 3; round++) {
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
  };
  const open = async <T>(url: string, page: Type<T>) => {
    await harness.navigateByUrl(url);
    await settle();
    const component = harness.fixture.debugElement.query(By.directive(page))
      ?.componentInstance as T;
    return { component, root: harness.routeNativeElement as HTMLElement };
  };

  it('lets the farmer invite by email, see status and expiry, and revoke', async () => {
    const family = await login(DEMO_ACCOUNTS.farmer);
    // Seed: one accepted (Luis) and one pending (Rosa) invitation.
    expect(family.sent().map((item) => [item.inviteeEmail, item.status])).toEqual([
      [DEMO_ACCOUNTS.farmer3, 'PENDING'],
      [DEMO_ACCOUNTS.family, 'ACCEPTED'],
    ]);
    const { component, root } = await open('/app/my-family', MyFamily);
    expect(root.textContent).toContain('Invite a family member');
    expect(root.querySelector('.family-sent')?.textContent).toContain('Expires on');

    component.form.controls.email.setValue(' Hija.Ramos@Mail.com ');
    await component.invite();
    await settle();
    expect(component.sentTo()).toBe('hija.ramos@mail.com');
    const created = family.sent().find((item) => item.inviteeEmail === 'hija.ramos@mail.com')!;
    expect(created.status).toBe('PENDING');
    const days = (Date.parse(created.expiresAt) - Date.parse(created.createdAt)) / 86_400_000;
    expect(Math.round(days)).toBe(7);

    component.form.controls.email.setValue('hija.ramos@mail.com');
    await component.invite();
    expect(component.inviteError()).toBe('family.inviteDuplicate');
    component.form.controls.email.setValue(DEMO_ACCOUNTS.farmer);
    await component.invite();
    expect(component.inviteError()).toBe('family.inviteSelf');

    expect(await family.revoke(created.id)).toBe(true);
    expect(family.sent().find((item) => item.id === created.id)?.status).toBe('REVOKED');
  });

  it('shows the family plots read-only, with readings and alerts and no write actions', async () => {
    const family = await login(DEMO_ACCOUNTS.family);
    expect(family.sharedPlots().map((entry) => entry.plot.name)).toEqual([
      'Sector Norte',
      'La Quebrada',
    ]);
    const list = await open('/app/family-plots', FamilyPlots);
    expect(list.root.textContent).toContain('Shared by: Elena Ramos');
    expect(list.root.querySelectorAll('.plot-card')).toHaveLength(2);

    const plot = family.sharedPlots()[0];
    expect(plot.readings.length).toBeGreaterThan(0);
    expect(plot.alerts.length).toBeGreaterThan(0);
    const detail = await open(`/app/family-plots/${plot.plot.id}`, FamilyPlotDetail);
    expect(detail.component.entry()?.plot.name).toBe('Sector Norte');
    expect(detail.root.textContent).toContain('Read only');
    const buttons = [...detail.root.querySelectorAll('button, a[mat-flat-button]')].map(
      (element) => element.textContent?.trim() ?? '',
    );
    expect(buttons.some((text) => /Acknowledge|Register|Edit|Mark as handled/i.test(text))).toBe(
      false,
    );
    expect(detail.root.querySelector('a[href*="/edit"]')).toBeNull();
  });

  it('never lets the family member change a shared plot', async () => {
    await login(DEMO_ACCOUNTS.family);
    const shared = TestBed.inject(FamilyService).sharedPlots()[0];
    const alertId = +shared.alerts[0].id;
    // Reads are allowed; the same alert cannot be acknowledged nor the plot edited.
    await expect(
      firstValueFrom(TestBed.inject(SalinityAlertingApi).acknowledge(alertId)),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      firstValueFrom(
        TestBed.inject(FarmManagementApi).updatePlot(+shared.plot.id, {
          name: 'Changed',
          areaHectares: 1,
          latitude: -11.4,
          longitude: -77.2,
        }),
      ),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('lets the invitee accept a pending invitation and explains an expired one', async () => {
    const family = await login(DEMO_ACCOUNTS.farmer3);
    const received = family.received();
    const pending = received.find((item) => item.status === 'PENDING')!;
    const expired = received.find((item) => item.status === 'EXPIRED')!;
    expect(pending.farmerName).toBe('Elena Ramos');
    expect(expired.farmerName).toBe('Carla Mendoza');

    const page = await open('/app/family-plots', FamilyPlots);
    expect(page.root.textContent).toContain('Invitations for you');
    expect(page.root.textContent).toContain('Expired on');

    await expect(
      firstValueFrom(TestBed.inject(FamilyApi).accept(+expired.id)),
    ).rejects.toMatchObject({
      status: 410,
      error: { message: 'La invitación venció. Pide al productor que te envíe una nueva.' },
    });
    expect(await family.accept(expired.id)).toBe('expired');
    expect(en.family.acceptExpired).toBe(
      'The invitation expired. Ask the farmer to send you a new one.',
    );

    expect(await family.accept(pending.id)).toBe('accepted');
    expect(family.sharedPlots().map((entry) => entry.plot.name)).toEqual([
      'Sector Norte',
      'La Quebrada',
    ]);
    // Accepting twice: the invitation is no longer pending (409).
    await expect(
      firstValueFrom(TestBed.inject(FamilyApi).accept(+pending.id)),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('refuses an invitation accepted by someone else (403)', async () => {
    const family = await login(DEMO_ACCOUNTS.farmer2);
    const toRosa = family.sent()[0];
    expect(toRosa.inviteeEmail).toBe(DEMO_ACCOUNTS.farmer3);
    await expect(
      firstValueFrom(TestBed.inject(FamilyApi).accept(+toRosa.id)),
    ).rejects.toMatchObject({ status: 403 });
  });
});
