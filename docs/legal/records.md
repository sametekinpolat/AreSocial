# Activity records and legal holds (#267)

Turkish law (5651 and its regulations) expects a hosting provider to be able
to say, when a court or the authorities ask, which account published a
piece of content and from where. AreSocial keeps that in one append-only
table, `ContentOrigin`, and nowhere else.

## What is recorded

One row per action, written in the same database transaction as the action
itself: if the row can't be written, the action fails.

| Action | `targetId` |
| --- | --- |
| `SIGN_UP` | the new user |
| `POST_CREATE`, `POST_EDIT` | the post |
| `COMMENT_CREATE`, `COMMENT_EDIT` | the comment |
| `MEDIA_UPLOAD` | the upload |
| `COMMUNITY_CREATE` | the community |
| `REPORT_CREATE` | the report |
| `INVITE_SEND` | the invite |

Each row holds the account, time, IP address, source port (when the proxy
supplies it, see [deployment](../deployment.md#activity-records-267)), the
app (`WEB`, `MOBILE`, `SYSTEM` for scripts), the web or mobile session and
the user agent. Votes, saves, follows and reading are **not** recorded.

Rows have no foreign keys, so they outlive the account and the content; a
database trigger refuses every `UPDATE`.

## Who can see them

- **The user:** their own rows, in "Download your data"
  (`activity-records.json`).
- **Global moderators:** Moderation → Evidence → Activity records, by
  username, email, post link or id. A reason is required; every lookup and
  CSV export is written to the evidence access log (`RECORD_LOOKUP`,
  `RECORD_EXPORT`) with the reason and the ids of the rows shown.
- **Nobody else.** Community moderators can't see them, there is no
  `/api/v1` route, and the values are never written to application logs or
  sent to a third party.

## How long

`LEGAL_RECORD_RETENTION_DAYS`, default 730 days (2 years). The worker's
daily `legal-records-expire` job deletes older rows, except those on legal
hold.

## Legal hold

A global moderator can hold an account's rows or a post's or comment's
rows, with a reason (e.g. the request number). Held rows never expire until
the hold is released. Placing and releasing are written to the access log
(`LEGAL_HOLD`, `LEGAL_HOLD_RELEASE`).

## Privacy notice wording

> To meet our legal obligations, when you sign up, post, comment, upload a
> file, report, invite someone or create a community, we record the IP
> address and port, the app and the time. Only our platform staff can see
> these records, only when they give a reason, and every look is logged. We
> keep them for 2 years, or longer when a court or authority asks us to.
> You can see your own records in "Download your data".
