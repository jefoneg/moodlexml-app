import { User } from "./user.type";

export type GoogleAuth = {
  provider: "google";
  callbackURL: string;
  errorCallbackURL: string;
  disableRedirect: boolean;
};

export type EmailAuth = {
  email: string;
  password: string;
  name?: string;
};

export type GoogleAuthResponse = {
  url: string;
  redirect: boolean;
};

export type EmailAuthResponse = {
  token: string;
  user: User;
  redirect?: boolean;
};
