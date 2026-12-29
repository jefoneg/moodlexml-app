import type { Metadata } from "next";
import { PasswordRecovery } from "../auth/password-recovery";

export const metadata: Metadata = { referrer: "no-referrer" };

export default function ResetPasswordPage() {
  return <PasswordRecovery reset />;
}
