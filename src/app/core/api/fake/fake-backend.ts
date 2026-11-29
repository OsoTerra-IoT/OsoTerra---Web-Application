import {
  AdvisoryLinkResource,
  ApiCorrectiveActionType,
  ApiError,
  DeviceResource,
  FamilyInvitationResource,
  FarmResource,
  PlotResource,
  RegisterCalibrationRecordResource,
  RegisterCorrectiveActionResource,
  RegisterFarmResource,
  RegisterPlotResource,
  SalinityAlertResource,
  SignUpResource,
  GeneratePlotReportResource,
  SubscriptionResource,
  UserAccountResource,
} from '../api.types';
import {
  FAMILY_INVITATION_DAYS,
  FakeAccount,
  FakeAdvisoryLink,
  FakeDatabase,
  FakeFamilyInvitation,
  localDate,
  localDateTime,
} from './fake-database';

export interface FakeRequest {
  method: string;
  /** Path below the API base URL, e.g. `/plots/3`. */
  path: string;
  params: URLSearchParams;
  body: unknown;
  authorization: string | null;
}
export interface FakeResponse {
  status: number;
  body: unknown;
}

class HttpFailure extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

type Handler = (request: FakeRequest, match: RegExpMatchArray) => FakeResponse;
const ok = (body: unknown): FakeResponse => ({ status: 200, body });
const created = (body: unknown): FakeResponse => ({ status: 201, body });
const CORRECTIVE_ACTIONS: ApiCorrectiveActionType[] = [
  'LEACHING',
  'DRAINAGE_IMPROVEMENT',
  'IRRIGATION_ADJUSTMENT',
  'SOIL_AMENDMENT',
  'CROP_ROTATION',
];
const TOKEN_PREFIX = 'fake-jwt.';

/**
 * In-browser implementation of the OsoSense `/api/v1` contract over {@link FakeDatabase}.
 * It answers with the Backend's status codes and resource shapes, and applies the access
 * rules the platform needs: farmers see their own farms, advisors see farms of farmers who
 * accepted their advisory link.
 */
export class FakeBackend {
  private readonly routes: [string, RegExp, Handler][] = [
    ['POST', /^\/auth\/signup$/, (request) => this.signUp(request)],
    ['POST', /^\/auth\/signin$/, (request) => this.signIn(request)],
    ['POST', /^\/auth\/password-reset-requests$/, (request) => this.requestReset(request)],
    ['POST', /^\/auth\/password-resets$/, (request) => this.resetPassword(request)],
    ['GET', /^\/users\/me$/, (request) => ok(this.publicAccount(this.caller(request)))],
    ['GET', /^\/users\/me\/linked-accounts$/, (request) => this.linkedAccounts(request)],
    ['POST', /^\/advisory-links$/, (request) => this.requestLink(request)],
    ['GET', /^\/advisory-links\/mine$/, (request) => this.myLinks(request)],
    ['POST', /^\/advisory-links\/(\d+)\/(acceptance|revocation)$/, (r, m) => this.answerLink(r, m)],
    ['POST', /^\/family-invitations$/, (request) => this.inviteFamily(request)],
    ['GET', /^\/family-invitations$/, (request) => this.familyInvitationsOf(request)],
    [
      'POST',
      /^\/family-invitations\/(\d+)\/acceptance$/,
      (r, m) => this.acceptFamilyInvitation(r, +m[1]),
    ],
    ['DELETE', /^\/family-invitations\/(\d+)$/, (r, m) => this.revokeFamilyInvitation(r, +m[1])],
    ['GET', /^\/shared-plots$/, (request) => this.sharedPlots(request)],
    ['GET', /^\/subscription-plans$/, () => ok(this.db.plans)],
    ['GET', /^\/subscriptions\/mine$/, (request) => this.mySubscriptions(request)],
    ['POST', /^\/subscriptions$/, (request) => this.subscribe(request)],
    ['POST', /^\/subscriptions\/(\d+)\/cancellation$/, (r, m) => this.cancelSubscription(r, +m[1])],
    ['GET', /^\/crops$/, () => ok(this.db.crops)],
    ['GET', /^\/farms\/mine$/, (request) => this.farmsOf(request, this.caller(request).id)],
    ['GET', /^\/farms$/, (request) => this.farmsOf(request, this.numberParam(request, 'ownerId'))],
    ['POST', /^\/farms$/, (request) => this.registerFarm(request)],
    ['PUT', /^\/farms\/(\d+)$/, (request, match) => this.updateFarm(request, +match[1])],
    ['GET', /^\/plots$/, (request) => this.plotsOf(request)],
    ['GET', /^\/plots\/(\d+)$/, (request, match) => ok(this.readablePlot(request, +match[1]))],
    ['POST', /^\/plots$/, (request) => this.registerPlot(request)],
    ['PUT', /^\/plots\/(\d+)$/, (request, match) => this.updatePlot(request, +match[1])],
    ['POST', /^\/plots\/(\d+)\/crop$/, (request, match) => this.assignCrop(request, +match[1])],
    ['GET', /^\/devices$/, (request) => this.devicesOf(request)],
    ['POST', /^\/devices$/, (request) => this.registerDevice(request)],
    ['POST', /^\/devices\/(\d+)\/attachment$/, (r, m) => this.attachDevice(r, +m[1])],
    ['GET', /^\/soil-readings$/, (request) => this.readingsOf(request)],
    ['GET', /^\/calibration-records$/, (request) => this.calibrationsOf(request)],
    ['POST', /^\/calibration-records$/, (request) => this.registerCalibration(request)],
    ['GET', /^\/salinity-alerts$/, (request) => this.alertsOf(request)],
    ['GET', /^\/salinity-alerts\/(\d+)$/, (r, m) => ok(this.readableAlert(r, +m[1]))],
    ['POST', /^\/salinity-alerts\/(\d+)\/acknowledgement$/, (r, m) => this.acknowledge(r, +m[1])],
    ['GET', /^\/salinity-alerts\/(\d+)\/corrective-actions$/, (r, m) => this.actionsOf(r, +m[1])],
    [
      'POST',
      /^\/salinity-alerts\/(\d+)\/corrective-actions$/,
      (r, m) => this.registerAction(r, +m[1]),
    ],
    ['POST', /^\/plot-reports$/, (request) => this.generateReport(request)],
    ['GET', /^\/plot-reports$/, (request) => this.reportsOf(request)],
    ['GET', /^\/plot-reports\/(\d+)\/export$/, (r, m) => this.exportReport(r, +m[1])],
    ['GET', /^\/plot-comparisons$/, (request) => this.comparePlots(request)],
  ];

