# HTTP API (`/api/v1`)

The API the mobile app uses (#161). The web keeps using server components and server actions, with the **same services** underneath (`apps/web/src/lib/services/*`). So a rule enforced for the web, such as blocks, visibility or permissions, is enforced for the API too.

Request and response types live in `@aresocial/shared` (`packages/shared/src/api.ts`, `posts.ts`, `validations/api.ts`), so the app and the server can't drift apart.

> **Keep this file current.** Every route under `apps/web/src/app/api/v1` must have a row in the [reference](#reference) below, and every row must match a real route. `tests/unit/api-docs.test.ts` fails otherwise.

## Conventions

### Requests and responses

- JSON in and out. Request bodies are JSON objects of at most 16 KB, measured in bytes; creating or editing a post (`POST /posts`, `PATCH /posts/{id}`) allows 128 KB. A bigger body is refused with `400 INVALID` and a message saying it is too large (for posts: "Your post is too long…"). The server stops reading at the limit, also for chunked bodies.
- Times are ISO 8601 strings in UTC.
- Every response has `Cache-Control: no-store`.
- Every route is built with `withApi()` (`apps/web/src/lib/api/with-api.ts`). It handles authentication, onboarding, the rate limit, input validation and errors, so a route only calls a service.

### Trying again

An answer can get lost although the request worked. The endpoints that create a post, comment, message or event take an optional `clientKey`: a UUID the client makes once per draft and sends again with every try (`newClientKey` in `@aresocial/shared/client-key`, #369).

- **One row per key and author.** A repeat gets the normal 201 answer with what the first try saved, before the rules for new ones are checked: a ban, the limit on unanswered messages or a start time that has passed since don't matter. It still counts as a request for the [rate limits](#rate-limits). Notifications go out once.
- **Changed since:** if the repeat's content differs from what was saved, nothing changes and the answer has `draftChanged: true`. Offer to edit the saved post or comment instead.
- **`CONFLICT`:** what the first try saved was removed since, or the key was already used for something else, such as another post, parent or person, or a message with other text. A message deleted since is returned as deleted instead.
- **Without a key** each request creates something new. Never reuse a key for a new draft, even with the same text.

### Unknown values

Installed apps update only when their owner installs a new APK, so an older app often talks to a newer server (#444).

**Apps** must accept values and fields they don't know, and show a fallback:

- Look values up with `known()` (`@aresocial/shared/unknown`), never with a bare `TABLE[value]`. It also logs the unknown value in development builds.
- A notification `type`: a bell, "Notification" and the `summary` the server sends. Rich text: `readableDoc()` (`rich-text/unknown.ts`) keeps the text. Never open something for editing when `hasUnknownRichText()` says saving would lose part of it.

**The server** may add values and optional fields to `/api/v1`. It may not remove or rename them, or change what they mean.

A value that older apps can't handle safely needs an app release first: share the APK, wait until people have installed it, then deploy the server ([how](../deployment.md#app-before-server)).

### App versions

The app says which build it is with every request, the live stream included (#432):

| Header | Value |
|---|---|
| `X-App-Build` | The build number, such as `964` |
| `X-App-Platform` | `android` or `ios` |

`GET /config` has the newest and the oldest working build per platform in `builds`; `buildStatus()` (`@aresocial/shared/app-builds`) compares them. A build below the minimum gets `426 UPDATE_REQUIRED` from every route except the ones marked "any build" below. A missing or invalid build number counts as the oldest build, and a missing platform as Android. Without a minimum, nothing is refused.

- After `UPDATE_REQUIRED`, stop: keep the tokens, show the update screen, close the live stream, and send nothing except `/config` and sign-outs until `/config` says the build works.
- No `builds`, or limits that make no sense, means no check.
- `/config` must stay readable by every build ever shared: only add optional fields to it.
- This is **not a security measure**: anyone can send any number. A hole in the server is always fixed on the server. The minimum protects the people who use a broken app.

### Authentication

Sign in through `/api/v1/auth/login` and send the access token as `Authorization: Bearer <accessToken>`. How tokens work, how long they last and how to refresh them: [docs/auth/mobile-sessions.md](../auth/mobile-sessions.md). The API reads only this header, never cookies.

Each route has one of three auth modes:

| Mode | Without a token | With a valid token | With a bad or expired token |
|---|---|---|---|
| **required** | 401 | the signed-in user | 401 |
| **optional** | works as a guest | the signed-in user (your votes, RSVPs, membership; blocks apply) | **401**, never a silent guest view |
| **none** | works | the token is ignored | the token is ignored |

On a 401 for an expired token, refresh once and retry. If the refresh fails too, the session is over: sign in again.

Reads are **optional** where the web lets guests read. Anything that changes data is **required**.

**Onboarding.** A signed-in account that hasn't finished onboarding (set a password, choose a username) gets `403 ONBOARDING_REQUIRED` everywhere except routes marked "before onboarding" below. `GET /me` and the login response say what is missing (`onboarding`):

| Flag | What to show | Route |
|---|---|---|
| `mustSetPassword` | Set a password | `POST /me/password` |
| `mustChooseUsername` | Choose a new username | `POST /me/username` |
| `needsUsername` | Enter email and username | `POST /me/onboarding` (then verify and log in again) |

**Sign-up.** `POST /auth/register` sends a verification email and returns no tokens, but a `signupProof` (#306): keep it in secure storage. When the link opens the app, ask `POST /auth/verify-email/check` which account it is for. If `sameDevice` is true, send the proof with the token to `POST /auth/verify-email` and the link signs in at once; otherwise ask for the account's password and send that (#397), then log in. While waiting, `POST /auth/verification-status` says when the email was verified elsewhere; then log in with `POST /auth/login`. Logging in before that gets `403 EMAIL_NOT_VERIFIED`; offer `POST /auth/resend-verification`.

### Errors

Every error looks like this:

```json
{ "error": { "code": "NOT_FOUND", "message": "This post doesn't exist or was removed." } }
```

`code` is stable: branch on it. `message` is written for people and may be shown as is.

| Code | Status | Meaning |
|---|---|---|
| `INVALID` | 400 | The input is wrong; `message` says what |
| `UNAUTHORIZED` | 401 | Missing, bad or expired token or credentials. Comes with `WWW-Authenticate: Bearer` |
| `FORBIDDEN` | 403 | Signed in, but not allowed |
| `HIDDEN_BY_USER` | 403 | The user hid this list on their profile (#317). Show the message ("u/name has made their posts private."), not an empty list |
| `EMAIL_NOT_VERIFIED` | 403 | Login: verify the email address first |
| `ONBOARDING_REQUIRED` | 403 | Finish onboarding first |
| `ACCOUNT_DELETION_PENDING` | 403 | The account is waiting for deletion (#144). Only `GET /me`, `DELETE /me/deletion` and signing out work; show the cancel screen |
| `UPDATE_REQUIRED` | 426 | This app build is too old ([app versions](#app-versions)). Never a 401, so nobody is signed out |
| `NOT_FOUND` | 404 | It doesn't exist, or you can't see it. A path that can't be valid (for example a post id that isn't a UUID) is also a 404 |
| `CONFLICT` | 409 | It clashes with the current state |
| `RATE_LIMITED` | 429 | Too many requests; wait and retry |
| `INTERNAL` | 500 | Our fault. The details are logged on the server, never sent |
| `UNAVAILABLE` | 503 | Turned off for now, e.g. an upload switch (#331), or the database can't answer (#388, sent with `Retry-After`). The message says why and can be shown as is |

### Pagination (infinite scroll)

Lists come in batches:

```json
{ "items": [ ... ], "nextCursor": "eyJzIjoiaG9tZSIs..." }
```

- To load the next batch, send `nextCursor` back as `?cursor=`. `null` means there is nothing more.
- Cursors are opaque. Don't build, change or store them for long, and don't reuse one with a different list or `sort`. A cursor that is malformed or from another list is a `400 INVALID`.
- Pagination is by position after the last item (keyset), not by offset. **Posts added while someone scrolls never cause duplicates or skipped posts** in later batches.
- In post feeds, the **first batch starts with the pinned posts**, which are never repeated later. Batches hold 25 unpinned posts.
- Order: `new` is newest first; `top` is most upvoted first; `controversial` is most downvoted first. Ties break by post id, so the order is stable.

### Rate limits

- **General:** 300 requests a minute per signed-in user, or 1,500 a minute per network for guests. Normal scrolling stays far below it.
- **Per action:** some actions have their own, stricter limits on top. The ones for signed-out people are next.
- **Signed out (#406):** many people can share one network, such as a campus, so these limits are sized for a crowd, and what must stay tight has a limit of its own. The website and the app share them. An IPv6 `/64` block counts as one network. Defined in `lib/rate-limit.ts`.
  - Login, per network: 120 attempts a minute, another 120 two-factor codes, and 50 wrong passwords per 10 minutes for any account. A successful login clears none of them.
  - Login, per account: 10 wrong passwords an hour, and 20 successful logins per 10 minutes, because each one sends an email.
  - Registration, per network: 100 attempts per 10 minutes and 1,000 a day.
  - Verification emails, per address: one resend a minute, and 5 emails an hour for sign-ups and resends together (`AUTH_LIMITS`). Per network: 60 resends per 10 minutes.
  - Password reset requests: 30 per network per 15 minutes. "This wasn't me" links: 60 per network per 15 minutes.
- **Writing (#200):** per user, shared with the website, so the app and the site draw on one budget: posts 10 per 10 minutes, post edits 30 per 10 minutes, comments and comment edits 30 per 5 minutes, votes 120 a minute, saves 120 a minute, communities 3 a day, invites 20 an hour, joins/leaves 30 per 10 minutes, events 10 an hour, RSVPs 60 per 10 minutes, blocks 30 per 10 minutes, direct messages 30 a minute. Defined in `actionRateLimits` (`lib/rate-limit.ts`). Direct messages also have their own limits (#59): at most 3 messages until the other person replies, and at most 10 new conversations a day (3 for accounts younger than 7 days); both are `RATE_LIMITED`.
- **Client IP:** per-IP limits use the `X-Forwarded-For` entry `TRUSTED_PROXY_HOPS` from the right (default 1), so a client can't pick its own address (#199).
- **Without Redis:** limits fall back to per-process memory counters instead of switching off (#199).
- Over a limit: `429 RATE_LIMITED`.

### Privacy

Responses carry only what the web shows. Other people's email addresses are never sent, and names are never derived from them: an account without a username or name shows as `user_` plus the start of its id. Post and comment authors carry `authorUsername`, `null` without a username: show "u/" and link to the profile only when it is set. They also carry `authorImage`, the URL of the author's profile photo, or `null` without one: show initials then. Profile comments and saved comments carry it too.

## Reference

Paths are relative to `/api/v1`. Types are in `@aresocial/shared/api` unless noted.

| Method | Path | Auth | Input | Response | Notes |
|---|---|---|---|---|---|
| `POST` | `/api/v1/auth/login` | none | body `MobileLoginSchema`: `identifier`, `password`, `deviceName`, `platform`, optional `trustedDeviceToken` | `MobileLoginResponse` | [Mobile sessions](../auth/mobile-sessions.md). Per-IP and per-account limits. With two-factor authentication on (#348): `status: "two_factor_required"` with `challenge`, `challengeExpiresAt` and `methods`, and no tokens, unless `trustedDeviceToken` is this phone's valid remembered-device token. See [two-factor](../auth/two-factor.md) |
| `POST` | `/api/v1/auth/login/two-factor` | none | body `challenge`, `code` (6 digits or a recovery code), `rememberDevice` (`TwoFactorLoginSchema`) | `MobileSignedIn` | The code step (#348). Opens the session the password step described. With `rememberDevice`, the answer has `trustedDeviceToken`: keep it in secure storage and send it with the next login. `INVALID` for a wrong code; `UNAUTHORIZED` when the challenge is over (expired, used, 5 wrong codes, or the password changed): go back to the password; `RATE_LIMITED` while locked after 10 wrong codes in an hour |
| `POST` | `/api/v1/auth/login/two-factor/email` | none | body `challenge` | `{ message }` | "Email me a code" (#348). Only the newest code works. `FORBIDDEN` when the account has no email codes, `RATE_LIMITED` after 3 in 10 minutes |
| `POST` | `/api/v1/auth/refresh` | none | body `refreshToken` | `MobileRefreshResponse` | Store the new refresh token every time |
| `POST` | `/api/v1/auth/logout` | none | body `refreshToken` | 204 | Ends this device's session. Any build |
| `POST` | `/api/v1/auth/logout-all` | required, before onboarding | — | 204 | Ends every session of the account, web included |
| `POST` | `/api/v1/auth/register` | none | body `email`, `username`, `password`, `confirmPassword` (`RegisterSchema`) | 201 `VerificationSentResponse` | No tokens: verify the email, then log in. `signupProof` is this device's proof of the sign-up (#306), given on every 201 so it reveals nothing; keep it in secure storage. `emailSent: false` means offer a resend. Limits: see [Rate limits](#rate-limits). `CONFLICT` if the username is taken. **University addresses only** (#274, domains from `GET /config`); any other address gets `FORBIDDEN` with a message naming the domains unless it was invited. An email that already has an account, or a university address another account (or a deleted one) holds, gets the same 201 (its owner is emailed instead), so the answer never reveals accounts (#213) |
| `GET` | `/api/v1/config` | none | — | `AppConfig` (`@aresocial/shared/university`) | `universityEmailDomains` and `staffEmailDomains` for the live sign-up check (#274): run `checkUniversityEmail()` on the device while typing. `uploads`: the photo and video upload switches (#331); show `uploadNotice()` and `uploadBadge()` from `@aresocial/shared/upload-switches`, and ask again when a screen that uploads opens. `supportEmail`: where people who can't get in can write to, or `null` (#350). `builds`: which app builds work and where to get the newest ([app versions](#app-versions)). Any build. Advice only; the server decides on submit |
| `POST` | `/api/v1/auth/resend-verification` | none | body `email` | `MessageResponse` | Same answer whether or not the account exists or is verified. One a minute per address (`AUTH_LIMITS.resendWaitSeconds`), and at most 5 sign-up emails an hour |
| `POST` | `/api/v1/auth/forgot-password` | none | body `email` | `MessageResponse` | Same answer whether or not the account exists. The emailed link opens the app when it's installed (#272) |
| `POST` | `/api/v1/auth/verification-status` | none | body `proof` (`VerificationStatusSchema`) | `VerificationStatusResponse` | "Check your email" polling (#306): `verified` with the email once the link was opened anywhere. A missing, wrong or expired proof answers `pending`, like a waiting sign-up, so it reveals nothing. Poll on the shared schedule (`@aresocial/shared/verification-status`) while in the foreground. 10,000 per network per 10 minutes |
| `POST` | `/api/v1/auth/verify-email/check` | none | body `token` from the `/verify` link, and this device's sign-up `proof` if it has one (`CheckSignUpLinkSchema`) | `SignUpLinkResponse` | Says which account a sign-up link is for without using it up (#397): `username`, `verified`, and `sameDevice` when the proof belongs to that sign-up. `INVALID` for an expired, replaced or unknown link |
| `POST` | `/api/v1/auth/verify-email` | none | body `token`, with either `proof`, `deviceName`, `platform` or the account's `password` (`VerifyEmailLinkSchema`) | `VerifyEmailResponse` | Verifies a new account's email from the app (#272). With this device's sign-up proof the link also signs in (#306): `status: "signed_in"` with tokens, like `POST /auth/login`, and no sign-in alert email. With the password (#397): `status: "verified"` and the `email` to log in with next; a wrong one is `FORBIDDEN` and counts towards the login limits. `INVALID` for the token alone, or for an expired, replaced or unknown link |
| `POST` | `/api/v1/auth/verify-email/refuse` | none | body `token` from the `/verify` link | `MessageResponse` | "I didn't sign up" (#397): deletes the unverified account, which frees its address and username. `CONFLICT` once the account is verified |
| `GET` | `/api/v1/auth/reset-password` | none | `?token=` from the `/reset-password` link | `PasswordResetLinkResponse` | Checks a reset link without using it up: whose account it is and the minimum password length. `NOT_FOUND` or `INVALID` for a bad or expired link |
| `POST` | `/api/v1/auth/reset-password` | none | body `token`, `password`, `confirm` | `MessageResponse` | Saves the new password, uses up the link and **ends every session** of the account, like the web. Also cancels every other emailed link of the account (pending contact, university and staff addresses, #395); `message` says so when an address change was cancelled |
| `GET` | `/api/v1/auth/confirm-email` | optional | `?token=` from the `/confirm-email` link | `EmailLinkResponse` | Says what an email-change link is for without using it up (#393): `kind`, `username`, the new `email`, and `yours` when signed in as the account that asked. Show it with `emailLinkText()` from `@aresocial/shared/email-links`. `NOT_FOUND` or `INVALID` for a bad or expired link |
| `POST` | `/api/v1/auth/confirm-email` | required | body `token` from the `/confirm-email` link | `ConfirmEmailResponse` | Applies an email change (`kind`: `contact` or `membership`, #274). Only for the account that asked (#393): any other gets `FORBIDDEN`, and the link still works. The old contact address gets an email, and reset links sent to it stop working when it is no longer the contact one (#394). `CONFLICT` if the address was taken meanwhile; `NOT_FOUND` if the link was used or cancelled, also by a password change or reset or "This wasn't me" (#395) |
| `POST` | `/api/v1/auth/confirm-email/refuse` | none | body `token` from the `/confirm-email` link | `MessageResponse` | "I didn't ask for this" (#393): ends the request and its link. Changes nothing on the account |
| `GET` | `/api/v1/auth/verify-staff` | optional | `?token=` from the `/verify-staff` link | `EmailLinkResponse` | Says what a staff link is for without using it up (#393), like `GET /auth/confirm-email`: `kind: "staff"` with `title` |
| `POST` | `/api/v1/auth/verify-staff` | required | body `token` from the `/verify-staff` link | `StaffConfirmedResponse` | Grants the staff title the link was sent for (#138). Only for the account that asked (#393): any other gets `FORBIDDEN`, and the link still works. Once claimed, the link is used up even when the grant is refused |
| `POST` | `/api/v1/auth/verify-staff/refuse` | none | body `token` from the `/verify-staff` link | `MessageResponse` | "I didn't ask for this" (#393), like `POST /auth/confirm-email/refuse` |
| `GET` | `/api/v1/auth/username-available` | none | `?username=` | `UsernameAvailability` | For live checks while typing; `invalid` carries the rule's message |
| `GET` | `/api/v1/me` | required, before onboarding, while deletion is pending | — | `MeResponse` | Your profile basics, own email, `onboarding`, and `deletion` (`{ scheduledAt, removesContent }` or `null`, #144), and `preferences.theme` (#269) |
| `GET` | `/api/v1/me/communities` | required | — | `JoinedCommunity[]` | Communities you joined, most recently joined first: the composer's picker |
| `GET` | `/api/v1/me/saved/posts` | required | query `cursor` | `Page<FeedPostData>` | Your saved posts, newest saved first (#108). Private: only ever your own. Removed, deleted and blocked posts drop out |
| `GET` | `/api/v1/me/saved/comments` | required | query `cursor` | `Page<SavedCommentItem>` | Your saved comments, newest saved first, with the post and who wrote them (#108). Same rules as saved posts |
| `GET` | `/api/v1/me/notifications` | required | — | `NotificationsResponse` | Your latest 50 notifications, newest first, and `unread` (#163). `summary` is one general sentence for the type, to show when the app doesn't know it ([unknown values](#unknown-values)). Same list as the web: nothing from or about someone blocked either way. `actorImage` is the person's profile photo, or null without one, while their account waits for deletion, or when the notification names nobody (#563). `href` is the website path of what it is about, or null when there is nothing to open; the app maps it to a screen, or opens the web page when it has none (#425). Moderators also get `REPORTS` ("`reportCount` reports waiting", one per community, or `siteWide` for global moderators) and `URGENT_REPORT` (one per report, with `reportCategory`) alerts (#146); they never name the reporter and are marked read once the reports are handled. `BADGE_REVOKED` (#138) carries `badgeName` (null once the badge is deleted) and the moderator's reason in `note`. `COMMUNITY_DELETED` (#399) tells a community's moderators that its owner deleted `communityName`; there is no page to open, and it goes away when the community is restored. `MODERATION` (#537) tells you about a moderator's decision about you: `moderation` says what was done (`removed`, `restriction` with its end, `lifted`, `community`: `CLOSED` or `REOPENED` when the AreSocial team did that to a community you own (#408), `byTeam` for the AreSocial team) and `note` is the reason. Show it with `moderationNoticeText()` (`@aresocial/shared/moderation`). It never says who decided or that there was a report, `href` is the community rather than the removed content, and its push can't be muted. `COMMUNITY_ROLE` (#537) says you became a moderator or the owner of `communityName`, or stopped being a moderator, in `role`; show it with `roleNoticeText()`. `href` is the moderation panel, or the community when the role ended |
| `GET` | `/api/v1/me/notifications/unread` | required | — | `UnreadCountResponse` | For the Alerts badge |
| `POST` | `/api/v1/me/notifications/{id}/read` | required | — | 204 | Marks one read. Safe to retry; other people's ids change nothing |
| `POST` | `/api/v1/me/notifications/read-all` | required | `?upTo=` (time, `ReadAllQuerySchema`) | 204 | Marks all read. Send `upTo`, the `createdAt` of the newest notification shown, so newer ones stay unread (#380). Hidden ones, such as those from someone blocked, stay unread too |
| `GET` | `/api/v1/me/unread` | required | — | `UnreadCounts` | Unread conversations and notifications (#59). The stream sends these as they change; check this every 60 s only while the stream can't connect |
| `GET` | `/api/v1/stream` | required | — | `text/event-stream` of `StreamEvent` | The live event stream (#59), while the app is in the foreground: `unread` when it opens and whenever counts change, `message`, `message-deleted` and `read` as they happen, and a `: ping` comment every 25 s. The session is checked before every event (#458). Ends after 30 minutes, when the session ends or when it can't be checked: reconnect with a fresh token, backing off on errors. `RATE_LIMITED` with more than 10 streams open. Read it with a streaming fetch (the app uses `expo/fetch`) and `createEventStreamParser` from `@aresocial/shared/event-stream`; `api.stream` gives its URL and a fresh token |
| `GET` | `/api/v1/conversations` | required | `?cursor=` | `InboxResponse` | Your conversations, newest first, 30 at a time, with the other person, the last message and `unread` (#59). Conversations with someone you blocked are left out until you unblock |
| `GET` | `/api/v1/conversations/{id}` | required | `?cursor=` | `ConversationResponse` | 50 messages, oldest first; `nextCursor` loads older ones. `canSend` says whether you can reply, and why not. 404 unless you're in it. Deleted and removed messages come without `body` |
| `POST` | `/api/v1/conversations/{id}/messages` | required | body `body`, optional `clientKey` ([trying again](#trying-again)) (`ReplySchema`) | 201 `SendMessageResponse` | A reply. `FORBIDDEN` with a block either way or a deleted account; `RATE_LIMITED` for the limits above |
| `PUT` | `/api/v1/conversations/{id}/read` | required | `?upTo=` (message id, `ReadQuerySchema`) | 204 | Marks it read up to `upTo`, the newest message loaded with nothing missing before it (#377). Newer messages and the notification then stay unread, and the mark never moves back. `INVALID` for a message of another conversation. Without `upTo`, all of it is read, with its notification |
| `POST` | `/api/v1/messages` | required | body `to` (user id), `body`, optional `clientKey` ([trying again](#trying-again)) (`SendMessageSchema`) | 201 `SendMessageResponse` | Messages someone, starting the conversation if there is none. Starting one follows their "Who can message me" setting (`FORBIDDEN` with the reason); an existing conversation always carries on |
| `DELETE` | `/api/v1/messages/{id}` | required | — | 204 | Deletes your own message: both people see "Message deleted". `FORBIDDEN` for the other person's |
| `GET` | `/api/v1/messages/can-message/{userId}` | required | — | `MessageEligibility` | For the Message button on a profile: `allowed`, the `reason` to show when it isn't, and the existing `conversationId` |
| `GET` | `/api/v1/me/messaging` | required | — | `MessagingSettingsResponse` | Settings → Privacy → Who can message me: `EVERYONE`, `COMMUNITIES`, `STAFF_AND_MODERATORS` or `MESSAGED_ONLY` (`WHO_CAN_MESSAGE` in `@aresocial/shared/validations/messages`) |
| `PUT` | `/api/v1/me/messaging` | required | body `whoCanMessage` (`WhoCanMessageSchema`) | `MessagingSettingsResponse` | Changes who can start a conversation with you |
| `GET` | `/api/v1/me/profile-privacy` | required | — | `ProfilePrivacyResponse` | Settings → Privacy → Profile visibility (#317): `hidePosts`, `hideComments`, `hideCommunities`, all `false` by default |
| `PUT` | `/api/v1/me/profile-privacy` | required | body: any of `hidePosts`, `hideComments`, `hideCommunities` (`ProfilePrivacySchema`) | `ProfilePrivacyResponse` | Changes the switches sent; the rest keep their value. Each change is logged for "Download your data". Hidden lists still show to you and to global moderators; the posts and comments themselves stay visible where they were posted |
| `PUT` | `/api/v1/invites/{id}` | required | body `accept`: boolean (`InviteAnswerBodySchema`) | `InviteResponse` | Accept (join) or decline an invite sent to you. Accepting has the join rules (bans, closed communities). `CONFLICT` once answered, `FORBIDDEN` for someone else's. Join/leave rate limit |
| `GET` | `/api/v1/me/deletion` | required | — | `DeletionPlanResponse` | What deleting the account would do (#144): owned communities and who gets them (longest-serving moderator, else longest-standing member, else it closes), the global moderator role. `isLastGlobalModerator` means the request will be refused |
| `POST` | `/api/v1/me/deletion` | required | body `confirmUsername`, `password`, `removeContent` (`DeletionRequestSchema`) | `DeletionScheduledResponse` | Schedules deletion in 30 days, hands over communities, steps down from global moderator and **ends every session**, this one included. `FORBIDDEN` for accounts without a password (they delete on the website) and for the last global moderator. Wrong password: `INVALID`, with the sign-in rate limit |
| `DELETE` | `/api/v1/me/deletion` | required, while deletion is pending | — | `MessageResponse` | Cancels a pending deletion. Ownership and the global moderator role are not given back |
| `GET` | `/api/v1/me/blocks` | required | — | `BlockedUserItem[]` | People you blocked (#89), newest first. For the app's Blocked people list |
| `PUT` | `/api/v1/me/blocks/{userId}` | required | body `blocked`: boolean (`BlockBodySchema`) | `BlockResponse` | Blocks or unblocks (#163). Sets rather than toggles, so a retry is safe. Shares the web's block rate limit. `INVALID` for yourself, 404 for no such user. They're never told |
| `GET` | `/api/v1/me/sessions` | required | — | `DeviceSessionsResponse` (`@aresocial/shared/sessions`) | Settings → Devices (#266): every active browser and phone, this phone first (`current`), then newest activity. Each has `label` ("Chrome on Windows" or the phone's name), `ip`, and `city`/`country`/`network` from the IP address only (null when unknown). Show them with `sessionOrigin()` |
| `DELETE` | `/api/v1/me/sessions/{kind}/{id}` | required | `kind`: `web` or `mobile` (`SessionParamsSchema`) | 204 | Signs that browser or phone out on its next request. 404 if it isn't yours or already ended. Sign-out rate limit, shared with the web |
| `POST` | `/api/v1/me/sessions/sign-out-all` | required | — | 204 | Ends every other browser and phone; this one stays signed in. Unlike `auth/logout-all`, it doesn't sign this phone out |
| `GET` | `/api/v1/me/push-token` | required | — | `PushSettingsResponse` | Whether this phone gets push notifications, and the types it mutes (#273) |
| `POST` | `/api/v1/me/push-token` | required | body `token` (`ExponentPushToken[…]`), optional `mutedTypes` (`PushTokenSchema`) | `PushSettingsResponse` | Registers this phone's Expo push token, or updates it; safe on every launch. Without `mutedTypes` the saved ones stay. A token another session held moves here. Ending the session deletes it. Pushes carry no names or text, only the kind of event and a web path in `data.url` |
| `DELETE` | `/api/v1/me/push-token` | required | — | 204 | Stops pushes to this phone |
| `POST` | `/api/v1/me/onboarding` | required, before onboarding | — | — | **Removed with OAuth sign-up (#274)**: always `CONFLICT`. Kept one release for installed builds, then deleted. `onboarding.needsUsername` is always false |
| `GET` | `/api/v1/me/email` | required | — | `EmailAddresses` | Your contact address (`email`: sign-in, resets, security emails) and university address (#274), pending changes, and `onlyUniversityEmail` for the "add another way in" reminder |
| `POST` | `/api/v1/me/email/use-university` | required | — | `EmailAddresses` | Makes the proven university address the contact address again. The old contact address gets an email, and reset links sent to it stop working (#394) |
| `POST` | `/api/v1/me/university-email` | required | body `email`, `password`, `code` when 2FA is on | `MessageResponse` | Changes the university address to another university address (e.g. student to staff), proven by its emailed link. The contact address follows when it was the old university address. Needs the same proof, and sends the same notices, as `POST /me/email` (#394). `CONFLICT` with a message that names no account when the address can't be used |
| `DELETE` | `/api/v1/me/university-email` | required | — | 204 | Cancels a pending university address change |
| `POST` | `/api/v1/me/password` | required, before onboarding | body `password`, `confirm` (`SetPasswordSchema`) | `OnboardingResponse` | Only when `onboarding.mustSetPassword` is true; `FORBIDDEN` otherwise |
| `PUT` | `/api/v1/me/password` | required | body `currentPassword`, `password`, `confirm` | `PasswordChangedResponse` | Changes the password (#269). Ends every other web and mobile session; this phone stays signed in: store the returned access token, the refresh token is unchanged. Also cancels pending contact, university and staff address links and password reset links (#395); `message` says so when an address change was cancelled. `INVALID` for a wrong current or weak password, `FORBIDDEN` without a password, `RATE_LIMITED` like sign-in |
| `GET` | `/api/v1/me/two-factor` | required | — | `TwoFactorStatus` | Settings → Two-factor authentication (#348): `enabled`, `methods`, `recoveryCodesLeft`, `required` (a global moderator without an authenticator app: show the set-up prompt instead of the tools), `suggested` (moderators and verified staff without 2FA), `pendingResetAt` |
| `DELETE` | `/api/v1/me/two-factor` | required | body `password`, `code` (`TwoFactorProofSchema`) | `TwoFactorChangedResponse` | Turns 2FA off. Every other device signs out; store the returned access token |
| `POST` | `/api/v1/me/two-factor/methods/{method}` | required | `method`: `totp` or `email`; body `password` (`TwoFactorStartSchema`) | `TotpSetupResponse` or `{ message }` | Starts adding a method. `totp`: the secret and the `otpauth://` link for the QR code. `email`: sends a code. `INVALID` for a wrong password, `FORBIDDEN` when the account has none, `CONFLICT` if already set up |
| `POST` | `/api/v1/me/two-factor/methods/{method}/confirm` | required | body `code` | `TwoFactorChangedResponse` | Confirms the new method with its first code. The first method turns 2FA on: `recoveryCodes` (show once) and a new access token, since every other device signs out |
| `DELETE` | `/api/v1/me/two-factor/methods/{method}` | required | body `password`, `code` | `{ message }` | Removes a method. `CONFLICT` for the last one: turn 2FA off instead |
| `POST` | `/api/v1/me/two-factor/recovery-codes` | required | body `password`, `code` | `TwoFactorChangedResponse` | Ten new recovery codes; the old ones stop working |
| `POST` | `/api/v1/me/two-factor/email-code` | required | — | `{ message }` | Emails a code for the proof above, when the account has email codes |
| `DELETE` | `/api/v1/me/two-factor/reset` | required | — | `{ message }` | Cancels a moderator's reset of your 2FA while it waits (72 hours) |
| `GET` | `/api/v1/me/trusted-devices` | required | header `x-trusted-device`: this phone's `trustedDeviceToken`, to mark its row | `TrustedDevicesResponse` | Remembered devices (#348), for Settings → Devices. They skip the code, never the password, for 30 days |
| `DELETE` | `/api/v1/me/trusted-devices` | required | — | `{ message }` | Forgets every remembered device |
| `DELETE` | `/api/v1/me/trusted-devices/{id}` | required | — | 204 | Forgets one; 404 if it isn't yours or already forgotten |
| `POST` | `/api/v1/me/password/add` | required | body `password`, `confirm` | `MessageResponse` | Adds a password to an account that signs in only with a linked provider. Ends no session. `CONFLICT` when it already has one |
| `POST` | `/api/v1/me/username` | required, before onboarding | body `username` | `OnboardingResponse` and `username` | Only when `onboarding.mustChooseUsername` is true; `FORBIDDEN` otherwise. `CONFLICT` if taken |
| `PATCH` | `/api/v1/me/profile` | required | body `name` (`ProfileSettingsSchema`; empty clears it) | `UpdateProfileResponse` | Your display name, like the web's profile settings. Avatar and banner: `PUT /api/v1/me/images` |
| `GET` | `/api/v1/me/settings` | required | — | `MySettingsResponse` | The app's Settings screens (#269): names, images, email and whether it's verified, a pending email change, `hasPassword`, karma and the saved theme |
| `PUT` | `/api/v1/me/images` | required | body `avatarId`, `bannerId`, at least one (`ApplyProfileImagesSchema`) | `ProfileImagesResponse` | Sets the avatar and/or banner from finished uploads with purpose `AVATAR` / `BANNER` (#269). The images they replace are deleted. `CONFLICT` while an upload is still processing or already used |
| `POST` | `/api/v1/me/email` | required | body `email` (`EmailChangeSchema`), `password`, `code` when 2FA is on | `MessageResponse` | Emails a confirmation link to the new contact address (#269). Needs the password, and a code (or recovery code) when 2FA is on: `INVALID` when one is missing or wrong, `FORBIDDEN` without a password on the account, `RATE_LIMITED` after too many tries (#394). The current contact address is told, with a "This wasn't me" link. Nothing changes, and no session ends, until it's opened. A password change or reset, or "This wasn't me", cancels it (#395). Since #274 it's a personal address: `INVALID` for a university one (change that with `/me/university-email`); the university address stays. `CONFLICT` if it's yours already or taken; shares the web's email rate limit |
| `DELETE` | `/api/v1/me/email` | required | — | `MessageResponse` | Cancels a pending email change |
| `PUT` | `/api/v1/me/preferences` | required | body `theme`: `light`, `dark` or `system` (`PreferencesSchema`) | `MessageResponse` | Saves the theme to the account, shared with the web (#269) |
| `GET` | `/api/v1/me/data-export` | required | — | `DataExportResponse` | "Download your data" (#157, #269): the newest request (`PENDING`, `READY`, `EXPIRED`, `FAILED`) and `nextRequestAt` (`null` = you can ask now) |
| `POST` | `/api/v1/me/data-export` | required | — | 202 `MessageResponse` | Asks for a new copy; the account is emailed when it's ready. `CONFLICT` before `nextRequestAt` |
| `GET` | `/api/v1/me/data-export/download` | required | — | `DataExportDownloadResponse` | A short-lived signed link to the newest ready copy. Open it at once. 404 when none is ready |
| `GET` | `/api/v1/me/staff-verification` | required | — | `StaffVerificationResponse` | University staff verification (#138, #269): titles to pick, your title, a pending link, and whether it's `enabled` |
| `POST` | `/api/v1/me/staff-verification` | required | body `badgeId`, `email` (`StaffVerificationSchema`) | `StaffVerificationRequestResponse` | `granted: true` when the staff address is your verified account email, otherwise a link is emailed to it. `FORBIDDEN` when disabled, `INVALID` for a non-staff address, `CONFLICT` for an address another account uses |
| `DELETE` | `/api/v1/me/staff-verification` | required | — | `MessageResponse` | Cancels a pending staff link |
| `PUT` | `/api/v1/me/staff-verification/title` | required | body `badgeId` | `MessageResponse` | Switches a self-verified staff title. `FORBIDDEN` when a moderator gave the title |
| `GET` | `/api/v1/reports/options` | required | `?kind=post\|comment\|user&id=` (`ReportOptionsQuerySchema`) | `ReportOptionsResponse` | What the report form offers (#163): the community and its rules, or `null`. Site-wide categories come from `REPORT_CATEGORIES`. `INVALID` for your own content |
| `POST` | `/api/v1/reports` | required | body `kind`, `id`, `category`, optional `ruleId`, `detail`, `note` (`ReportBodySchema`; checked with `ReportInputSchema`) | 201 `ReportResponse` | Reports a post, comment, user or direct message (`kind: "message"`, only by the person who received it and while its text is kept, `CONFLICT` after that; goes to the global moderators), like the web's form (#113). `duplicate: true` if your earlier report about it is still open. Has the web's report rate limit |
| `GET` | `/api/v1/users/{username}` | optional | `username` | `UserProfileResponse` | Header, karma, stats, communities (with `viewerIsMember`) and moderated communities. 404 if there's no such account or they blocked you; 404 with the message `ACCOUNT_BEING_DELETED` (shared constant) while the account waits for deletion (#144), shown as "This account is being deleted". `viewerHasBlocked` if you blocked them. `badges` (#138): staff title, global moderator and team badges, in display order. `hidden` (#317): lists they hid from you; show "u/name has made their … private." in their place. Hidden lists come back empty and their `stats` count `null`; `moderates` is always sent. `hiddenFromOthers`: lists hidden from others that you still see (your own profile, or you're a global moderator); mark them "Hidden from others" |
| `GET` | `/api/v1/users/{username}/posts` | optional | `?cursor=` | `Page<FeedPostData>` | Their visible posts, newest first. Empty if you blocked them; 404 as above; 403 `HIDDEN_BY_USER` if they hid their posts from you (#317) |
| `GET` | `/api/v1/users/{username}/comments` | optional | `?cursor=` | `Page<ProfileComment>` | Their comments on visible posts, newest first, without deleted ones. Empty if you blocked them; 404 as above; 403 `HIDDEN_BY_USER` if they hid their comments from you (#317) |
| `GET` | `/api/v1/feed` | optional | `?sort=new\|top\|events` (default `new`), `?cursor=` (`HomeFeedQuerySchema`) | `Page<FeedPostData>` (`@aresocial/shared/posts`) | The home feed, from every community (#420). `new`: every visible post, newest first. `top`: posts from the last 7 days, most upvoted first. `events`: posts whose event hasn't ended, soonest start first, without closed communities. A cursor only works with the sort it came from |
| `GET` | `/api/v1/search` | optional | `?q=`, `?type=posts\|comments\|communities\|users`, `?sort=relevance\|new\|top`, `?page=` (1–10), optional `?community=` (`SearchParamsSchema`; bad values fall back to defaults) | `SearchResponse` | The web's search page (#268): one page of 20, counts for every type (at most 200; `more` says which types have more, #389), applied operators. Same blocks and visibility as the web. `RATE_LIMITED` when searching very fast |
| `GET` | `/api/v1/search/suggestions` | optional | `?q=`, optional `?community=` (`SuggestParamsSchema`) | `SearchSuggestionsResponse` | The best few communities, people and posts while typing (#268), like the web's quick search. Shares its rate limit |
| `POST` | `/api/v1/posts` | required | body `title`, `communityId`, `content` (a `RichTextDoc`) with `bodyLength`, optional `media`: `{ kind: "link", url }` or `{ kind: "photos", uploadIds }`, optional `flairId`, optional `clientKey` ([trying again](#trying-again)) (`CreatePostSchema`) | 201 `FeedPostData & DraftChanged` | Same rules and messages as the web: a community you joined that isn't closed, not banned or muted there (`FORBIDDEN`), ready photos of your own. `flairId` must be one of the community's active flairs, and is needed when the community requires one (#320). A `bodyLength` above 0 with no text is refused (`BODY_LOST_MESSAGE`). Video is "coming soon" |
| `PATCH` | `/api/v1/posts/{id}` | required | body `title`, `content` with `bodyLength`; `media` (link, the full photo list, or `null`) and `flairId` (an active flair, or `null`) only to change them (`UpdatePostSchema`) | `FeedPostData` | Your own posts only (`FORBIDDEN` otherwise, or if you're banned or muted in the community). Leave `media` or `flairId` out to keep it; a flair retired since can be kept, not picked again. Keeps what the post said before in its edit history |
| `DELETE` | `/api/v1/posts/{id}` | required | — | 204 | Your own posts only |
| `GET` | `/api/v1/posts/{id}` | optional | `id`: post UUID | `FeedPostData` | 404 if missing, removed or by someone who blocked you; 403 if you blocked the author |
| `PUT` | `/api/v1/posts/{id}/vote` | required | body `value`: `1`, `-1` or `0` for none (`VoteBodySchema`) | `VoteResponse` | Sets your vote; never toggles, so a retry is safe. Same visibility as `GET /posts/{id}` (404 / 403). `FORBIDDEN` while banned from the community, except `0` (#401). Self-votes don't change karma |
| `PUT` | `/api/v1/posts/{id}/save` | required | body `saved`: boolean (`SaveBodySchema`) | `SaveResponse` | Saves or unsaves a post (#108). Sets rather than toggles, so a retry is safe. Same visibility as voting (404 / 403). Posts carry `isSaved` for the viewer |
| `GET` | `/api/v1/posts/{id}/comments` | optional | `id`: post UUID; `?sort=best\|new\|old` (default `best`), `?cursor=` (`CommentsQuerySchema`) | `CommentsPage` (`@aresocial/shared/comments`) | A page of 50 top-level comments in `sort` order (pinned ones first, on the first page), each with its first 5 replies, 4 levels down and 300 replies at most, flat (#205). Build the tree with `buildCommentTree`; every comment has `replyCount`, and the tree's `moreReplies` says how many are missing. Same 404 / 403 as the post. Deleted or removed comments carry no text, author or votes; comments by someone who blocked you are `isUnavailable` |
| `GET` | `/api/v1/comments/{id}/replies` | optional | `?after=`: the newest reply you have from the server (`repliesAfter`) | `CommentReplies` | The next 20 replies to the comment, oldest first, each with its first replies like a page (#205). `INVALID` if `after` isn't a reply to it; same 404 / 403 as the post |
| `GET` | `/api/v1/comments/{id}/thread` | optional | `id`: comment UUID | `CommentThread` | For a link to a comment (`?comment=`, #419): the comments it answers (the nearest 100), the comment, and the first replies of each, flat. `path` holds the ids leading to it, outermost first. Add it to the post's list with `addThread` and pass `path` to `buildCommentTree`, which puts it first. Check that `postId` is the post you show. Same 404 / 403 as the post |
| `POST` | `/api/v1/posts/{id}/comments` | required | body `body`, optional `parentCommentId`, optional `clientKey` ([trying again](#trying-again)) (`CreateCommentBodySchema`; text rules `CommentBodySchema`) | 201 `CommentData & DraftChanged` | `FORBIDDEN` if you're banned or muted in the community, or either of you blocked the post's or parent's author. Notifies the parent's (or post's) author |
| `PATCH` | `/api/v1/comments/{id}` | required | body `body` | `CommentData` | Your own comments only (`FORBIDDEN` otherwise, or if you're banned or muted in the community). Keeps the old text in the edit history |
| `DELETE` | `/api/v1/comments/{id}` | required | — | 204 | Your own comments only. It then shows as deleted |
| `PUT` | `/api/v1/comments/{id}/vote` | required | body `value`: `1`, `-1` or `0` (`VoteBodySchema`) | `VoteResponse` | Sets your vote; safe to retry. 404 for deleted comments, hidden posts and blocks either way. `FORBIDDEN` while banned from the community, except `0` (#401). Self-votes don't change karma |
| `PUT` | `/api/v1/comments/{id}/save` | required | body `saved`: boolean (`SaveBodySchema`) | `SaveResponse` | Sets rather than toggles. Same 404s as voting |
| `POST` | `/api/v1/media/uploads` | required | body `purpose` (`"POST_IMAGE"`), `mimeType`, `size` (`CreateUploadSchema`) | 201 `UploadTicket` | `PUT` the file to `uploadUrl` with `headers` exactly as given, then call `.../complete`. Same types, sizes, quota and upload rate limit as the web. `503 UNAVAILABLE` while that kind's upload switch isn't on (#331); uploads that already have a ticket may still complete |
| `POST` | `/api/v1/media/uploads/{id}/complete` | required | `id`: upload UUID | `UploadStatus` | Starts processing; safe to retry. `INVALID` if the file isn't uploaded yet. Other people's uploads are 404 |
| `GET` | `/api/v1/media/uploads` | required | `?ids=a,b` (up to `MEDIA_LIMITS.photosMax`) | `UploadStatus[]` | One status check for every photo in the composer; poll until each is `ready` or `failed`. Other people's ids are left out |
| `POST` | `/api/v1/link-previews` | required | body `url` | `LinkPreviewState` | http(s) links only. Shared per link and fetched in the background; poll `GET .../{id}` while `pending`. Posting never waits for it. Link preview rate limit as on the web |
| `GET` | `/api/v1/link-previews/{id}` | required | `id`: preview UUID | `LinkPreviewState` | For polling |
| `GET` | `/api/v1/communities` | optional | `?sort=new\|popular` (default `new`), `?cursor=`, or `?q=` (`CommunitiesQuerySchema`) | `CommunitiesResponse`; with `q`, `CommunitySearchResponse` | The directory, newest or most members first, 60 at a time, with your `isMember` and `isOwner` (both `false` for guests). With `q` (#421) it searches every community instead and ignores `sort` and `cursor`: up to 60, best match first; `more` says there are others. `nameCheck` is the name to offer for a new community and whether it is `taken`, also by one that isn't listed; `null` if the text makes no valid name. A query under 2 characters finds nothing. Searching shares the quick search's rate limit |
| `POST` | `/api/v1/communities` | required | body `name`, optional `description`, `isNsfw` (`CreateCommunitySchema`) | 201 `CreateCommunityResponse` | You become its owner, first member and moderator. `CONFLICT` if the name is taken |
| `GET` | `/api/v1/communities/{name}` | optional | `name`: community name | `CommunityResponse` | Header, rules, active flairs and whether one is required (#320), moderators, next 5 upcoming events, your role and moderator permissions. `viewer.isBanned` (#401) means you're banned there: show that instead of Join. Requests a ban or mute refuses answer `FORBIDDEN` with a message that includes its end and the reason, where there are any (#537) |
| `PUT` | `/api/v1/communities/{name}/membership` | required | body `member`: boolean (`MembershipBodySchema`) | `MembershipResponse` | Joins or leaves; sets rather than toggles, so a retry is safe. `CONFLICT` if the owner tries to leave; `FORBIDDEN` to join while banned (#401) |
| `POST` | `/api/v1/communities/{name}/invites` | required | body `username` (`InviteBodySchema`) | 201 `MessageResponse` | Members only, and not while banned (`FORBIDDEN` otherwise). 404 if no such user; `CONFLICT` if they're a member or already invited. Notifies them |
| `POST` | `/api/v1/communities/{name}/events` | required | body `title`, optional `description`, `startTime`, `endTime` as ISO times, optional `clientKey` ([trying again](#trying-again)) (`CreateEventSchema`) | 201 `CreateEventResponse` | Moderators who can manage posts only (`FORBIDDEN` otherwise). Publishes a pinned announcement post and notifies the members |
| `PUT` | `/api/v1/events/{id}/rsvp` | required | body `going`: boolean (`RsvpBodySchema`) | `RsvpResponse` | Sets rather than toggles; safe to retry. `CONFLICT` once the event has ended; `FORBIDDEN` to go while banned from the community, cancelling still works (#401) |
| `GET` | `/api/v1/communities/{name}/posts` | optional | `?sort=new\|top\|controversial` (default `new`), `?cursor=`, `?flair=` (a flair id) | `Page<FeedPostData>` | The community's posts; with `flair`, only that flair's (#320) |
| `DELETE` | `/api/v1/communities/{name}` | required | body `confirmName`: the community's name again (`DeleteCommunityBodySchema`) | `MessageResponse` | Deletes the community (#271): it disappears for everyone with all its posts, comments and events, and every route about it answers `NOT_FOUND`. Nothing is erased, so global moderators still reach it, and its name stays taken (#399). The owner only (`FORBIDDEN` otherwise); `INVALID` if the name doesn't match |
| `GET` | `/api/v1/communities/{name}/settings` | required | — | `CommunitySettingsResponse` | Rules, every flair with its post count and whether flairs are required (#320), the moderator team (`isLeaving` marks someone whose account is waiting for deletion, #409) and what you may change (#271). `community.closedByPlatform` says the AreSocial team closed it, with `platformCloseReason`; `permissions.canReopen` is then false for its owner (#408). Moderators only (`FORBIDDEN` otherwise); `moderators` is empty unless you can manage the team |
| `POST` | `/api/v1/communities/{name}/rules` | required | body `title`, optional `description` (`RuleBodySchema`) | 201 `MessageResponse` | Adds a rule at the end. Needs "edit rules" |
| `PATCH` | `/api/v1/communities/{name}/rules/{id}` | required | body `title`, optional `description` (`RuleBodySchema`) | `MessageResponse` | Changes a rule. Needs "edit rules" |
| `DELETE` | `/api/v1/communities/{name}/rules/{id}` | required | — | `MessageResponse` | Deletes a rule. Needs "edit rules" |
| `PUT` | `/api/v1/communities/{name}/rules/order` | required | body `ids`: rule ids, first rule first (`RuleOrderBodySchema`) | `MessageResponse` | Reorders the rules. Needs "edit rules" |
| `GET` | `/api/v1/communities/{name}/flairs` | optional | — | `CommunityFlairsResponse` | The flairs authors can pick (active, in order) and whether new posts need one (#320) |
| `POST` | `/api/v1/communities/{name}/flairs` | required | body `name`, optional `colorHex` (`#RRGGBB`, `null` for the community's colour) (`CreateFlairBodySchema`) | 201 `MessageResponse` | Adds a flair at the end. Needs "edit rules". `CONFLICT` for a name the community already has (ignoring case) or past `FLAIR_LIMITS.perCommunityMax` |
| `PATCH` | `/api/v1/communities/{name}/flairs/{id}` | required | body any of `name`, `colorHex`, `active` (`UpdateFlairBodySchema`) | `MessageResponse` | Renames, recolours, retires (`active: false`) or brings back a flair. Retired flairs stay on their posts but can't be picked. Needs "edit rules" |
| `DELETE` | `/api/v1/communities/{name}/flairs/{id}` | required | — | `MessageResponse` | Deletes a flair. `CONFLICT` while any post uses it: retire it instead. Needs "edit rules" |
| `PUT` | `/api/v1/communities/{name}/flairs/order` | required | body `ids`: flair ids, first first (`FlairOrderBodySchema`) | `MessageResponse` | Reorders the flairs. Needs "edit rules" |
| `PUT` | `/api/v1/communities/{name}/flairs/required` | required | body `required`: boolean (`FlairRequiredBodySchema`) | `MessageResponse` | Makes a flair required or optional for new posts. Turning it on needs an active flair. Needs "edit rules" |
| `POST` | `/api/v1/communities/{name}/moderators` | required | body `username`, `permissions` {`canManagePosts`, `canRestrictUsers`, `canManageSettings`} (`AddModeratorBodySchema`) | 201 `MessageResponse` | Adds a member to the team, and tells them (#537). For someone already on it, only changes their permissions. Owner or global moderator; `CONFLICT` if they haven't joined, are banned, or their account is being deleted (#409) |
| `PATCH` | `/api/v1/communities/{name}/moderators/{userId}` | required | body `permissions` (`ModeratorPermissionsBodySchema`) | `MessageResponse` | Changes the permissions sent, at least one, and leaves the others as they are (#367). Owner or global moderator |
| `DELETE` | `/api/v1/communities/{name}/moderators/{userId}` | required | — | `MessageResponse` | Removes a moderator, and tells them (#537); `CONFLICT` for the owner. Owner or global moderator |
| `PUT` | `/api/v1/communities/{name}/status` | required | body `closed`: boolean, optional `reason` (`CommunityStatusBodySchema`) | `MessageResponse` | Closes or reopens. Owner or global moderator. A global moderator who isn't the owner closes for the AreSocial team (#408): `reason` is required (`INVALID` without one), it also works on a community its owner closed, the owner is told, and the owner's reopening is then `FORBIDDEN`. `CONFLICT` when already in that state. Reopening when the owner's account is gone or being deleted gives the community to a moderator or member, named in `message`; `CONFLICT` if nobody can take over (#409) |
| `POST` | `/api/v1/communities/{name}/transfer` | required | body `username` (`TransferBodySchema`) | `MessageResponse` | Hands the community to another member, not a banned one or one whose account is being deleted (`CONFLICT`, #409), and tells them (#537). The current owner only |
| `GET` | `/api/v1/communities/{name}/moderation` | required | `name`: community name | `ModerationPanelResponse` | The web's moderation panel (#270): reports, posts, comments, active bans and mutes, mod log and your permissions. `community.closedByPlatform`: closed by the AreSocial team (#408). Moderators, the owner and global moderators only (`FORBIDDEN` otherwise). Lists you can't act on come empty. A report's `post` or `comment` has `isDeleted` when it is already gone (#456). `reports` starts with up to 100 pending ones (urgent first, then oldest first, then those about you), then the 30 newest handled ones; `pendingReports` counts all pending ones except those about you (#410); page through all of them with `GET …/moderation/reports` |
| `GET` | `/api/v1/communities/{name}/moderation/reports` | required | query `status`: `PENDING` (default), `RESOLVED` or `DISMISSED`; `cursor` (`ModerationReportsQuerySchema`) | `ModerationReportsResponse` | The community's reports of one status, 30 at a time (#410). Pending: urgent first, then oldest first, then those about you, without their reporter. Handled: newest first. `counts` covers the whole queue: `PENDING` leaves out those about you, which `aboutYou` counts. Moderators, the owner and global moderators only, checked on every page (`FORBIDDEN` otherwise); a cursor from another community or status is `INVALID` |
| `POST` | `/api/v1/communities/{name}/moderation/reports/{id}` | required | body `decision`: `dismiss`, or `resolve` with `action` (`none`, `mute_1d`, `mute_2d`, `mute_7d`, `ban`) and `reason`, required for `ban` (`ReportDecisionBodySchema`) | `MessageResponse` | Decides a pending report. Resolving removes the reported post or comment, which needs "manage posts", and closes the other pending reports about it (the site-wide side too when you are a global moderator, #456); muting or banning also needs "restrict users" (`FORBIDDEN` otherwise, and nothing changes). Any moderator can dismiss. `CONFLICT` if already reviewed; reports about yourself are refused. `ban` follows the rules of `POST .../restrictions`; a refused ban leaves the report pending. The person gets one notification for everything that was done, with the reason (#537) |
| `POST` | `/api/v1/communities/{name}/moderation/posts/{id}/remove` | required | optional body `reason` (`RemovalBodySchema`) | `MessageResponse` | Removes a post. Needs "manage posts" (`FORBIDDEN` otherwise); `CONFLICT` if already removed. Its author is told, with the reason (#537). Closes the pending reports about it, except those about you; `message` says how many (#456). A community moderator closes the community's side; site-wide review stays open unless you are a global moderator |
| `PUT` | `/api/v1/communities/{name}/moderation/posts/{id}/flair` | required | body `flairId`: an active flair or `null` (`SetPostFlairBodySchema`) | `MessageResponse` | Changes any post's flair, logged as `CHANGE_POST_FLAIR`. Needs "manage posts" (#320) |
| `PUT` | `/api/v1/communities/{name}/moderation/posts/{id}/pin` | required | body `pinned`: boolean (`PinBodySchema`) | `MessageResponse` | Pins or unpins; sets rather than toggles. Needs "manage posts"; `CONFLICT` past the pin limit |
| `PUT` | `/api/v1/communities/{name}/moderation/posts/{id}/link-preview` | required | body `hidden`: boolean (`LinkPreviewHiddenBodySchema`) | `MessageResponse` | Hides or shows this post's link preview (#104); sets rather than toggles. Other posts with the link keep theirs; while hidden the author can't turn it back on. Needs "manage posts". `INVALID` for a post without a link, `CONFLICT` when already in that state |
| `DELETE` | `/api/v1/communities/{name}/moderation/posts/{id}/link-preview/image` | required | — | `MessageResponse` | Global moderators only (#104): removes the preview image from every post with this link, in every community. Kept as evidence. `CONFLICT` when the preview has no image |
| `GET` | `/api/v1/communities/{name}/moderation/posts/{id}/photos` | required | — | `HiddenPhotosResponse` | A removed post's photos as short-lived signed URLs. Needs "manage posts" (404 otherwise). Don't cache them |
| `POST` | `/api/v1/communities/{name}/moderation/comments/{id}/remove` | required | optional body `reason` (`RemovalBodySchema`) | `MessageResponse` | Removes a comment. Needs "manage posts". Its author is told, with the reason (#537). Closes the pending reports about it, like removing a post (#456) |
| `POST` | `/api/v1/communities/{name}/moderation/restrictions` | required | body `username`, `type`: `MUTE`\|`BAN`, `reason` (required for a ban, `INVALID` without one), optional `days` for a mute (`RestrictionBodySchema`) | 201 `MessageResponse` | Mutes (for `days`, or until lifted) or permanently bans, and tells the person, with the reason (#537). A ban ends the membership, moderator role and upcoming RSVPs (#401). Needs "restrict users"; `CONFLICT` if already restricted; `FORBIDDEN` to ban the owner, a global moderator, or (unless you are the owner or a global moderator) another moderator |
| `DELETE` | `/api/v1/communities/{name}/moderation/restrictions/{id}` | required | — | `MessageResponse` | Lifts a mute or ban, and tells the person if it was still in force (#537). Needs "restrict users" |

While an account waits for deletion (#144), every read shows its content without the author: posts and comments come with `authorHandle: "[deleted]"`, `authorUsername: null`, `authorImage: null` and `authorId: ""` (offer no profile link and no Block). If the account chose to remove its content, its posts are gone (404 on a direct link) and its comments come as deleted ones (`isDeleted: true`, no body). The account is left out of user search and moderator lists, and can't be invited.

## Adding an endpoint

1. Put the logic in a service that returns `ServiceResult` (the web's server actions may already have one).
2. Put the input schemas and response types in `@aresocial/shared`.
3. Write the route with `withApi()`: choose the auth mode, and pass `params`, `query` or `body` schemas.
4. Add its row to the reference above. The docs test fails until you do.
5. Add integration tests: success, 401, 403, 404 and invalid input as they apply.
