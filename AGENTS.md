# AGENTS.md

## Commands

- Use `pnpm` (pinned as `pnpm@11.21.0`). A single `pnpm-lock.yaml` at the repo root covers the whole workspace; do not add nested lockfiles.
- Root scripts run through Turborepo and cover every workspace package:
  - `pnpm dev` — `turbo run dev --filter=web`; Next dev server at `http://localhost:3000`.
  - `pnpm build` — `turbo run build` (Next production build plus TypeScript check; also compiles the CLI to `dist/`).
  - `pnpm lint` — `turbo run lint`.
  - `pnpm typecheck` — `turbo run typecheck` (`tsc --noEmit` in `apps/web`).
  - `pnpm test` — Vitest in `apps/web` and `packages/cli`, plus Deno unit tests for shared Edge Function helpers.
  - `pnpm edge:check` — type-checks the `send-reminders`, `send-test-push`, and `telegram-bot` Edge Functions with the `supabase/functions/deno.json` import map.
  - `pnpm format` / `pnpm format:check` — Prettier over the repo; `.prettierignore` excludes `packages/cli`, `apps/web/components/ui`, and generated dirs.
  - `pnpm check` — format check, Turbo lint/typecheck/build, all Vitest + Deno tests, and Edge Function type-check.
  - `pnpm --filter web run doctor` — React Doctor (`npx react-doctor@latest`). Run it after changing React/Next code in `apps/web`; keep the score at 100 and fix new warnings instead of ignoring them. Use `run doctor`: bare `pnpm doctor` is pnpm's built-in command.
- `pnpm publish:cli` — builds and publishes `@eskaladev/cash` from the repo root.
- Target one package with `pnpm --filter web <script>` or `pnpm --filter @eskaladev/cash <script>`.
- Turbo caches `build`, `lint`, `typecheck`, and `test`; `dev` is persistent and uncached.
- Never claim tests passed without running them.

## Git

- Git workflow: direct
- Base branch: main

## Repo Layout

- pnpm workspace + Turborepo monorepo. `pnpm-workspace.yaml` globs `apps/*` and `packages/*`; `turbo.json` defines the task graph.
- `apps/web/` — the Next.js 16 App Router app. Paths in the App Shape, UI, Tooling, and Supabase sections below are relative to this directory unless stated otherwise.
- `packages/cli/` — `@eskaladev/cash`: TypeScript compiled with `tsc` to `dist/`, tests with Vitest, published from the repo root with `pnpm publish:cli`.
- `packages/loan-interest/` — `@eskala/loan-interest` (private): the only loan balance and monthly interest calculation. The web app imports the package, `send-reminders` imports its source by path, and the CLI build compiles it into `dist/loan-interest/` (`#loan-interest`). Keep it free of imports so it runs in Deno.
- `supabase/` — shared backend infrastructure: `migrations/`, `functions/` (`send-reminders`, `send-test-push`, `telegram-bot`), `config.toml`.
- `docs/` — supporting docs (email, Telegram, reminders, payment alerts).
- `graphify-out/` — generated knowledge graph; query it before broad code exploration.

## App Shape

- Next.js 16 App Router app rooted at `apps/web/`. Main entrypoints are `apps/web/app/layout.tsx`, `apps/web/app/page.tsx`, and `apps/web/app/globals.css`.
- The TypeScript alias `@/*` maps to the `apps/web/` root.
- This project uses Next 16; use `apps/web/proxy.ts` with exported `proxy()` for request interception, not deprecated `middleware.ts`.
- Features are fully self-contained under `apps/web/features/<domain>/` (accounts, auth, budgets, categories, custody, dashboard, installments, loans, monthly-plan, payment-alerts, recurring-payments, reports, savings, settings, transactions, wishlist), each with a subset of `{components,schemas,types,server,lib}`. Features do not import each other.
- Data layer per feature: `features/<domain>/server/queries.ts` (server Supabase client fetch) and `features/<domain>/server/actions.ts` (`"use server"` mutations ending in `revalidatePath`). `features/<domain>/lib/` holds pure helpers only.
- Server Actions return `ActionResult` through `runAction` (`lib/run-action.ts`): Next.js hides thrown messages in production. Throw `UserError` for a message the user should read; any other error is logged and replaced by a generic one. In the browser, always call them as `unwrapAction(await action())`, or a failure looks like a success. `features/auth` keeps its own `{ error }` result because it redirects.
- Server-first pattern (see `features/custody/` or `features/savings/` as reference): `app/**/page.tsx` fetches via `server/queries.ts` and passes data as props; panels are thin client orchestrators (dialog state + selection) composed from server sections; dialogs call `server/actions.ts` via `useTransition` + `toast`. Route-level `loading.tsx` replaces per-query skeletons.
- `apps/web/components/` (including `components/ui/`) and `apps/web/lib/` are the shared namespace. When a component is needed by multiple features, move it to `components/` (e.g. `components/category-select.tsx`) or compose it as a slot prop from the route file (`app/**` may import any feature). Do not add barrel files.

## Testing

- Vitest 3 in `apps/web`, configured in `apps/web/vitest.config.ts`: `environment: "node"` and the `@` alias mapped to the app root.
- Tests are colocated next to the module they cover (`foo.test.ts`). Existing tests target pure helpers and schemas. For `server-only` modules, mock the guard with `vi.mock("server-only", () => ({}))`.
- No React Testing Library, Playwright, or component/end-to-end tests yet; add them only when the task requires it.
- `packages/cli` has its own Vitest suite under `packages/cli/src/__tests__/` (flag parsing, config/session parsing, formatting).
- Deno Edge Function helpers have colocated unit tests under `supabase/functions/`; run them with `pnpm edge:test`.
- `pnpm test` runs both suites through Turbo. Run the focused test file while iterating; report only tests actually executed.

