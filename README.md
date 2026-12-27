# pi-shell

[![CI](https://github.com/devopsmitch/pi-shell/actions/workflows/ci.yml/badge.svg)](https://github.com/devopsmitch/pi-shell/actions/workflows/ci.yml)

Minimal shell-prompt interface for the [Pi](https://pi.dev) agent harness — no
TUI, just clean text and persistent sessions.

Conversation context and history carry across turns, and across runs unless
started with `--new` or `--in-memory`.

## Requirements

- Node.js 24+
- A configured Pi provider/credential. Sign in from pi-shell with
  `/login <provider>` (API-key providers), set an API-key env var before
  launch, or use ambient cloud credentials (e.g. an AWS profile for Bedrock).
  pi-shell reuses Pi's standard settings, credentials, and resource discovery.

## Install

```bash
npm install
```

## Run

```bash
npm start            # resume the most recent session for this directory
npm start -- --new   # force a fresh persistent session
npm start -- --in-memory   # ephemeral session, nothing written to disk
```

## Commands

Typed at the `> ` prompt:

- `/login [provider]` — sign in to a provider. With no argument, lists every
  provider Pi supports (derived from the SDK, so new providers appear
  automatically); or pass a provider id directly, e.g. `/login amazon-bedrock`.
  If a provider supports more than one auth method (API key and OAuth), you
  are asked which to use; otherwise it goes straight through. API-key sign-in
  is the tested path; OAuth sign-in works for some providers (e.g. Kiro's
  Builder ID device-code flow) but browser auto-launch and the subscription
  providers (Claude Pro, ChatGPT) are Stage 2 and not yet verified.
  Sign-in URLs are opened in your default browser and always printed too.
  Over SSH (`SSH_CONNECTION`, `SSH_CLIENT` or `SSH_TTY` set) nothing is
  launched; set `PI_SHELL_NO_BROWSER=1` to turn it off elsewhere.
- `/logout [provider]` — remove a stored credential.
- `/auth` — show configured providers (stored credentials and ambient auth).
- `/model [query]` — list available models, or switch to the one matching
  `query` (substring of provider/id/name).
- `/usage` — token counts, estimated cost, and context window use for the
  current session. Cost is estimated from the model catalog's per-token
  prices, covers this session only, and will not match your provider bill.
  Models without per-token pricing (e.g. Kiro, which bills in credits) show
  cost as n/a.
- `/sessions` — list saved sessions for this directory (newest first), with a
  preview of each. The currently-active session is marked `*`.
- `/resume [number]` — switch to a previously saved session. With a number it
  opens that session directly (`/resume 1`); with no argument it lists the
  sessions and prompts for one. Resuming the already-active session is a no-op.
- `/new` — start a fresh persistent session.
- `/delete [selection]` — delete saved sessions. With a selection it removes
  them directly: a single index (`/delete 2`), several (`/delete 1 3`), a range
  (`/delete 2-5`), or `/delete all`. With no argument it lists the sessions and
  prompts for which to remove. The currently-active session is never deleted.
  Deletion removes the session's JSONL file from disk and cannot be undone.
- `/help` — show commands.
- `/exit` or `/quit` — leave. `Ctrl+D` (EOF) also exits.

`Ctrl+C` interrupts an in-progress response; pressing it when idle exits.

Any other input is sent to the agent, including Pi's own slash-commands and
prompt-template expansion.

## Authentication

pi-shell reuses Pi's standard credential storage (`~/.pi/agent/auth.json`) and
ambient credentials, so you can authenticate any of these ways:

- `/login <provider>` inside pi-shell (run `/login` with no argument to see
  every supported provider id).
- An environment variable before launch, e.g. `export OPENROUTER_API_KEY=...`
  or `export GEMINI_API_KEY=...`.
- Ambient cloud credentials (e.g. an AWS profile for Bedrock).
- The regular `pi` TUI's `/login` (for OAuth subscriptions, until Stage 2).

## How it works

Built on the Pi TypeScript SDK (`@earendil-works/pi-coding-agent`):

- `createAgentSession()` wires up the model, tools, context files, and
  credentials using Pi's normal discovery.
- `SessionManager.continueRecent()` / `.create()` / `.inMemory()` control
  persistence. Persistent sessions are stored as JSONL under
  `~/.pi/agent/sessions/`.
- `session.subscribe()` streams assistant `text_delta` events straight to
  stdout for plain-text output.

### Extensions

pi-shell loads Pi extensions, including model providers, the same way Pi does.
Install one once with Pi's package manager:

```bash
pi install npm:pi-provider-kiro
```

That installs it under `~/.pi/agent` and records it in Pi's settings, so every
pi-shell session (and the regular `pi` TUI) picks it up from any directory.

Extensions run with your full permissions, so only install packages you trust.

## Development

```bash
npm run typecheck    # tsc --noEmit
npm test             # vitest run
npm run test:watch   # vitest in watch mode
npm run dev          # tsx watch
npm link             # install the global pi-shell command from this checkout
```

Run `npm run typecheck` and `npm test` before committing. CI runs both on
Node 24 with `npm ci --ignore-scripts`.

Project conventions, in addition to the general engineering guidelines:

- **Tooling:** npm scripts are the entry point; there is no Makefile.
  `bin/pi-shell.mjs` is the global launcher and runs the project's own `tsx`,
  so `npm link` works from any directory.
- **Layout:** `src/pi-shell.ts` is the entry point, with the other modules
  beside it in `src/`. Tests live in `test/<module>.test.ts`.
- **TypeScript:** ESM with `strict` and `noUncheckedIndexedAccess`. Import
  local files with the `.ts` extension and use `import type` for types.
- **Pure logic:** keep rendering, parsing, matching and formatting in I/O-free
  functions (see `activity.ts`, `usage.ts`, `model-select.ts`). Keep terminal
  and filesystem access thin and injected so tests can fake it.
- **Output streams:** assistant text goes to stdout. Activity and diagnostics
  go to stderr, so piped output stays clean.
- **Pi integration:** reuse Pi's settings, credential storage and resource
  discovery. Derive provider and model lists from the SDK rather than
  hardcoding them.
- **Errors:** don't swallow them. A failure that must not stop the flow (for
  example, opening a browser) is ignored on purpose, with a comment saying so.
- **Destructive commands:** `/delete` never acts on the active session and
  says it can't be undone.
- **Dependencies:** pinned to exact versions in `package.json`.
- **Docs:** user-visible behaviour (commands, env vars, flags) is documented in
  this README and updated in the same commit as the change.
- **Versioning:** commits go straight to `main` while the project is `0.x`.
  After `1.0.0`, work happens on `feat/` and `fix/` branches.

### Tests

- Vitest, table-driven (`it.each`) where it fits.
- Tests never touch the real network, a real provider, the user's `~/.pi`
  directory or a real browser. Inject fakes for the prompter, filesystem and
  process launchers, and mock `node:child_process` where needed.
- For a safety rule, break the code and confirm a test fails, then restore it.

### Live testing

- Use `--in-memory` for smoke runs so no session file is written.
- Anything that writes to `~/.pi/agent` (sessions, `auth.json`, settings) or
  signs in or out of a provider needs the maintainer's OK first.
- Never print credentials, API keys or tokens. When checking logs or output for
  one, make sure the variable is non-empty first.
- Don't run `/delete` against real sessions.

## License

MIT — see [LICENSE](LICENSE). Dependencies are licensed separately under their
own terms.

