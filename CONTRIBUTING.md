# Contributing to AreSocial

Thanks for your interest in AreSocial. Contributions are welcome. This guide explains how we work, so that your time is well spent and your pull request can be merged without surprises.

**The short version:** open an issue first, agree on the plan in the issue, then open a pull request against `development` that links to it.

---

## 1. Start with an issue

Every change starts as an issue, including small ones. We don't merge pull requests that arrive without one: the issue is where we agree on *what* to build and *why*, before anyone spends time on *how*.

### Before you open one

- Search [existing issues](https://github.com/sametekinpolat/AreSocial/issues), open and closed. If one already covers your idea or bug, comment there instead of opening a new one.
- Check the milestones. The current focus is **Mobile 1.0**: bringing every feature to the Expo app. Work that fits the current milestone is the most likely to be picked up quickly.

When you [open an issue](https://github.com/sametekinpolat/AreSocial/issues/new/choose), pick one of the templates: **Bug report**, **Feature or change proposal** or **Question**. They ask for the details below.

### Reporting a bug

Include:

- **What happened** and **what you expected**
- **Steps to reproduce**, as short as you can make them
- **Where**: web or mobile app, browser or device, and the branch or version
- Screenshots, logs or error messages, if you have them

> **Security issues:** don't open a public issue. Email [sametekinpolat@hotmail.com](mailto:sametekinpolat@hotmail.com) instead, and give us time to fix it before it is disclosed.

### Proposing a feature or change

Write the issue so someone who hasn't seen the code can follow it. The proposal template uses this shape:

```markdown
## Goal
What should be possible, and for whom. One or two sentences.

## How it works today
What the app does now, with the relevant files or pages if you know them.

## Proposal
What you'd change. Bullet points are fine. Rough is fine.

## Things to consider
Edge cases, security, privacy, web/mobile differences, open questions.

## What the acceptance criteria will need to cover
The outcomes that would show this is done.
```

You don't need a full design. A proposal that is honest about what is still open is more useful than a confident one that skips the hard parts.

### From issue to "ready"

1. A maintainer reads the issue, asks questions and adds labels (`bug`, `enhancement`, `mobile`, `api`, `severity: …` and so on).
2. We agree on the plan in the issue's comments. Once it is settled, the maintainer writes the **acceptance criteria** into the issue.
3. If you want to work on it, say so in a comment. Wait until the issue is **assigned to you** before you start coding. This avoids two people doing the same work, or someone building something we can't accept.

Issues labelled `good first issue` or `help wanted` are good places to start.

---

## 2. Set up the project

AreSocial is a pnpm monorepo:

```
apps/web        Next.js web app, API (/api/v1), Prisma, media worker
apps/mobile     Expo app
packages/shared Code both apps use: schemas and limits, API client, design tokens, rich text
```

You'll need Node 24, pnpm (the version pinned in `package.json`), and for the web app Postgres, Redis and an S3-compatible store.

```sh
pnpm install
cp apps/web/.env.example apps/web/.env        # then fill it in
pnpm prisma migrate dev
pnpm dev                                       # web dev server
```

For the mobile app, see [`apps/mobile/README.md`](apps/mobile/README.md). For every command and for running the web app, the worker and Expo together against a phone, see [`docs/monorepo.md`](docs/monorepo.md).

---

## 3. Make your change

### Branches

- `main` is what is deployed. Nobody pushes to it directly.
- `development` is where work is merged. **Cut your branch from `development`, and target `development` with your pull request.**

Name your branch after the issue:

```
feat/<issue>-<short-description>     feat/272-mobile-deep-links
fix/<issue>-<short-description>      fix/301-feed-paging
chore/<short-description>            chore/prisma-seed-config
docs/<short-description>
```

Keep your branch up to date by merging or rebasing `development` into it.

### Commits

- One logical change per commit, written in the imperative: *Add …*, *Fix …*, *Open … in the app*.
- End the subject with the issue number: `Add /api/v1/auth endpoints for email links (#272)`.
- An optional scope prefix helps when it's not obvious: `mobile: …`, `web: …`, `docs: …`.

### How we write code here

- **Build from the shared kit.** Compose pages and screens from the existing UI components, design tokens and hooks. Don't hardcode colours, sizes or limits: limits and validation come from the Zod schemas in `packages/shared`.
- **Keep text readable.** Text needs a contrast of at least 4.5:1 with what is behind it, icons 3:1, in both themes and with every community colour. The text roles and each fill's `-fg` role already do: put `text-danger-fill-fg` on `bg-danger-fill`, never `text-white`. Don't fade text with opacity. Tests check the tokens and the kit's tones.
- **Lists on the web follow the server.** After an action the page is sent again, so never keep a hand-edited copy of its data:
  - Render a list straight from its props. Keep only what belongs to the screen in state: filters, open forms, messages.
  - A list that loads more pages merges the fresh first page into what is loaded, as `mergeFirstPage` does.
  - A button that changes at once shows its guess while the request runs, then the server's value.
  - Copy a prop into state only as the draft of a form.
- **Web and mobile stay in step.** A user-facing feature should work and look consistent on both. If your change only covers one side, say so in the issue and the pull request, so the other side can be tracked.
- **`packages/shared` runs everywhere**: browser, server and React Native. It must not import Next, React DOM, Prisma, Node built-ins or the web app's `@/` alias. The linter enforces this.
- **Database changes** go through a Prisma migration, committed with the change. Migrations run in the order of their folder names, so a new one must sort after every migration already merged:
  1. Update your branch from `development`, then create the migration without applying it: `pnpm prisma migrate dev --create-only --name <what-changed>`.
  2. Look at the newest folder in `apps/web/prisma/migrations`. If its date is later than yours, rename your folder to a few minutes after it. Do this before applying it: a database that has already run it under the old name must be reset.
  3. Apply it with `pnpm prisma migrate dev`.

  Never rename, edit or delete a merged migration; add a new one instead. CI checks all of this and suggests a name if yours is wrong. To check your commits yourself, run `git fetch origin`, then `node scripts/check-migrations.mjs origin/development`. If another migration was merged after your checks ran, update your branch: GitHub's "Re-run" tests the old state again.
- **Stay in scope.** Do what the issue's acceptance criteria ask. If you notice something else worth fixing, open a new issue for it rather than adding it to your pull request.
- **No personal data in page addresses**, such as an email address: browsers keep addresses in their history, and servers write them to logs. A form that asks for it needs `method="post"`, because the browser may send it before the page's scripts have loaded.
- **Never commit secrets** (`.env` files, keys, tokens, keystores).

### Tests

Add or update tests for what you change. Before you push, run:

```sh
pnpm lint
pnpm typecheck
pnpm test
```

If you touched server code that talks to the database or a flow a user clicks through, also run `pnpm test:integration` or `pnpm test:e2e`. CI runs lint, typecheck and every test on each pull request, and they must pass. The browser and integration tests run there in parts: open the part that failed (`e2e-part` or `integration-part`) to see why, and its summary lists tests that passed only on a retry. Pages for reading have a limit on the size of their scripts (`tests/e2e/page-weight.spec.ts`). A pull request that changes only documents skips those two suites (`scripts/docs-only.mjs`).

---

## 4. Open a pull request

The pull request template asks for the points below. Fill it in rather than deleting it.

- **Target `development`**, not `main`.
- **Link the issue** in the description with `Closes #<number>` (or `Part of #<number>` if it only covers part of it).
- Describe **what changed and why**, and **how you tested it**. For UI changes, add screenshots or a short recording, from web and from mobile where both are affected.
- Go through the issue's acceptance criteria and say how each is met. If one isn't, say why.
- Keep pull requests focused. Several small pull requests for one issue are easier to review than one large one; use `Part of #<number>` for each.
- Open it as a **draft** if you'd like early feedback before it's finished.

### Review

A maintainer will review your pull request. Expect questions and requests for changes: that's normal and not a judgement of your work. Push follow-up commits to the same branch rather than opening a new pull request. Once it's approved and CI is green, a maintainer merges it into `development`. Changes reach `main`, and the deployed app, when `development` is released.

Pull requests that have no linked issue, that weren't agreed in the issue, or that change a lot beyond their issue's scope may be closed with a request to open or discuss an issue first. That's not a no: it's how we keep the project coherent.

---

## 5. Licence

AreSocial is licensed under the [GNU Affero General Public License v3.0](LICENCE) (`AGPL-3.0-only`), with the additional terms in [NOTICE](NOTICE).

By opening a pull request, you agree that:

- Your contribution is licensed under `AGPL-3.0-only` with the same additional terms, like the rest of the project.
- You also give Samet Ekin Polat, the project's owner, a perpetual, worldwide, non-exclusive, royalty-free and irrevocable licence to use, change, distribute and sublicense your contribution, and to release it under other licence terms, including noncommercial or commercial ones.
- You wrote the contribution, or have the right to submit it on these terms.

You keep the copyright to your work, and versions already released under the AGPL stay available under it.

---

Questions that aren't a bug or a feature? Open an issue labelled `question`. Thanks for helping make AreSocial better.