## Architectural Exceptions

These are deliberate decisions, not hidden debt. Match them; do not "fix" them without asking.

- Shared code lives in `apps/web/components/` and `apps/web/lib/`, not in `src/shared/` as the next-architecture skill prefers. Keep one namespace; do not duplicate it.
- Feature layers are `server/` (queries + actions) and `lib/` (pure helpers), not the skill's `services/` + `actions/` + `utils/` split.
- `apps/web/components/quick-create-category-dialog.tsx`, `quick-create-account-dialog.tsx`, and `create-transaction-dialog.tsx` import actions/schemas from features (shared → feature). Accepted while they live in `components/`; if one moves into a feature, pass it as a slot prop from the route file instead.

## UI And Styling

- Tailwind is v4 via `@tailwindcss/postcss`; there is no `tailwind.config.*`. Theme tokens and Tailwind imports live in `apps/web/app/globals.css`.
- shadcn is configured in `apps/web/components.json` with `style: "base-nova"` (Base UI, not Radix: use the `render` prop instead of `asChild`), `rsc: true`, `tsx: true`, aliases to `@/components`, `@/components/ui`, `@/lib`, and `@/lib/utils`.
- Shared UI primitives live under `apps/web/components/ui`; do not hand-edit generated primitives (Prettier ignores that directory). Use `cn` from `@/lib/utils` for class merging.
- Never edit files in `apps/web/components/ui/` (shadcn). To change their look, override from outside: `className` at the call site, a wrapper component in `apps/web/components/` (e.g. `status-badge.tsx`), or a `[data-slot="..."]` rule in `app/globals.css` (e.g. badge radius).
- Accessibility: link each field with its error using `fieldErrorProps` and `fieldErrorId` (`lib/field-error.ts`), give row menus an `itemName`, and import `DialogContent` from `@/components/dialog-content` (Spanish close button). Each page renders its own `<main>`; the dashboard layout does not.
- Components are Server Components by default. Add `"use client"` only where hooks, event handlers, or browser APIs require it.

## Tooling Notes

- ESLint uses `eslint-config-next/core-web-vitals` plus `eslint-config-next/typescript` from `apps/web/eslint.config.mjs`; generated Next output, repo-local skills in `.agents/**`, and `next-env.d.ts` are ignored.
- TypeScript is v6 in `apps/web` (the JS-API line). Do not bump to 7 (`tsgo`): `typescript-eslint`/`@typescript-eslint/typescript-estree` do not support TS 7 yet, and the TS 7 npm package ships no `lib/typescript.js` JS API, which breaks `pnpm lint` through `eslint-config-next`. `packages/cli` pins its own TypeScript 5.8 toolchain.
- Tables use shadcn `Table*` primitives from `components/ui/table.tsx` directly, inside a `Card`. No table wrapper and no TanStack Table. Each list owns its search input (`TableSearchInput`, `lib/search.ts` `matchesQuery`) and segmented filters; no pagination or sort.
- Zod is v4 in `apps/web`: import from `zod` (not `zod/v3`). Forms with `z.coerce` fields use `resolver: zodResolver(schema) as Resolver<XValues>` (see any `*-dialog.tsx`). The CLI still uses zod 3 and stays on it until migrated.
- `apps/web/next.config.ts` only sets `devIndicators: false`; avoid inventing config unless a change needs it.

## Supabase

- Supabase project: `Eskala Cash` (`yadpullgqqehyusoonxs`) in `sa-east-1`; chosen because the user is in Peru.
- Local env uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `apps/web/.env.local` (template in `apps/web/.env.example`); keep real values out of git because `.env*` is ignored.
- Supabase SSR clients live in `apps/web/lib/supabase/*` (`server.ts`, `proxy.ts`, `admin.ts`, `env.ts`); auth session refresh is wired through Next 16 `apps/web/proxy.ts`.
- Migrations and edge functions live in the root `supabase/` directory, shared by local and production.
- RLS is enforced in Supabase. Keep `import "server-only"` on privileged modules (`lib/supabase/admin.ts`, `lib/calendar-token.ts`, and feature `server/queries.ts` files).

## Deployment

- Production runs on Vercel + Supabase cloud. The Vercel project's Root Directory must be `apps/web` (manual dashboard action, still pending). GitHub Actions runs `pnpm check` on pushes and pull requests; configure branch protection separately if checks should be required to merge.
- Apply production migrations from the repo root with `supabase db push` (link first with `supabase link --project-ref yadpullgqqehyusoonxs` if needed).
- Production env vars are the same two `NEXT_PUBLIC_*` Supabase values.

## eskala-cash

- CLI lives in `packages/cli/` as a workspace package, published independently as `@eskaladev/cash`.
- Build: `pnpm --filter @eskaladev/cash build` (tsc → `dist/`). Test: `pnpm --filter @eskaladev/cash test` (vitest). Publish: `pnpm publish:cli` from the repo root.
- Agent skills live under `skills/cash/cash-*/SKILL.md` (`cash-transactions`, `cash-recurring`, `cash-reports`, `cash-events`, `cash-budgets`, `cash-debts`, `cash-savings`, `cash-wishlist`). Copy each to `~/.agents/skills/<name>/SKILL.md` (with symlink from `~/.claude/skills/<name>`) for global discovery.
- Quick reference: `eskala-cash transactions new --type expense --amount 100 -d "desc" --json`, `eskala-cash debts --json`.
