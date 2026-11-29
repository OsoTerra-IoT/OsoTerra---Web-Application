import {
  AdvisoryLinkResource,
  ApiAlertSeverity,
  CalibrationRecordResource,
  CorrectiveActionResource,
  CropResource,
  DeviceResource,
  FamilyInvitationResource,
  FarmResource,
  PlotResource,
  SalinityAlertResource,
  SoilReadingResource,
  SubscriptionPlanResource,
  PlotReportResource,
  SubscriptionResource,
  UserAccountResource,
} from '../api.types';

/** Password shared by the demo accounts of the fake API. */
export const DEMO_PASSWORD = 'OsoTerra2026!';
export const DEMO_ACCOUNTS = {
  farmer: 'farmer@osoterra.demo',
  farmer2: 'farmer2@osoterra.demo',
  advisor: 'advisor@osoterra.demo',
  /** Farmer without an advisor yet, so the advisor can invite someone in the demo. */
  farmer3: 'farmer3@osoterra.demo',
  /** Advisor whose invitation to `farmer` is still pending. */
  advisor2: 'advisor2@osoterra.demo',
  /** Family member of `farmer` who accepted her invitation: reads her plots, read-only. */
  family: 'family@osoterra.demo',
} as const;
/** Days of daily readings seeded per plot. */
const SEED_DAYS = 35;
/** Days a family invitation stays open, as in the Backend. */
export const FAMILY_INVITATION_DAYS = 7;

export interface FakeAccount extends UserAccountResource {
  password: string;
}
/** Stored advisory link; the API fills the parties' names and emails when it answers. */
export type FakeAdvisoryLink = Omit<
  AdvisoryLinkResource,
  'advisorName' | 'advisorEmail' | 'farmerName' | 'farmerEmail'
>;
/** Stored family invitation; the API fills the farmer's name when it answers. */
export type FakeFamilyInvitation = Omit<FamilyInvitationResource, 'farmerName'>;
export interface FakeResetToken {
  token: string;
  email: string;
  expiresAt: number;
}

/**
 * Same severity rule as the Backend's `SalinityAlert`: the compensated reading divided by
 * the crop threshold gives the excess ratio; no alert at or below the threshold.
 */
export function severityFor(excessRatio: number): ApiAlertSeverity | null {
  if (excessRatio <= 1) return null;
  if (excessRatio < 1.2) return 'WATCH';
  return excessRatio < 1.5 ? 'WARNING' : 'CRITICAL';
}

/** Local date-time without offset, as Java's `LocalDateTime` serializes it. */
export function localDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}
export function localDate(date: Date): string {
  return localDateTime(date).slice(0, 10);
}

/** In-memory tables of the fake API. A page reload starts again from the seed. */
export class FakeDatabase {
  accounts: FakeAccount[] = [];
  advisoryLinks: FakeAdvisoryLink[] = [];
  familyInvitations: FakeFamilyInvitation[] = [];
  resetTokens: FakeResetToken[] = [];
  plans: SubscriptionPlanResource[] = [];
  subscriptions: SubscriptionResource[] = [];
  crops: CropResource[] = [];
  farms: FarmResource[] = [];
  plots: PlotResource[] = [];
  devices: DeviceResource[] = [];
  readings: SoilReadingResource[] = [];
  calibrations: CalibrationRecordResource[] = [];
  alerts: SalinityAlertResource[] = [];
  correctiveActions: CorrectiveActionResource[] = [];
  reports: PlotReportResource[] = [];
  private readonly sequences = new Map<string, number>();

  nextId(table: string): number {
    const next = (this.sequences.get(table) ?? 0) + 1;
    this.sequences.set(table, next);
    return next;
  }

