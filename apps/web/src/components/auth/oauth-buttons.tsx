import { Button } from "@/components/ui/button";
import { loginWithProvider } from "@/actions/auth";
import { ProviderIcon } from "@/components/auth/provider-icons";
import { OAUTH_PROVIDER_INFO, type OAuthProvider } from "@/lib/auth-providers";

export { GithubIcon } from "@/components/auth/provider-icons";

/**
 * "or" divider + one "Continue with …" button per configured provider (#38).
 * Nothing at all when this deployment has none.
 */
export function OAuthButtons({ providers }: { providers: OAuthProvider[] }) {
  if (providers.length === 0) return null;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="space-y-2.5">
        {providers.map((provider) => (
          <form key={provider} action={loginWithProvider.bind(null, provider)}>
            <Button type="submit" variant="outline" size="md" className="w-full">
              <ProviderIcon provider={provider} /> Continue with {OAUTH_PROVIDER_INFO[provider].label}
            </Button>
          </form>
        ))}
      </div>
    </div>
  );
}
