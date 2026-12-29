"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { loginWithProvider } from "@/actions/auth";
import { callAction } from "@/lib/call-action";
import { clearPendingEmail } from "@/lib/pending-email";
import { ProviderIcon } from "@/components/auth/provider-icons";
import { OAUTH_PROVIDER_INFO, type OAuthProvider } from "@/lib/auth-providers";

export { GithubIcon } from "@/components/auth/provider-icons";

/**
 * "or" divider + one "Continue with …" button per configured provider (#38).
 * Nothing at all when this deployment has none.
 */
export function OAuthButtons({ providers }: { providers: OAuthProvider[] }) {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  if (providers.length === 0) return null;

  function signInWith(provider: OAuthProvider) {
    setError(null);
    // It may sign in another account, and nothing here runs after it does (#487).
    clearPendingEmail("verify", "login");
    // eslint-disable-next-line no-restricted-syntax -- leaves for the sign-in provider
    startTransition(async () => {
      // Redirects to the provider when it works.
      const result = await callAction(() => loginWithProvider(provider));
      if (result) setError(result.error);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <div className="space-y-2.5">
        {providers.map((provider) => (
          // `action` is for browsers without JavaScript; `onSubmit` can show an error (#370).
          <form
            key={provider}
            action={loginWithProvider.bind(null, provider)}
            onSubmit={(e) => {
              e.preventDefault();
              signInWith(provider);
            }}
          >
            <Button type="submit" variant="outline" size="md" className="w-full">
              <ProviderIcon provider={provider} /> Continue with {OAUTH_PROVIDER_INFO[provider].label}
            </Button>
          </form>
        ))}
      </div>
    </div>
  );
}
