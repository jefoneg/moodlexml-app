import { User } from "./user.type";

export type Session = {
  needsRefresh: boolean;
  session: SessionForm;
  user: User;
};

export type SessionForm = {
  expiresAt: string;
  token: string;
  createdAt: string;
  updatedAt: string;
  ipAddress: string;
  userAgent: string;
  userId: string;
  id: string;
};
