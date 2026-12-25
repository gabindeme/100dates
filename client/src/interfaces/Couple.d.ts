export interface PartnerInterface {
  _id: string;
  name: string;
  forename: string;
  username: string;
  avatar?: string;
}

export interface InvitationInterface {
  code: string;
  expiresAt: string;
}