  constructor(
    readonly db: FakeDatabase,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  /**
   * True while a GET is answered: family members who accepted an invitation may read the
   * farmer's plots, readings and alerts, but never change them.
   */
  private readOnly = false;

  handle(request: FakeRequest): FakeResponse {
    this.readOnly = request.method === 'GET';
    try {
      for (const [method, pattern, handler] of this.routes) {
        const match = request.path.match(pattern);
        if (match && method === request.method) return handler(request, match);
      }
      throw new HttpFailure(404, `No fake API route for ${request.method} ${request.path}`);
    } catch (error) {
      if (!(error instanceof HttpFailure)) throw error;
      const body: ApiError = { message: error.message, fieldErrors: error.fieldErrors };
      return { status: error.status, body };
    }
  }

  // Identity and Access Management
  private signUp(request: FakeRequest): FakeResponse {
    const body = this.body<SignUpResource>(request);
    const email = this.email(body.email);
    const errors: Record<string, string> = {};
    if (!email) errors['email'] = 'must be a well-formed email address';
    if (!body.password || body.password.length < 8) errors['password'] = 'size must be at least 8';
    if (!body.firstName?.trim()) errors['firstName'] = 'must not be blank';
    if (!body.lastName?.trim()) errors['lastName'] = 'must not be blank';
    if (body.role !== 'FARMER' && body.role !== 'ADVISOR')
      errors['role'] = 'must be FARMER or ADVISOR';
    if (Object.keys(errors).length)
      throw new HttpFailure(400, 'The request has invalid fields', errors);
    const license = body.professionalLicenseNumber?.trim() || null;
    if (body.role === 'ADVISOR' && !license)
      throw new HttpFailure(400, 'An advisor account requires a professional license');
    if (body.role === 'FARMER' && license)
      throw new HttpFailure(400, 'A farmer account must not have a professional license');
    if (this.db.accounts.some((account) => account.email === email))
      throw new HttpFailure(409, 'An account with this email already exists');
    const account: FakeAccount = {
      id: this.db.nextId('accounts'),
      email,
      firstName: body.firstName.trim(),
      lastName: body.lastName.trim(),
      role: body.role,
      professionalLicenseNumber: license,
      active: true,
      createdAt: this.now(),
      department: body.department?.trim(),
      province: body.province?.trim(),
      password: body.password,
    };
    this.db.accounts.push(account);
    return created(this.publicAccount(account));
  }

  private signIn(request: FakeRequest): FakeResponse {
    const body = this.body<{ email: string; password: string }>(request);
    const account = this.db.accounts.find(
      (candidate) => candidate.email === this.email(body.email),
    );
    if (!account || account.password !== body.password)
      throw new HttpFailure(401, 'Invalid email or password');
    const token = `${TOKEN_PREFIX}${account.id}.${Math.random().toString(36).slice(2)}`;
    const expiresAt = new Date(this.clock() + 3_600_000).toISOString();
    return ok({ token, expiresAt, user: this.publicAccount(account) });
  }

  /** Always 202, so the response never reveals whether an email is registered. */
  private requestReset(request: FakeRequest): FakeResponse {
    const email = this.email(this.body<{ email: string }>(request).email);
    const account = this.db.accounts.find((candidate) => candidate.email === email);
    if (!account) return { status: 202, body: {} };
    this.db.resetTokens = this.db.resetTokens.filter((entry) => entry.email !== email);
    const token = crypto.randomUUID();
    this.db.resetTokens.push({ token, email, expiresAt: this.clock() + 15 * 60_000 });
    return { status: 202, body: { demoResetToken: token } };
  }

  private resetPassword(request: FakeRequest): FakeResponse {
    const body = this.body<{ token: string; newPassword: string }>(request);
    const entry = this.db.resetTokens.find((candidate) => candidate.token === body.token);
    if (!entry || entry.expiresAt <= this.clock())
      throw new HttpFailure(400, 'The reset token is invalid or has expired');
    if (!body.newPassword || body.newPassword.length < 8)
      throw new HttpFailure(400, 'The request has invalid fields', {
        newPassword: 'size must be at least 8',
      });
    const account = this.db.accounts.find((candidate) => candidate.email === entry.email)!;
    account.password = body.newPassword;
    this.db.resetTokens = this.db.resetTokens.filter((candidate) => candidate !== entry);
    return { status: 204, body: null };
  }

  private linkedAccounts(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    const ids = this.db.advisoryLinks
      .filter((link) => link.status === 'ACCEPTED')
      .filter((link) => (caller.role === 'ADVISOR' ? link.advisorId : link.farmerId) === caller.id)
      .map((link) => (caller.role === 'ADVISOR' ? link.farmerId : link.advisorId));
    return ok(
      this.db.accounts
        .filter((account) => ids.includes(account.id))
        .map((account) => this.publicAccount(account)),
    );
  }

  /** An advisor invites a farmer by email (or by the legacy `farmerId`). */
  private requestLink(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    if (caller.role !== 'ADVISOR')
      throw new HttpFailure(409, 'Only an advisor can request an advisory link');
    const body = this.body<{ farmerEmail?: string; farmerId?: number }>(request);
    const email = body.farmerEmail === undefined ? '' : this.email(body.farmerEmail);
    if (body.farmerEmail !== undefined && !email)
      throw new HttpFailure(400, 'The request has invalid fields', {
        farmerEmail: 'must be a well-formed email address',
      });
    const account = this.db.accounts.find((candidate) =>
      email ? candidate.email === email : candidate.id === Number(body.farmerId),
    );
    if (!account || (account.role !== 'FARMER' && !email))
      throw new HttpFailure(404, `Farmer not found for ${email || `id ${body.farmerId}`}`);
    if (account.role !== 'FARMER')
      throw new HttpFailure(409, 'The account of this email is not a farmer');
    if (
      this.db.advisoryLinks.some(
        (link) =>
          link.advisorId === caller.id && link.farmerId === account.id && link.status !== 'REVOKED',
      )
    )
      throw new HttpFailure(409, 'An advisory link with this farmer already exists');
    const link: FakeAdvisoryLink = {
      id: this.db.nextId('advisoryLinks'),
      advisorId: caller.id,
      farmerId: account.id,
      status: 'PENDING',
      requestedAt: this.now(),
      respondedAt: null,
    };
    this.db.advisoryLinks.push(link);
    return created(this.linkResource(link));
  }

  /** Pending and accepted links where the caller is a party, newest first. */
  private myLinks(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    return ok(
      this.db.advisoryLinks
        .filter((link) => link.status !== 'REVOKED')
        .filter((link) => link.advisorId === caller.id || link.farmerId === caller.id)
        .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt) || b.id - a.id)
        .map((link) => this.linkResource(link)),
    );
  }

  private answerLink(request: FakeRequest, match: RegExpMatchArray): FakeResponse {
    const caller = this.caller(request);
    const link = this.db.advisoryLinks.find((candidate) => candidate.id === +match[1]);
    if (!link) throw new HttpFailure(404, `Advisory link not found for id ${match[1]}`);
    if (match[2] === 'acceptance') {
      if (link.farmerId !== caller.id) throw new HttpFailure(403, 'Only the farmer can accept');
      if (link.status !== 'PENDING')
        throw new HttpFailure(409, 'Only a pending link can be accepted');
      link.status = 'ACCEPTED';
    } else {
      if (link.farmerId !== caller.id && link.advisorId !== caller.id)
        throw new HttpFailure(403, 'Only a party of the link can revoke it');
      if (link.status === 'REVOKED')
        throw new HttpFailure(409, 'The advisory link is already revoked');
      link.status = 'REVOKED';
    }
    link.respondedAt = this.now();
    return ok(this.linkResource(link));
  }

  private linkResource(link: FakeAdvisoryLink): AdvisoryLinkResource {
    const party = (id: number) => this.db.accounts.find((account) => account.id === id);
    const advisor = party(link.advisorId);
    const farmer = party(link.farmerId);
    return {
      ...link,
      advisorName: `${advisor?.firstName ?? ''} ${advisor?.lastName ?? ''}`.trim(),
      advisorEmail: advisor?.email ?? '',
      farmerName: `${farmer?.firstName ?? ''} ${farmer?.lastName ?? ''}`.trim(),
      farmerEmail: farmer?.email ?? '',
    };
  }

  // Family access (US14)
  /** A farmer invites a family member by email; the invitation is open for seven days. */
  private inviteFamily(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    if (caller.role !== 'FARMER')
      throw new HttpFailure(403, 'Only a farmer can invite a family member');
    const email = this.email(this.body<{ inviteeEmail?: string }>(request).inviteeEmail);
    if (!email)
      throw new HttpFailure(400, 'The request has invalid fields', {
        inviteeEmail: 'must be a well-formed email address',
      });
    if (email === caller.email) throw new HttpFailure(400, 'You cannot invite yourself');
    if (
      this.db.familyInvitations.some(
        (item) =>
          item.farmerId === caller.id &&
          item.inviteeEmail === email &&
          ['PENDING', 'ACCEPTED'].includes(this.familyStatus(item)),
      )
    )
      throw new HttpFailure(409, 'This email already has an open invitation');
    const createdAt = new Date(this.clock());
    const invitation: FakeFamilyInvitation = {
      id: this.db.nextId('familyInvitations'),
      farmerId: caller.id,
      inviteeEmail: email,
      status: 'PENDING',
      createdAt: localDateTime(createdAt),
      expiresAt: localDateTime(new Date(createdAt.getTime() + FAMILY_INVITATION_DAYS * 86_400_000)),
    };
    this.db.familyInvitations.push(invitation);
    return created(this.familyResource(invitation));
  }

  /** Sent as farmer and received at the caller's email, newest first. */
  private familyInvitationsOf(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    return ok(
      this.db.familyInvitations
        .filter((item) => item.farmerId === caller.id || item.inviteeEmail === caller.email)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
        .map((item) => this.familyResource(item)),
    );
  }

  private acceptFamilyInvitation(request: FakeRequest, id: number): FakeResponse {
    const caller = this.caller(request);
    const invitation = this.familyInvitation(id);
    if (invitation.inviteeEmail !== caller.email)
      throw new HttpFailure(403, 'Only the invited person can accept this invitation');
    const status = this.familyStatus(invitation);
    if (status === 'EXPIRED') {
      invitation.status = 'EXPIRED';
      throw new HttpFailure(410, 'La invitación venció. Pide al productor que te envíe una nueva.');
    }
    if (status !== 'PENDING')
      throw new HttpFailure(409, 'Only a pending invitation can be accepted');
    invitation.status = 'ACCEPTED';
    return ok(this.familyResource(invitation));
  }

  private revokeFamilyInvitation(request: FakeRequest, id: number): FakeResponse {
    const caller = this.caller(request);
    const invitation = this.familyInvitation(id);
    if (invitation.farmerId !== caller.id)
      throw new HttpFailure(403, 'Only the farmer who sent the invitation can revoke it');
    if (invitation.status === 'REVOKED')
      throw new HttpFailure(409, 'The invitation is already revoked');
    invitation.status = 'REVOKED';
    return { status: 204, body: null };
  }

  /** Plots of every farmer whose invitation the caller accepted. */
  private sharedPlots(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    const owners = this.sharingFarmersOf(caller);
    const farmIds = this.db.farms
      .filter((farm) => owners.includes(farm.ownerId))
      .map((farm) => farm.id);
    return ok(this.db.plots.filter((plot) => plot.active && farmIds.includes(plot.farmId)));
  }

  private familyInvitation(id: number): FakeFamilyInvitation {
    const invitation = this.db.familyInvitations.find((item) => item.id === id);
    if (!invitation) throw new HttpFailure(404, `Family invitation not found for id ${id}`);
    return invitation;
  }

  /** A pending invitation past its expiry date is expired. */
  private familyStatus(invitation: FakeFamilyInvitation): FakeFamilyInvitation['status'] {
    return invitation.status === 'PENDING' && invitation.expiresAt <= this.now()
      ? 'EXPIRED'
      : invitation.status;
  }

  private familyResource(invitation: FakeFamilyInvitation): FamilyInvitationResource {
    const farmer = this.db.accounts.find((account) => account.id === invitation.farmerId);
    return {
      ...invitation,
      status: this.familyStatus(invitation),
      farmerName: `${farmer?.firstName ?? ''} ${farmer?.lastName ?? ''}`.trim(),
    };
  }

  private sharingFarmersOf(caller: FakeAccount): number[] {
    return this.db.familyInvitations
      .filter((item) => item.inviteeEmail === caller.email && item.status === 'ACCEPTED')
      .map((item) => item.farmerId);
  }

  // Subscription and Billing
  /** `quotaConsumed` is the owner's active plots, as the Backend counts them. */
  private mySubscriptions(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    return ok(
      this.db.subscriptions
        .filter((item) => item.userAccountId === caller.id)
        .map((item) => this.withQuota(item)),
    );
  }

  /**
   * A free plan activates at once; a paid plan waits for the payment, which the fake API does
   * not take (the Backend activates it when the payment provider's webhook arrives).
   */
  private subscribe(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    const planId = Number(this.body<{ subscriptionPlanId: number }>(request).subscriptionPlanId);
    if (!Number.isInteger(planId))
      throw new HttpFailure(400, 'The request has invalid fields', {
        subscriptionPlanId: 'must not be null',
      });
    const plan = this.db.plans.find((candidate) => candidate.id === planId);
    if (!plan) throw new HttpFailure(404, `Subscription plan not found for id ${planId}`);
    const today = new Date(this.clock()).toISOString().slice(0, 10);
    const subscription: SubscriptionResource = {
      id: this.db.nextId('subscriptions'),
      userAccountId: caller.id,
      subscriptionPlanId: plan.id,
      status: plan.free ? 'ACTIVE' : 'PENDING_PAYMENT',
      quotaTotal: plan.maxPlots,
      quotaConsumed: 0,
      periodStartDate: today,
      periodEndDate: null,
      createdAt: this.now(),
    };
    this.db.subscriptions.push(subscription);
    return created(this.withQuota(subscription));
  }

  private cancelSubscription(request: FakeRequest, id: number): FakeResponse {
    const caller = this.caller(request);
    const subscription = this.db.subscriptions.find((candidate) => candidate.id === id);
    if (!subscription) throw new HttpFailure(404, `Subscription not found for id ${id}`);
    if (subscription.userAccountId !== caller.id)
      throw new HttpFailure(403, `Subscription ${id} belongs to another account`);
    if (subscription.status === 'CANCELLED')
      throw new HttpFailure(409, 'The subscription is already cancelled');
    subscription.status = 'CANCELLED';
    return ok(this.withQuota(subscription));
  }

  private withQuota(subscription: SubscriptionResource): SubscriptionResource {
    return {
      ...subscription,
      quotaConsumed: this.activePlotsOf(subscription.userAccountId),
    };
  }

  private activePlotsOf(ownerId: number): number {
    const farmIds = this.db.farms.filter((farm) => farm.ownerId === ownerId).map((farm) => farm.id);
    return this.db.plots.filter((plot) => plot.active && farmIds.includes(plot.farmId)).length;
  }

  /** The largest quota among the owner's active subscriptions; none means no limit. */
  private plotLimitOf(ownerId: number): number | undefined {
    const today = new Date(this.clock()).toISOString().slice(0, 10);
    const limits = this.db.subscriptions
      .filter(
        (item) =>
          item.userAccountId === ownerId &&
          item.status === 'ACTIVE' &&
          (item.periodEndDate === null || item.periodEndDate >= today),
      )
      .map((item) => item.quotaTotal);
    if (limits.length) return Math.max(...limits);
    // Like the Backend: without an active subscription the free plan's limit applies.
    const free = this.db.plans
      .filter((plan) => plan.free && plan.active)
      .map((plan) => plan.maxPlots);
    return free.length ? Math.min(...free) : undefined;
  }

  // Farm Management
  private farmsOf(request: FakeRequest, ownerId: number): FakeResponse {
    const caller = this.caller(request);
    if (!this.canRead(caller, ownerId))
      throw new HttpFailure(403, `No active advisory link with farmer ${ownerId}`);
    return ok(this.db.farms.filter((farm) => farm.ownerId === ownerId));
  }

  private registerFarm(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    if (caller.role !== 'FARMER') throw new HttpFailure(403, 'Only farmers register farms');
    const body = this.farmBody(request);
    const farm: FarmResource = {
      id: this.db.nextId('farms'),
      ownerId: caller.id,
      ...body,
      createdAt: this.now(),
    };
    this.db.farms.push(farm);
    return created(farm);
  }

  private updateFarm(request: FakeRequest, id: number): FakeResponse {
    const farm = this.ownedFarm(request, id);
    Object.assign(farm, this.farmBody(request));
    return ok(farm);
  }

  private plotsOf(request: FakeRequest): FakeResponse {
    const farmId = this.numberParam(request, 'farmId');
    this.readableFarm(request, farmId);
    return ok(this.db.plots.filter((plot) => plot.farmId === farmId));
  }

  private registerPlot(request: FakeRequest): FakeResponse {
    const body = this.body<RegisterPlotResource>(request);
    const farm = this.ownedFarm(request, Number(body.farmId));
    const limit = this.plotLimitOf(farm.ownerId);
    const active = this.activePlotsOf(farm.ownerId);
    if (limit !== undefined && active >= limit)
      throw new HttpFailure(
        409,
        `The subscription plan allows ${limit} active plots and you already have ${active}`,
      );
    const plot: PlotResource = {
      id: this.db.nextId('plots'),
      farmId: Number(body.farmId),
      cropId: null,
      ...this.plotDetails(body),
      active: true,
      createdAt: this.now(),
    };
    this.db.plots.push(plot);
    return created(plot);
  }

  private updatePlot(request: FakeRequest, id: number): FakeResponse {
    const plot = this.ownedPlot(request, id);
    Object.assign(plot, this.plotDetails(this.body<RegisterPlotResource>(request)));
    return ok(plot);
  }

  private assignCrop(request: FakeRequest, id: number): FakeResponse {
    const plot = this.ownedPlot(request, id);
    const cropId = Number(this.body<{ cropId: number }>(request).cropId);
    if (!this.db.crops.some((crop) => crop.id === cropId))
      throw new HttpFailure(404, `Crop not found for id ${cropId}`);
    plot.cropId = cropId;
    return ok(plot);
  }

  private devicesOf(request: FakeRequest): FakeResponse {
    const plot = this.readablePlot(request, this.numberParam(request, 'plotId'));
    return ok(this.db.devices.filter((device) => device.plotId === plot.id));
  }

  /** A factory-provisioned device starts unassigned, as in the Backend. */
  private registerDevice(request: FakeRequest): FakeResponse {
    this.caller(request);
    const code = this.body<{ activationCode: string }>(request).activationCode?.trim();
    if (!code)
      throw new HttpFailure(400, 'The request has invalid fields', {
        activationCode: 'must not be blank',
      });
    if (this.db.devices.some((device) => device.activationCode === code))
      throw new HttpFailure(409, 'A device already exists for this activation code');
    const device: DeviceResource = {
      id: this.db.nextId('devices'),
      plotId: null,
      activationCode: code,
      status: 'UNASSIGNED',
      calibrationFactor: 1,
      batteryLevel: null,
      firmwareVersion: null,
      readingIntervalMinutes: 30,
      lastSeenAt: null,
      createdAt: this.now(),
    };
    this.db.devices.push(device);
    return created(device);
  }

  private attachDevice(request: FakeRequest, id: number): FakeResponse {
    const device = this.db.devices.find((candidate) => candidate.id === id);
    if (!device) throw new HttpFailure(404, `Device not found for id ${id}`);
    const plot = this.ownedPlot(request, Number(this.body<{ plotId: number }>(request).plotId));
    if (device.status !== 'UNASSIGNED')
      throw new HttpFailure(409, 'Only an unassigned device can be attached to a plot');
    device.plotId = plot.id;
    device.status = 'ACTIVE';
    return ok(device);
  }

  // Soil Monitoring
  private readingsOf(request: FakeRequest): FakeResponse {
    const plot = this.readablePlot(request, this.numberParam(request, 'plotId'));
    return ok(this.db.readings.filter((reading) => reading.plotId === plot.id));
  }

  private generateReport(request: FakeRequest): FakeResponse {
    const body = request.body as GeneratePlotReportResource;
    const plot = this.readablePlot(request, body.plotId);
    if (!body.periodStart || !body.periodEnd || body.periodStart > body.periodEnd)
      throw new HttpFailure(400, 'The report period is invalid');
    const report = {
      id: this.db.nextId('reports'),
      plotId: plot.id,
      generatedBy: this.caller(request).id,
      periodStartDate: body.periodStart,
      periodEndDate: body.periodEnd,
      generatedAt: this.now(),
    };
    this.db.reports.push(report);
    return created(report);
  }

  /** Mirrors the Backend's PlotComparisonController: 2 to 4 readable plots, ECe per day range. */
  private comparePlots(request: FakeRequest): FakeResponse {
    const plotIds = request.params.getAll('plotIds').map(Number);
    const start = request.params.get('periodStart') ?? '';
    const end = request.params.get('periodEnd') ?? '';
    if (plotIds.length < 2 || plotIds.length > 4)
      throw new HttpFailure(400, 'A comparison requires between 2 and 4 plots');
    return ok(
      plotIds.map((plotId) => {
        const plot = this.readablePlot(request, plotId);
        const points = this.db.readings
          .filter((reading) => reading.plotId === plot.id)
          .filter((reading) => {
            const day = reading.capturedAt.slice(0, 10);
            return day >= start && day <= end;
          })
          .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
          .map((reading) => ({
            capturedAt: reading.capturedAt,
            compensatedConductivityDsM: reading.compensatedConductivityDsM,
          }));
        return { plotId: plot.id, plotName: plot.name, points };
      }),
    );
  }

  private reportsOf(request: FakeRequest): FakeResponse {
    const plot = this.readablePlot(request, this.numberParam(request, 'plotId'));
    return ok(this.db.reports.filter((report) => report.plotId === plot.id));
  }

  /** A one-page placeholder PDF: the real one is drawn by the Backend's PdfReportExporter. */
  private exportReport(request: FakeRequest, id: number): FakeResponse {
    const report = this.db.reports.find((item) => item.id === id);
    if (!report) throw new HttpFailure(404, `Plot report not found for id ${id}`);
    this.readablePlot(request, report.plotId);
    return ok(
      new Blob(
        [
          `%PDF-1.4
% OsoSense plot report ${id} (${report.periodStartDate} - ${report.periodEndDate})
%%EOF
`,
        ],
        { type: 'application/pdf' },
      ),
    );
  }

  private calibrationsOf(request: FakeRequest): FakeResponse {
    const device = this.readableDevice(request, this.numberParam(request, 'deviceId'));
    return ok(this.db.calibrations.filter((record) => record.deviceId === device.id));
  }

  private registerCalibration(request: FakeRequest): FakeResponse {
    const caller = this.caller(request);
    if (caller.role !== 'ADVISOR') throw new HttpFailure(403, 'Only advisors record calibrations');
    const body = this.body<RegisterCalibrationRecordResource>(request);
    const device = this.readableDevice(request, Number(body.deviceId));
    const lab = Number(body.labConductivityDsM);
    const sensor = Number(body.deviceReadingAtSampling);
    if (!(lab >= 0) || !(sensor > 0) || !body.laboratoryName?.trim() || !body.samplingDate)
      throw new HttpFailure(400, 'The request has invalid fields');
    const record = {
      id: this.db.nextId('calibrations'),
      deviceId: device.id,
      labConductivityDsM: lab,
      samplingDate: body.samplingDate,
      laboratoryName: body.laboratoryName.trim(),
      deviceReadingAtSampling: sensor,
      resultingFactor: +(lab / sensor).toFixed(4),
      registeredAt: this.now(),
    };
    this.db.calibrations.push(record);
    return created(record);
  }

  // Salinity Alerting
  private alertsOf(request: FakeRequest): FakeResponse {
    const plot = this.readablePlot(request, this.numberParam(request, 'plotId'));
    return ok(this.db.alerts.filter((alert) => alert.plotId === plot.id));
  }

  private acknowledge(request: FakeRequest, id: number): FakeResponse {
    const alert = this.readableAlert(request, id);
    if (alert.status !== 'OPEN')
      throw new HttpFailure(409, 'Only an open alert can be acknowledged');
    alert.status = 'ACKNOWLEDGED';
    alert.acknowledgedBy = this.caller(request).id;
    alert.acknowledgedAt = this.now();
    return ok(alert);
  }

  private actionsOf(request: FakeRequest, id: number): FakeResponse {
    const alert = this.readableAlert(request, id);
    return ok(this.db.correctiveActions.filter((action) => action.salinityAlertId === alert.id));
  }

  /** Registering the corrective action resolves the alert, as in the Backend. */
  private registerAction(request: FakeRequest, id: number): FakeResponse {
    const alert = this.readableAlert(request, id);
    if (alert.status === 'RESOLVED') throw new HttpFailure(409, 'The alert is already resolved');
    const body = this.body<RegisterCorrectiveActionResource>(request);
    const errors: Record<string, string> = {};
    if (!CORRECTIVE_ACTIONS.includes(body.actionType)) errors['actionType'] = 'is not supported';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.executedAt ?? '') || body.executedAt > this.today())
      errors['executedAt'] = 'must be a past or present date';
    if ((body.notes ?? '').length > 2000) errors['notes'] = 'size must be at most 2000';
    if (Object.keys(errors).length)
      throw new HttpFailure(400, 'The request has invalid fields', errors);
    const action = {
      id: this.db.nextId('correctiveActions'),
      salinityAlertId: alert.id,
      actionType: body.actionType,
      executedAt: body.executedAt,
      notes: body.notes?.trim() || null,
      registeredBy: this.caller(request).id,
      registeredAt: this.now(),
    };
    this.db.correctiveActions.push(action);
    alert.status = 'RESOLVED';
    return created(action);
  }

  // Access rules
  private caller(request: FakeRequest): FakeAccount {
    const token = request.authorization?.replace(/^Bearer /, '') ?? '';
    const id = token.startsWith(TOKEN_PREFIX) ? Number(token.split('.')[1]) : NaN;
    const account = this.db.accounts.find((candidate) => candidate.id === id);
    if (!account) throw new HttpFailure(401, 'Authentication is required');
    return account;
  }

  private canRead(caller: FakeAccount, ownerId: number): boolean {
    return (
      caller.id === ownerId ||
      (this.readOnly && this.sharingFarmersOf(caller).includes(ownerId)) ||
      (caller.role === 'ADVISOR' &&
        this.db.advisoryLinks.some(
          (link) =>
            link.advisorId === caller.id && link.farmerId === ownerId && link.status === 'ACCEPTED',
        ))
    );
  }

  private readableFarm(request: FakeRequest, id: number): FarmResource {
    const farm = this.db.farms.find((candidate) => candidate.id === id);
    if (!farm || !this.canRead(this.caller(request), farm.ownerId))
      throw new HttpFailure(404, `Farm not found for id ${id}`);
    return farm;
  }

  private ownedFarm(request: FakeRequest, id: number): FarmResource {
    const farm = this.readableFarm(request, id);
    if (farm.ownerId !== this.caller(request).id)
      throw new HttpFailure(403, `Only the owner can change farm ${id}`);
    return farm;
  }

  private readablePlot(request: FakeRequest, id: number): PlotResource {
    const plot = this.db.plots.find((candidate) => candidate.id === id);
    if (!plot) throw new HttpFailure(404, `Plot not found for id ${id}`);
    this.readableFarm(request, plot.farmId);
    return plot;
  }

  private ownedPlot(request: FakeRequest, id: number): PlotResource {
    const plot = this.readablePlot(request, id);
    this.ownedFarm(request, plot.farmId);
    return plot;
  }

  private readableDevice(request: FakeRequest, id: number) {
    const device = this.db.devices.find((candidate) => candidate.id === id);
    if (!device?.plotId) throw new HttpFailure(404, `Device not found for id ${id}`);
    this.readablePlot(request, device.plotId);
    return device;
  }

  private readableAlert(request: FakeRequest, id: number): SalinityAlertResource {
    const alert = this.db.alerts.find((candidate) => candidate.id === id);
    if (!alert) throw new HttpFailure(404, `Salinity alert not found for id ${id}`);
    this.readablePlot(request, alert.plotId);
    return alert;
  }

  // Request helpers
  private body<T>(request: FakeRequest): T {
    if (!request.body || typeof request.body !== 'object')
      throw new HttpFailure(400, 'A JSON body is required');
    return request.body as T;
  }

  private numberParam(request: FakeRequest, name: string): number {
    const value = Number(request.params.get(name));
    if (!Number.isInteger(value) || value <= 0)
      throw new HttpFailure(400, `Required parameter '${name}' is missing or invalid`);
    return value;
  }

  private farmBody(request: FakeRequest): RegisterFarmResource {
    const body = this.body<RegisterFarmResource>(request);
    const errors: Record<string, string> = {};
    for (const field of ['name', 'department', 'province', 'district'] as const)
      if (!body[field]?.trim()) errors[field] = 'must not be blank';
    if (Object.keys(errors).length)
      throw new HttpFailure(400, 'The request has invalid fields', errors);
    return {
      name: body.name.trim(),
      department: body.department.trim(),
      province: body.province.trim(),
      district: body.district.trim(),
    };
  }

  private plotDetails(body: Omit<RegisterPlotResource, 'farmId'>) {
    const errors: Record<string, string> = {};
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const areaHectares = Number(body.areaHectares);
    if (!body.name?.trim()) errors['name'] = 'must not be blank';
    if (!(areaHectares > 0)) errors['areaHectares'] = 'must be greater than 0.0';
    if (!(Math.abs(latitude) <= 90)) errors['latitude'] = 'must be between -90 and 90';
    if (!(Math.abs(longitude) <= 180)) errors['longitude'] = 'must be between -180 and 180';
    if (Object.keys(errors).length)
      throw new HttpFailure(400, 'The request has invalid fields', errors);
    return { name: body.name.trim(), areaHectares, latitude, longitude };
  }

  private email(value: unknown): string {
    const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
  }

  private publicAccount(account: FakeAccount): UserAccountResource {
    const { password: _password, ...resource } = account;
    return resource;
  }

  private now(): string {
    return localDateTime(new Date(this.clock()));
  }

  private today(): string {
    return localDate(new Date(this.clock()));
  }
}
