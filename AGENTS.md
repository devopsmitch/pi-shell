# Project guidelines

TypeScript CLI that gives the Pi agent harness a plain shell-prompt interface: a `> ` prompt, streamed text output, and persistent sessions, with no TUI. Built on the Pi SDK (`@earendil-works/pi-coding-agent`). Runs on Node 24+.

## Git
- Brief, one-line commit messages where possible.
- Imperative, capitalized, no trailing period, no type prefixes (e.g. `Add /resume to switch to a previously saved session`).
- One logical change per commit, with its tests.
- Branches: commits go straight to `main` while the project is `0.x`. After `1.0.0`, work happens on `feat/` and `fix/` branches and merges to `main`. Prefixes belong on branch names, not commit messages.
- Never push. The maintainer pushes.

## Versioning
- Semantic versions, starting at `0.1.0` (`package.json`). Git tags are `v`-prefixed (`v0.1.0`).
- While `0.x`, commands, config and behaviour are unstable and may change between minor releases. `1.0.0` marks them stable.
- Tag releases on `main`.

## Comments
- Brief: one or two lines.
- Only explain what isn't obvious from reading the code (why, constraints, gotchas).
- A file may start with a short doc comment saying what it is for.

## Code
- ESM TypeScript with `strict` and `noUncheckedIndexedAccess`. Import local files with the `.ts` extension. Use `import type` for types (`verbatimModuleSyntax`).
- Keep logic that can be pure (rendering, parsing, matching, formatting) in I/O-free functions, like `activity.ts`, `usage.ts` and `model-select.ts`. Keep terminal and filesystem access thin and inject it so it can be faked.
- Assistant text goes to stdout. Activity and diagnostics go to stderr, so piped output stays clean.
- Reuse Pi's settings, credential storage and resource discovery. Derive provider and model lists from the SDK instead of hardcoding them.
- Don't swallow errors. A failure that must not stop the flow (for example, opening a browser) is ignored on purpose and says so in a comment.
- Destructive commands (`/delete`) must never act on the active session, and must say they can't be undone.
- Pin dependencies to exact versions in `package.json`. Add a dependency only when the standard library can't do the job.

## Tests
- Write tests alongside each change; aim for good coverage.
- Vitest, in `test/<module>.test.ts`. Table-driven (`it.each`) where it fits.
- Tests never touch the real network, a real provider, the user's `~/.pi` directory or a real browser. Inject fakes for the prompter, filesystem and process launchers, and mock `node:child_process` where needed.
- For a safety rule, break the code and confirm a test fails, then restore it.
- Before committing, run `npm run typecheck` and `npm test`. CI runs both on Node 24 with `npm ci --ignore-scripts`.

## Live testing
- Use `--in-memory` for smoke runs so no session file is written. Anything that writes to `~/.pi/agent` (sessions, `auth.json`, settings) or signs in or out of a provider needs the user's OK first.
- Never print credentials, API keys or tokens. When checking logs or output for one, make sure the variable is non-empty first.
- Don't run `/delete` against the user's real sessions.

## Layout and tooling
- `src/pi-shell.ts` is the entry point. Other modules sit next to it in `src/`.
- `bin/pi-shell.mjs` is the global launcher. It runs the project's own `tsx`, so `npm link` works from any directory.
- Scripts: `npm start`, `npm run dev`, `npm run typecheck`, `npm test`, `npm run test:watch`.
- Secrets come from Pi's credential storage or the environment, never from code, config files in the repo, or logs.
- User-visible behaviour (commands, env vars, flags) is documented in `README.md`. Update it in the same commit.
