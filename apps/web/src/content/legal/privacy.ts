import type { LegalDoc } from "./types";

export const privacy: LegalDoc = {
  kind: "markdown",
  slug: "privacy",
  title: "Privacy Policy",
  description: "What AreSocial collects, why, how long it's kept, and how to get a copy or delete it.",
  version: "privacy-2026-12-26-draft",
  updated: "2026-12-26",
  draft: true,
  body: `
This policy is a placeholder. The final text is being written and will be reviewed before AreSocial opens to everyone.

## What we collect

Placeholder: account details, what you post, and the devices and addresses you sign in from.

## Why we use it

Placeholder: running the service, keeping accounts secure, and moderation.

## Push notifications

If you allow notifications in the app, we send them through Expo and Google (Firebase Cloud Messaging). They receive an identifier for your phone, the kind of notification, your unread count and a link to what it's about. They don't receive names, titles or message text from AreSocial. You can turn notifications off in your phone's settings.

## How long we keep it

Placeholder: retention periods, including records kept for legal reasons.

## Your choices

Placeholder: downloading a copy of your data, privacy settings, and deleting your account.

## Contact

Placeholder: how to reach us about privacy.
`.trim(),
};