  /** Plans and crops, with the same catalog and order as the Backend's seeders. */
  seedCatalog(): this {
    // Same catalog and order as the Backend's SubscriptionPlanSeeder and CropCatalogSeeder.
    const plan = (
      name: string,
      priceAmount: number,
      billingCycle: SubscriptionPlanResource['billingCycle'],
      maxPlots: number,
    ): SubscriptionPlanResource => ({
      id: this.nextId('plans'),
      name,
      priceAmount,
      priceCurrency: 'PEN',
      billingCycle,
      maxPlots,
      free: priceAmount === 0,
      active: true,
    });
    this.plans.push(
      plan('Free', 0, 'NONE', 2),
      plan('Basic', 29.9, 'MONTHLY', 10),
      plan('Pro', 299.9, 'ANNUAL', 50),
    );
    const catalog: [string, number, string][] = [
      ['Cebada', 8.0, 'Tolerante'],
      ['Algodón', 7.7, 'Tolerante'],
      ['Remolacha azucarera', 7.0, 'Tolerante'],
      ['Trigo', 6.0, 'Moderadamente tolerante'],
      ['Espárrago', 5.0, 'Tolerante'],
      ['Arroz', 3.0, 'Moderadamente sensible'],
      ['Tomate', 2.5, 'Moderadamente sensible'],
      ['Maíz', 1.7, 'Sensible'],
      ['Papa', 1.7, 'Sensible'],
      ['Uva', 1.5, 'Sensible'],
      ['Arándano', 1.5, 'Sensible'],
      ['Cebolla', 1.2, 'Sensible'],
      ['Palta', 1.1, 'Sensible'],
      ['Fresa', 1.0, 'Sensible'],
    ];
    for (const [commonName, salinityThresholdDsM, saltToleranceClass] of catalog)
      this.crops.push({
        id: this.nextId('crops'),
        commonName,
        scientificName: null,
        salinityThresholdDsM,
        saltToleranceClass,
        sourceReference: null,
      });
    return this;
  }

