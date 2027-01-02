import { Text } from "@/components/ui";
import { useAppConfig } from "@/hooks/use-app-config";

/**
 * Says that the providers on the website's sign-in page don't work here yet
 * (#165). The same for everyone, so it tells nothing about an account. It can
 * appear late, when the config arrives: keep it below everything people type
 * in or tap to log in.
 */
export function WebsiteSignInNote() {
  const names = (useAppConfig().signInProviders ?? []).map((p) => p.label);
  if (!names.length) return null;
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return (
    <Text variant="small" className="text-center">
      {`${list} sign-in ${names.length === 1 ? "works" : "work"} on the website only for now. Log in here with your email and password.`}
    </Text>
  );
}
