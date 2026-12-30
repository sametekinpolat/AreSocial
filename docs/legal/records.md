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
| `POST_CREATE`, `POST_EDIT` | the post, including event announcements |
| `COMMENT_CREATE`, `COMMENT_EDIT` | the comment |
| `MEDIA_UPLOAD` | the upload |
| `COMMUNITY_CREATE` | the community |
| `REPORT_CREATE` | the report |
| `INVITE_SEND` | the invite |
| `MESSAGE_SEND` | the direct message |

Each row holds the account, time, IP address, source port (when the proxy
supplies it, see [deployment](../deployment.md#activity-records-267)), the
app (`WEB`, `MOBILE`, `SYSTEM` for scripts), the web or mobile session and
the user agent. Votes, saves, follows, event RSVPs and reading are **not**
recorded.

Events created before this fix (#412) have no record of where they were
posted from. None were added afterwards: a made-up row would look like real
evidence.

Rows have no foreign keys, so they outlive the account and the content; a
database trigger refuses every `UPDATE`.

## Sign-ins (#266)

Every browser and app sign-in is a `WebSession` or `MobileSession` row:
when it started and was last used, the address it signed in from and the
last one seen, the approximate place and network looked up locally from
that address, the browser or device, the app's build number (#432), and when and why it ended. Ending a
session marks it ended; the row stays for the retention period below,
counted from when it ended. The owner sees their own in Settings → Devices
and in `sessions.json`; global moderators see them in the same lookup as
activity records (and in its CSV as `WEB_SIGN_IN` / `APP_SIGN_IN` rows).
Sign-ins are part of a search for an account, by username, email or id, and
cover every account it matches. A search for a post or another single item
has none, and its CSV says so.

## Who can see them

- **The user:** their own rows, in "Download your data"
  (`activity-records.json`).
- **Global moderators:** Moderation → Evidence → Activity records, by
  username, email, post link or id, and optionally for a period. A reason
  is required; every lookup and CSV export is written to the evidence
  access log (see below).
- **Nobody else.** Community moderators can't see them, there is no
  `/api/v1` route, and the values are never written to application logs or
  sent to a third party.

## Lookup and export (#414)

- **Period.** "From" and "To" are calendar days in Istanbul time, and both
  count in full. The times in the rows are UTC. A sign-in belongs to a
  period if it started before the period ended and was last used, or ended,
  after it began. "Last used" is stored with a delay (up to 5 minutes on the
  web, 15 in the app), so a sign-in last used that shortly before the period
  is included too.
- **Screen.** Shows the newest 500 records and how many match in total.
- **CSV.** Has every matching record, read from one fixed view of the
  database, or isn't made at all. Above 50,000 records it is refused: export
  shorter periods instead. It is also refused if it takes longer than 30
  seconds. The limits are in `EVIDENCE_LIMITS` and `legal-records.ts`.
- **What the file says about itself.** It starts with `#` lines: the search,
  the accounts it matched (or that none did), the period, when it was
  exported, the reason, the number of records and sign-ins, and that older
  records are deleted unless on legal hold.
- **Access log.** `RECORD_LOOKUP` keeps the search, period, reason, total and
  the ids of the rows shown. `RECORD_EXPORT` keeps the search, period,
  reason, the counts and the file's SHA-256 instead of every id, so a file
  can later be checked against the log. A refused export isn't logged,
  because nothing was handed out.

Exports made before this change stopped at the 500 newest records without
saying so. A `RECORD_EXPORT` entry with exactly 500 records was probably cut
short.

## How long

`LEGAL_RECORD_RETENTION_DAYS`, default 730 days (2 years). The worker's
daily `legal-records-expire` job deletes older rows, and sessions that
ended that long ago, except those on legal hold (an account hold covers its
sessions too).

## Legal hold

A global moderator can hold an account's rows or a post's or comment's
rows, with a reason (e.g. the request number). Held rows never expire until
the hold is released. Placing and releasing are written to the access log
(`LEGAL_HOLD`, `LEGAL_HOLD_RELEASE`).

The hold also keeps the photos of that account, post or comment past their own
retention period (#455, see [the media docs](../media/README.md)).

It also keeps who the account was (#415). When an account is deleted, its
username, email addresses and name move to a `DeletedAccount` row, and the
records hold only the account's id. That row stays while the account, or a
post or comment of theirs, is on hold, so a search by username or email still
finds the records and the CSV still shows the username.

Without a hold, the row stays for `MEDIA_EVIDENCE_RETENTION_DAYS` after the
deletion, and after that for as long as any activity record or sign-in of the
account is kept. The daily `expire` job deletes it once nothing needs it; the
full rule is in the media docs. Until then nobody can take the username or
join with that university address.

## Privacy notice wording

> To meet our legal obligations, when you sign up, post, comment, schedule
> an event, send a direct message, upload a file, report, invite someone or
> create a community, we record the IP address and port, the app and the
> time. We also keep a record of each
> device you sign in with: its IP addresses, an approximate city and network
> worked out from them on our own servers (never your device's GPS, and no
> address is sent to anyone else), and when it was used and signed out.
> You can see and sign out your devices in Settings → Devices. Only our
> platform staff can see these records, only when they give a reason, and
> every look is logged. We keep them for 2 years after the action or the
> sign-out, or longer when a court or authority asks us to. You can download
> your own records in "Download your data".
