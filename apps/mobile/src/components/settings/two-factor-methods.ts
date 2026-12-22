import { Mail, Smartphone, type LucideIcon } from "lucide-react-native";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";

export const TWO_FACTOR_METHOD: Record<TwoFactorMethodName, { label: string; icon: LucideIcon; add: string }> = {
  totp: { label: "Authenticator app", icon: Smartphone, add: "Add an authenticator app" },
  email: { label: "Email codes", icon: Mail, add: "Add email codes" },
};