  static seeded(now = new Date()): FakeDatabase {
    const db = new FakeDatabase();
    const at = (offsetMs: number) => localDateTime(new Date(now.getTime() + offsetMs));
    const created = '2026-09-01T07:00:00';
    const account = (
      email: string,
      firstName: string,
      lastName: string,
      role: 'FARMER' | 'ADVISOR',
      province: string,
      license: string | null = null,
    ): FakeAccount => ({
      id: db.nextId('accounts'),
      email,
      firstName,
      lastName,
      role,
      professionalLicenseNumber: license,
      active: true,
      createdAt: created,
      department: 'Lima',
      province,
      password: DEMO_PASSWORD,
    });
    const elena = account(DEMO_ACCOUNTS.farmer, 'Elena', 'Ramos', 'FARMER', 'Huaral');
    const carla = account(DEMO_ACCOUNTS.farmer2, 'Carla', 'Mendoza', 'FARMER', 'Huaura');
    const diego = account(DEMO_ACCOUNTS.advisor, 'Diego', 'Torres', 'ADVISOR', 'Huaral', '123456');
    const rosa = account(DEMO_ACCOUNTS.farmer3, 'Rosa', 'Quispe', 'FARMER', 'Barranca');
    const lucia = account(DEMO_ACCOUNTS.advisor2, 'Lucía', 'Vargas', 'ADVISOR', 'Huaura', '654321');
    const luis = account(DEMO_ACCOUNTS.family, 'Luis', 'Ramos', 'FARMER', 'Huaral');
    db.accounts.push(elena, carla, diego, rosa, lucia, luis);
    // Family access: Elena shared her plots with her son Luis and invited Rosa, who has not
    // answered yet. Carla's invitation to Rosa expired, for the 410 case.
    const invitation = (
      farmerId: number,
      inviteeEmail: string,
      status: FakeFamilyInvitation['status'],
      createdOffsetDays: number,
    ): FakeFamilyInvitation => {
      const createdAt = new Date(now.getTime() + createdOffsetDays * 86_400_000);
      return {
        id: db.nextId('familyInvitations'),
        farmerId,
        inviteeEmail,
        status,
        createdAt: localDateTime(createdAt),
        expiresAt: localDateTime(
          new Date(createdAt.getTime() + FAMILY_INVITATION_DAYS * 86_400_000),
        ),
      };
    };
    db.familyInvitations.push(
      invitation(elena.id, luis.email, 'ACCEPTED', -20),
      invitation(elena.id, rosa.email, 'PENDING', -2),
      invitation(carla.id, rosa.email, 'PENDING', -10),
    );
    for (const farmer of [elena, carla])
      db.advisoryLinks.push({
        id: db.nextId('advisoryLinks'),
        advisorId: diego.id,
        farmerId: farmer.id,
        status: 'ACCEPTED',
        requestedAt: created,
        respondedAt: created,
      });
    db.advisoryLinks.push({
      id: db.nextId('advisoryLinks'),
      advisorId: lucia.id,
      farmerId: elena.id,
      status: 'PENDING',
      requestedAt: at(-86_400_000),
      respondedAt: null,
    });

    db.seedCatalog();
    const crop = (name: string) => db.crops.find((candidate) => candidate.commonName === name)!;

    db.subscriptions.push(
      {
        id: db.nextId('subscriptions'),
        userAccountId: elena.id,
        subscriptionPlanId: 1,
        status: 'ACTIVE',
        quotaTotal: 2,
        quotaConsumed: 2,
        periodStartDate: '2026-09-01',
        periodEndDate: null,
        createdAt: created,
      },
      {
        id: db.nextId('subscriptions'),
        userAccountId: carla.id,
        subscriptionPlanId: 2,
        status: 'ACTIVE',
        quotaTotal: 10,
        quotaConsumed: 2,
        // A monthly period around today, so the demo plan never shows as expired.
        periodStartDate: localDate(new Date(now.getTime() - 15 * 86_400_000)),
        periodEndDate: localDate(new Date(now.getTime() + 15 * 86_400_000)),
        createdAt: created,
      },
    );

    const farm = (ownerId: number, name: string, province: string, district: string) => {
      const record: FarmResource = {
        id: db.nextId('farms'),
        ownerId,
        name,
        department: 'Lima',
        province,
        district,
        createdAt: created,
      };
      db.farms.push(record);
      return record;
    };
    const santaRosa = farm(elena.id, 'Santa Rosa', 'Huaral', 'Aucallama');
    const losOlivos = farm(carla.id, 'Los Olivos', 'Huaura', 'Huacho');
    const plotSeeds: [FarmResource, string, string, number, number, number][] = [
      [santaRosa, 'Sector Norte', 'Palta', -11.49, -77.21, 4.2],
      [santaRosa, 'La Quebrada', 'Uva', -11.5, -77.2, 2.8],
      [losOlivos, 'Campo Este', 'Arándano', -11.07, -77.59, 6.5],
      [losOlivos, 'El Mirador', 'Uva', -11.08, -77.58, 3.1],
    ];
    // Latest compensated EC per plot: critical, normal, watch and warning.
    const baseConductivity = [1.72, 0.9, 1.6, 1.88];
    plotSeeds.forEach(([owner, name, cropName, latitude, longitude, areaHectares], index) => {
      const plot: PlotResource = {
        id: db.nextId('plots'),
        farmId: owner.id,
        cropId: crop(cropName).id,
        name,
        areaHectares,
        latitude,
        longitude,
        active: true,
        createdAt: created,
      };
      db.plots.push(plot);
      const offline = index === 3;
      const device: DeviceResource = {
        id: db.nextId('devices'),
        plotId: plot.id,
        activationCode: `OT-240${index + 1}`,
        status: offline ? 'OFFLINE' : 'ACTIVE',
        calibrationFactor: 1,
        batteryLevel: [87, 64, 92, 18][index],
        firmwareVersion: '1.4.2',
        readingIntervalMinutes: 15,
        lastSeenAt: at(offline ? -7_200_000 : -300_000),
        createdAt: created,
      };
      db.devices.push(device);
      const batchId = db.nextId('batches');
      // 35 daily readings: enough history for the salinity trend (30 or more readings).
      for (let day = 0; day < SEED_DAYS; day++) {
        const temperatureCelsius = +(23 + index + Math.sin(day) * 2).toFixed(1);
        const compensated = +(
          baseConductivity[index] +
          (day - (SEED_DAYS - 1)) * 0.02 +
          Math.sin(day) * 0.04
        ).toFixed(2);
        const factor = 1 / (1 + 0.02 * (temperatureCelsius - 25));
        const capturedAt = at(-(SEED_DAYS - 1 - day) * 86_400_000 - 300_000);
        db.readings.push({
          id: db.nextId('readings'),
          deviceId: device.id,
          plotId: plot.id,
          readingBatchId: batchId,
          rawConductivityDsM: +(compensated / factor).toFixed(2),
          compensatedConductivityDsM: compensated,
          compensationFactor: +factor.toFixed(4),
          moisturePercentage: +(34 + index * 2 + Math.cos(day) * 4).toFixed(1),
          temperatureCelsius,
          capturedAt,
          storedAt: capturedAt,
        });
      }
      const latest = db.readings.at(-1)!;
      const threshold = crop(cropName).salinityThresholdDsM;
      const ratio = +(latest.compensatedConductivityDsM / threshold).toFixed(4);
      const severity = severityFor(ratio);
      if (!severity) return;
      const acknowledged = severity === 'WATCH';
      db.alerts.push({
        id: db.nextId('alerts'),
        plotId: plot.id,
        soilReadingId: latest.id,
        observedConductivityDsM: latest.compensatedConductivityDsM,
        appliedThresholdDsM: threshold,
        excessRatio: ratio,
        severity,
        status: acknowledged ? 'ACKNOWLEDGED' : 'OPEN',
        acknowledgedBy: acknowledged ? diego.id : null,
        acknowledgedAt: acknowledged ? at(-43_200_000) : null,
        generatedAt: at(-(index + 1) * 3_600_000),
      });
    });
    return db;
  }
}
