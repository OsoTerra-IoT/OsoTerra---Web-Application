export type FamilyInvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

/** A farmer invites a family member by email; once accepted, they read the farmer's plots. */
export interface FamilyInvitation {
  id: string;
  farmerId: string;
  farmerName: string;
  inviteeEmail: string;
  status: FamilyInvitationStatus;
  createdAt: string;
  expiresAt: string;
}
