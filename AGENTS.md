# GeekHub

Single-user RSS reader: Vite/React SPA + Hono Worker (`geekhub.hexly.ai`), D1 source of truth.
Docs: [README](README.md) · [Arch](docs/01-architecture.md) · [Import](docs/04-data-import.md) · [Deploy](docs/05-deployment.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Dev: `bun run setup` (D1 UUID local migrate + empty seed, keeps imports); `bun run dev` (`cf dev --mode local`) -> `geekhub.dev.hexly.ai` (`:7005`); secrets in `.dev.vars.local`.
- Cloudflare CLI (`cf@1.0.0`, config in `cloudflare.config.ts`): `bun run cf-typegen` (`cf workers types --mode local` -> `.cloudflare/types/index.d.ts`), `bun run build` (`cf build` -> `.cloudflare/output`), `bun run deploy:check` (`cf deploy --prebuilt --dry-run`), D1 migrations via `cf d1 migrations apply <UUID>`.
- Quality: `bun run check` (`bun fmt --check --no-script && bun lint --no-script --max-warnings=0 && bun run typecheck`), `bun run format:write`, `bun run lint:fix`, `bun run test:coverage` (`bun test`, `bunfig.toml` + `tests/unit/preload.ts`).
- Tests: no prod keys; `test:l2` = CI `L3` (`:17005`), `test:l3` = CI `L4` (`:27005`); `gate:security` needs `gitleaks`/`osv-scanner`.
- CSV: `bun run db:import <dir> --check|--local|--remote` (Python 3; `--remote` needs authz); preserve source IDs & ownership.

## Invariants

- Shared D1 (`migrations/` schema; `package.json` = UI & `/api/live`, following `system1-live`); never partition by Access subject, email, or `user_id`.
- Feed URL edits keep articles/state; `docs/archieve/` is historical outside build/lint/test (still scanned by `gate:security`).
- Verify Access JWT (sig/iss/aud, fail closed in prod); local identity & mock AI are loopback-only.
- `src/web` browser, `src/worker` server, `src/shared` shared; never import AI `/server` or secrets into web.
- Parameterize SQL, sanitize HTML, validate outbound URLs/redirects; feed work uses Queues only (no Cron/floating promises/Worker FS).
- Fetch logs live only in `FeedLogCache` DO (500 cap); never add `@cloudflare/workers-types` (`cf-typegen` owns types).
- Use `@nocoo/basalt` (`system1-design-basalt`) & `@nocoo/next-ai` (`/server`); keep MVVM, green identity, scroll anchor.
- CD (`pipeline.yml`) deploys `.cloudflare/output` (`cf-output-<sha>`) + D1 UUID migrations (`c502f821-0242-46c5-8bdf-f73dc7ad1ee7`) on `main`; `bun run deploy`, remote migrations, `db:import --remote` need authz.

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml)).

- `L2 Runtime`: `N/A` (via `L3`/`L4`); `L1` enforces aggregate Bun LCOV lines/functions >= 90% and zero unimported files on `src/{shared,worker,web/lib}/**/*.ts` via `base-ci` `bun-test` (`lcov_gate.ts`).
- Bun 1.5 gaps: `bun test --coverage` emits no `BRF`/`BRH` branch records (branch gate N/A; `/* v8 ignore */` ignored), and `test.only` exits `0` unless blocked by `bun lint` (`bun:test/no-focused-tests`). `bun lint`/`bun fmt` lack Biome `css/*`, `html/*`, `performance/noDelete`, and `security/noSecrets` (covered by G1 `gitleaks`).
- `S1: Types` runs `actions/setup-node` before `bun-check` because `cf workers types` requires Node >= 22.18.0 (`cloudflare.config.ts` loading is unsupported on Bun).
- Hooks (`.githooks/`, `core.hooksPath .githooks`): `pre-commit` runs staged `bun fmt --check`, `bun lint`, `gitleaks`, and index-snapshot `typecheck` + `test:coverage`; `pre-push` runs `scripts/hooks.ts push` (`test:l2` + `gate:security`; `B1`/`L4`+ref scope `planned`).

## Resources & Isolation

| Lane | Endpoint / State | Boundary |
| --- | --- | --- |
| Dev | `geekhub.dev.hexly.ai` (`:7005`), `.cloudflare/state/` | Local data (`local` mode); never deploy |
| Tests | L3 `:17005`, L4 `:27005`, `.cloudflare/tests/{l2,l3}-*` | Per-run SQLite (`test` mode), stripped CF creds, `_test_marker` |
| Prod | `geekhub.hexly.ai` (D1, Queue, Access, `AI_ENCRYPTION_KEY`) | Encrypted AI keys; read-only unless authz |
