# Two-factor authentication (#37, #348)

Optional for everyone, required for global moderators. Code:
`apps/web/src/lib/services/two-factor.ts`, `apps/web/src/lib/two-factor/`,
limits in `packages/shared/src/validations/two-factor.ts`.

## Methods

| Method | How | Stored |
| --- | --- | --- |
| Authenticator app | RFC 6238: SHA-1, 6 digits, 30 s steps, one step early or late accepted | The secret, AES-256-GCM with `TWO_FACTOR_ENCRYPTION_KEY`, and the last time step used, so a seen code can't be used again |
| Email code | 6 digits to the account address, 10 minutes, once; only the newest works; 3 sends per 10 minutes | `VerificationToken` with identifier `2fa:<userId>`, an HMAC of the code |
| Recovery codes | 10 single-use codes, `k7m2p-x9q4w`, shown once | An HMAC of each |

A method counts once its first code confirms it. The first one turns 2FA on,
makes the recovery codes, and signs out every other session (the one asking
stays, as with a password change).

## Sign-in

1. The password is checked as before. A wrong one gets the same answer as
   ever.
2. With 2FA on, a correct password gives a **challenge**, not a session: 32
   random bytes, only its hash kept, valid for 10 minutes, once, and only
   while the account's `sessionVersion` is unchanged.
   - **Web:** the `credentials` provider throws `TwoFactorRequired`;
     `loginAction` returns the challenge. The page signs in with the
     `two-factor` provider through `loginTwoFactorAction`.
   - **App:** `POST /auth/login` answers `two_factor_required`; the code goes
     to `POST /auth/login/two-factor`.
3. The code (any method, or a recovery code) spends the challenge and opens
   the session. The new sign-in email says if a recovery code was used or the
   device was remembered.

GitHub and Microsoft sign-ins skip our second step: they rely on the
provider's own 2FA.

Sign-up verification links that sign in (#155, #306) only reach brand-new
accounts; they refuse any account with 2FA on as a backstop.

### Limits

- 5 wrong codes end a challenge: enter the password again.
- 10 wrong codes in an hour (per account, any challenge, and settings) lock
  the second step for 15 minutes and email the account, telling it to change
  the password, since whoever tried knew it.
- 3 emailed codes in 10 minutes per account. One that couldn't be sent counts
  too; the answer then says so and names the other ways in (#404).

## Remember this device

A checkbox on the code step, off by default. It stores a `TrustedDevice`
(hash only) and gives the browser an `httpOnly` cookie
(`aresocial.trusted-device`), or the app a `trustedDeviceToken` for secure
storage. For 30 days that device signs in with the password alone.

Each remembered device carries the account's `sessionVersion`. Whatever
raises it forgets every device at once: a password change or reset, turning
2FA on or off, a moderator's reset, "This wasn't me" and account deletion.
They can also be forgotten one by one in Settings → Devices.

## The app

`apps/mobile` (#350): the code step is `app/(auth)/two-factor.tsx`, the
Settings card `components/settings/two-factor-card.tsx`, and each change its
own screen, `app/(app)/two-factor-settings.tsx`. Wording shared with the web
is in `packages/shared/src/two-factor.ts`.

- The challenge lives in memory only (`SessionProvider.secondStep`), never in
  a route or in storage.
- The remembered-device token is in secure storage
  (`lib/trusted-device.ts`). Signing out keeps it. It is dropped when the
  server asks for a code anyway, and when 2FA is turned on or off.
- There is no QR code, which can't be scanned from the same screen: the app
  opens the `otpauth://` link in the authenticator app, or copies the key.

## Settings

Settings → Account → Two-factor authentication (#349). Adding a method,
the first one included, needs the password, so an unlocked computer isn't
enough to add someone else's authenticator and lock the owner out. The QR
code is drawn on our server; the secret goes to no other service.

Turning 2FA off, removing a method and making new recovery codes need the
password **and** a current code (a recovery code works too). The last method
can't be removed; turn 2FA off instead.

Changing the contact or university address needs the same proof when 2FA is
on, and the password alone when it is off (#394): `confirmIdentity()` in
`services/two-factor.ts`. Email codes go to the contact address, so a new
address would otherwise hand over the second step too. So does connecting
GitHub or Microsoft (#392), which skip it: see
[connecting providers](connecting-providers.md).

Changes are emailed with a "This wasn't me" link for the session that made
them. That link replaces the session's earlier one (from its sign-in email),
so the newest email always holds the working link.

## Global moderators

`isGlobalModerator()` and the global checks in `moderation/permissions.ts`
and `reports.ts` need a confirmed authenticator app. Without one every tool
refuses, and `GET /me/two-factor` reports `required: true` so the clients
show the set-up prompt; on the web, every page under `/moderation` shows it
(`lib/moderation/page-access.ts`). Email codes alone don't count. The role itself
(badge, who can message) doesn't depend on it.

## Community moderators and staff

`shouldSuggestTwoFactor()` (`suggested` in the API) is true for community
moderators and verified staff who have a password and no 2FA. The web shows
them "Protect your account" on the home page and in their community's
moderation tools. "Not now" hides it for 90 days in that browser, with a
cookie holding the account's id.

## Lost every method

A global moderator finds the account under Moderation → Accounts
(`/moderation/accounts`, #349) and resets its 2FA after an identity check
(how users reach the team: #351). The reset:

- is logged in `ModLog` (`RESET_TWO_FACTOR`, with how identity was checked);
- waits 72 hours, and the account is emailed a link that cancels it
  (`/security/two-factor-reset`; opening it changes nothing, its button
  does), which works signed out; signed in, Settings → Account shows it with
  Cancel, and `DELETE /me/two-factor/reset` cancels it;
- is applied by the worker's hourly `two-factor` job: methods, codes and
  remembered devices go, every session ends, and the account is emailed.

## Keys

`TWO_FACTOR_ENCRYPTION_KEY` is required where `DEPLOY_ENV` is set. Locally
and in tests, when empty, a key is derived from `AUTH_SECRET`. Changing it
breaks every authenticator app; there is no rotation yet (the stored format
starts with `v1.` to leave room for one).
