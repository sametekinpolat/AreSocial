# AreSocial mobile

The Expo app (#162). It talks to the web app's API (`/api/v1`, see [docs/api](../../docs/api/README.md)) and shares its tokens, validation and API client with the web through `@aresocial/shared`.

For now the app runs only in **Expo Go**, with no store builds. EAS builds come near release.

## Run it on your phone

You need the web dev server running on your computer and the phone on the **same Wi-Fi network**.

Once the development build is on the phone (step 1), `scripts\dev.bat` in the repository root does steps 2 to 5 for you, and works over USB too: see "Develop against a phone" in [docs/monorepo.md](../../docs/monorepo.md#develop-against-a-phone).

1. Install a **development build** of the app. Expo Go can't run it: the post editor and the photo picker are native modules. With Android Studio installed and the phone plugged in (USB debugging on), from `apps/mobile`:

   ```powershell
   pnpm android
   ```

   This builds the app and installs it. Rebuild only after adding or updating a native package; JavaScript changes just need a reload. (A build without a phone: `cd android; ./gradlew assembleDebug`, then install `android/app/build/outputs/apk/debug/app-debug.apk`.)
2. Start the web app from the repository root (it serves the API):

   ```powershell
   pnpm dev
   ```

3. Find your computer's address on the local network. On Windows run `ipconfig` and use the IPv4 address of your Wi-Fi adapter. On macOS run `ipconfig getifaddr en0`.
4. Create `apps/mobile/.env` from the example and set that address:

   ```powershell
   Copy-Item apps/mobile/.env.example apps/mobile/.env
   ```

   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.20:3000
   ```

   `localhost` doesn't work: on the phone it means the phone itself.
5. Start the app's dev server, then open the app on the phone:

   ```powershell
   pnpm --filter @aresocial/mobile start
   ```

### Checking speed

Debug builds are slow on purpose: native code isn't optimised and JavaScript runs in dev mode. Holding delete in the editor, for example, lags there and not in a real build. To judge how fast something feels, use the optimised build with the dev server in production mode (developer tools and the dev-only screens are off):

```powershell
pnpm --filter @aresocial/mobile android:fast
pnpm --filter @aresocial/mobile start:fast
```

If the phone can't connect:

- Allow Node.js through the Windows firewall on private networks (Windows asks the first time).
- Some networks (guest, university or office Wi-Fi) block devices from reaching each other. Try a phone hotspot, or `pnpm --filter @aresocial/mobile start -- --tunnel` for the app bundle. The API address must still be reachable from the phone.
- After changing `.env`, restart the Expo server with `--clear`.

`EXPO_PUBLIC_*` values are built into the app and readable by anyone who has it. Never put secrets in them.

## What works so far

- **Reading, with or without an account (#173):** the home feed (newest first, infinite scroll, pull to refresh), post pages and community pages (Posts / About, sorted new, top or controversial). Guests see a "Log in" button; sign-in opens over the current screen and returns to it.
- Posts look like the web's: rich text (spoilers, tables, code, links that open in an in-app browser), photos with a full-screen viewer, video (loads when played), link previews and event tickets. Signed-in users can vote on posts (#176); guests are asked to log in. RSVP and joining come in their own issues.
- **Comments (#178):** threads like the web's (two indent levels, then "replying to"; tap a thread line to collapse it), sorted Best / New / Old with pinned first, and Markdown shown as rich text. Signed-in users comment and reply from a bar above the keyboard, edit and delete their own comments (the phone asks before deleting), vote on and save comments. Deleted, removed and blocked comments use the web's wording.
- Log in with email or username, register, "check your email" with resend, and forgot password.
- Onboarding, the same steps as the web: set a password, choose a new username, or add a username and email.
- Email links (confirming an email, resetting a password) open the app in the staging build, once Android has verified the site. Otherwise they open the website, as in the dev app; then log in in the app.
- Light and dark mode follow the phone's setting. Community colours work like on the web (`<CommunityTheme>`).
- In development builds, the account sheet (tap your avatar on the feed) links to a **styleguide** with every kit component.

## How it fits together

| Path | What it is |
| --- | --- |
| `src/app/` | Screens (Expo Router). `_layout.tsx` shows the groups the session allows (`src/lib/routing.ts`): `(app)` for reading, `(auth)` as a modal while signed out, `(onboarding)`, or `offline`. |
| `src/components/ui/` | The native UI kit. Screens are built only from it. Forms go in `Screen`, `FormScreen` (`src/components/layout/`) or `Sheet`, which keep the field being typed in and the buttons reachable while the keyboard is open (#365). A new `Modal` ends with a `ToastViewport`, or it covers the toasts; what a choice in a `Sheet` opens goes through `useSheetFollowUp`; a form in a sheet shows its error with `useSheetError` (#491). |
| `src/components/post/`, `src/components/rich-text/` | Post card, media, event ticket, the infinite post list, and the native rich-text renderer. |
| `src/hooks/use-posts.ts` | Feed, post and community queries (TanStack Query, API cursors). |
| `src/components/comments/`, `src/hooks/use-comments.ts` | The comment thread, the comment bar, and their queries and writes. `src/lib/comment-rows.ts` turns the reply tree into list rows. |
| `src/theme/` | `ThemeProvider` and `CommunityTheme`: theme colours from `@aresocial/shared/design`, applied as NativeWind CSS variables. |
| `src/providers/session.tsx` | Who is signed in, and which onboarding step is due. |
| `src/lib/secure-tokens.ts` | Session tokens, stored only in the device's secure storage. |
| `src/lib/api.ts` | The shared API client, with silent token refresh. |

**Drawing errors (#442).** An error while drawing would close a release build. The root layout catches it for each screen (`ScreenError` in `src/components/layout/error-screen.tsx`), and for everything around the screens (`AppError`). New screens need nothing extra. Errors in a button press or a timer are not caught: handle those where they happen. A development build shows its own error overlay first; `start:fast` shows what people see.

**Fresh content (#376).** Coming back to the app reloads what is older than 30 seconds (`src/lib/query-client.ts`, `src/hooks/use-app-focus.ts`), except lists with more than one page loaded; post lists start again from the top after 30 minutes. A new query that must not reload then, because the answer is logged or a failure would replace a form, needs `refetchOnWindowFocus: false`. So does one whose "Load more" adds to it, once more was loaded. For pull to refresh, use `usePullRefresh`.

**Design tokens** live in `packages/shared/src/design/`. The web's `globals.css` is the reference, and `apps/web/tests/unit/design-tokens.test.ts` fails if the two drift apart. Change a colour in both places.

**Styling** uses NativeWind (Tailwind 3 classes) with the same role names as the web (`bg-surface`, `text-fg-muted`, `bg-tint`…). There is no default Tailwind palette, so raw colours can't sneak in. Opacity modifiers such as `bg-tint/40` don't work with these variables: use the `tint-soft` / `tint-softer` roles instead.

- Components that accept a `className` combine it with their own classes through `cx` (`src/lib/cx.ts`), so the caller's class wins, like the web's `cn`.
- The web uses Tailwind 4, so a class copied from it may not exist here. Tailwind skips such a class silently, but `tests/classes.test.ts` reports it.
- One rem is 16 points, as on the web (`inlineRem` in `metro.config.js`), so the same class gives the same size. If sizes look old after pulling a change to it, restart the Expo server with `--clear`.
- What people tap is at least 44 points high, by its size or with `hitSlop` (#385). A scroll view cuts off what sticks out of it, so give scrolling rows some padding.

**Sessions** follow [docs/auth/mobile-sessions.md](../../docs/auth/mobile-sessions.md):

- tokens are kept only in SecureStore (Keychain / Keystore), never in AsyncStorage or logs;
- the access token is refreshed shortly before it expires;
- if the server refuses the refresh, the app signs out and says why;
- network and server errors never sign you out. Once your account is loaded, a failed reload changes nothing on screen; the offline screen shows only when there is no account to show yet (at launch or right after logging in), and it checks again when you return to the app;
- a phone problem never signs you out either (#373). If the saved session can't be read, the app tries again for about a second, then keeps it and shows the offline screen with "Try again" and "Sign out". If the session can't be saved, it stays in memory until the app closes, and a notice says so. Calls to secure storage for the session give up after 5 seconds;
- a saved change to your account is shown with `updateAccount` from the API's answer. Call `reload()` after it without waiting for it;
- signing out is immediate on any connection, and the server session is ended in the background, also after a restart (`src/lib/pending-sign-outs.ts`);
- every sign-in and sign-out goes through the API client, so requests of the last account can't affect the next one.

## Checks

```powershell
pnpm --filter @aresocial/mobile lint
```

```powershell
pnpm --filter @aresocial/mobile typecheck
```

```powershell
pnpm --filter @aresocial/mobile test
```

They also run in CI with the rest of the repository. Add packages with `npx expo install <name>` (from `apps/mobile`) so versions match the Expo SDK.
