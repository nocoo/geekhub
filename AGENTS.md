# GeekHub

Single-user RSS reader: Vite/React SPA + Hono Worker (`geekhub.hexly.ai`), D1 source of truth.
Docs: [README](README.md) · [Arch](docs/01-architecture.md) · [Import](docs/04-data-import.md) · [Deploy](docs/05-deployment.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Dev: `bun run setup` (migrate + empty seed, keeps imports); `bun run dev` -> `geekhub.dev.hexly.ai` (`:7005`); secrets in `.dev.vars.local`.
- Tests: no prod keys; `test:l2` = CI `L3` (`:17005`), `test:l3` = CI `L4` (`:27005`); `gate:security` needs `gitleaks`/`osv-scanner`.
- CSV: `bun run db:import <dir> --check|--local|--remote` (Python 3; `--remote` needs authz); preserve source IDs & ownership.

## Invariants

- Shared D1 (`migrations/` schema; `package.json` = UI & `/api/live`); never partition by Access subject, email, or `user_id`.
- Feed URL edits keep articles/state; `docs/archieve/` is historical outside build/lint/test (still scanned by `gate:security`).
- Verify Access JWT (sig/iss/aud, fail closed in prod); local identity & mock AI are loopback-only.
- `src/web` browser, `src/worker` server, `src/shared` shared; never import AI `/server` or secrets into web.
- Parameterize SQL, sanitize HTML, validate outbound URLs/redirects; feed work uses Queues only (no Cron/floating promises/Worker FS).
- Fetch logs live only in `FeedLogCache` DO (500 cap); never add `@cloudflare/workers-types` (`cf-typegen` owns types).
- Use `@nocoo/basalt` (`system1-design-basalt`) & `@nocoo/next-ai` (`/server`); keep MVVM, green identity, scroll anchor.
- CD (`pipeline.yml`) deploys `b1-dist` + D1 migrations on `main`; `bun run deploy`, remote migrations, `db:import --remote` need authz.

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml)).

- `L2 Runtime`: `N/A` (via `L3`/`L4`); `L1` gates v8 >= 90/85% on `src/{shared,worker,web/lib}/**`.
- Hooks: `pre-commit` runs `S1`/`S2`/`L1` (`G1` `planned`); `pre-push` runs `test:l2`+`gate:security` (`B1`/`L4`+ref scope `planned`).

## Resources & Isolation

| Lane | Endpoint / State | Boundary |
| --- | --- | --- |
| Dev | `geekhub.dev.hexly.ai` (`:7005`), `.wrangler/state/` | Local data; never deploy |
| Tests | L3 `:17005`, L4 `:27005`, `.wrangler/tests/{l2,l3}-*` | Per-run SQLite, stripped CF creds, `_test_marker` |
| Prod | `geekhub.hexly.ai` (D1, Queue, Access, `AI_ENCRYPTION_KEY`) | Encrypted AI keys; read-only unless authz |
