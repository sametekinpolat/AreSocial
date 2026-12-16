import type { EmailAddresses } from "@aresocial/shared/api";
import { getAccountSettings } from "@/lib/services/settings";
import { fail, ok, type ServiceResult } from "@/lib/services/result";

/** The account's contact and university addresses (#274), for `/api/v1/me/email`. */
export async function getEmailAddresses(userId: string): Promise<ServiceResult<EmailAddresses>> {
  const settings = await getAccountSettings(userId);
  if (!settings) return fail("NOT_FOUND", "Account not found.");
  return ok("Addresses loaded.", {
    email: settings.email,
    universityEmail: settings.universityEmail,
    universityEmailVerified: settings.universityEmailVerifiedAt !== null,
    pendingEmail: settings.pendingEmail,
    pendingUniversityEmail: settings.pendingUniversityEmail,
    contactIsUniversity: settings.contactIsUniversity,
    onlyUniversityEmail: settings.onlyUniversityEmail,
  });
}
