# Connecting GitHub and Microsoft (#147, #392)

Settings → Account → Sign-in methods. Code:
`apps/web/src/lib/services/sign-in-methods.ts` and `apps/web/src/auth.ts`.

**A session cookie is never trusted just because it decodes.** Sessions are
JWTs, so the cookie of an ended session can still be read. Every request
checks its `WebSession` row and `sessionVersion`; Auth.js's own provider
callback doesn't, and links to whoever the cookie names. So we check there too.

## Rules

- Only an **active session** can connect a provider, checked at that moment
  (`checkBrowserSession()`). An account waiting for deletion can't.
- Connecting needs the **password, and a code when 2FA is on**
  (`confirmIdentity()`, as for a new email address): a connected provider is a
  lasting way in that skips our second step. An account without a password has
  to set one first.
- Providers never create accounts (#274), and accounts are never merged.
- Signing in with a provider that is already connected needs none of this.

## How it works

1. `connectProviderAction` checks the password and code, and sets the
   `httpOnly` cookie `aresocial.connect-proof`: an HMAC over the account, the
   session, the provider and the time, valid for 10 minutes
   (`AUTH_LIMITS.connectProofTtlMinutes`). Then it starts the provider's
   sign-in.
2. The provider sends the browser back to Auth.js. The `signIn` callback asks
   `providerSignInError()`. Anyone can start this sign-in at
   `/api/auth/signin/*`, so the proof is checked here, not only in Settings.
3. `guardedAdapter` checks the session and the proof again where the `Account`
   row is written, then removes the proof.

If the session can't be checked, for example because the database is down,
nothing is linked.

## Refusals

| Code on `/login?error=` | When | What the person sees |
| --- | --- | --- |
| `SessionEnded` | The browser holds an ended session's cookie, and the provider isn't connected or belongs to another account | The cookie is cleared, and the login page says they had been signed out |
| `ConnectNotConfirmed` | Active session, but no valid proof | Settings, saying to choose Connect and confirm with the password |
| `OAuthNotLinked` | Nobody is signed in, and the provider isn't connected | The login page, saying to sign up first |
| `OAuthAccountNotLinked` | It belongs to another account (from Auth.js) | Settings, saying so |

The ended cookie has to go: the proxy can't see that a session ended, and
would send `/login` on to Settings.

## Other ways to connect

The app's endpoint (#165) must use the `/api/v1` session check, and providers
outside Auth.js (#336) `checkBrowserSession()`. Both need `confirmIdentity()`.
