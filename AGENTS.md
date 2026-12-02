# AGENTS.md

## Commands

- Primary workflow uses Vite+ (`vp`) for project commands; use `vp run <script>` for scripts defined in `package.json`.
- pnpm is the package manager, pinned in `package.json`; install dependencies with `vp install`.
- Dev server: `vp dev`.
- Build/typecheck: `vp run build` (`tsc -b && vp build`).
- Lint: `vp lint`; GitHub annotation format: `vp lint --format=github`.
- Format: `vp fmt` (Oxfmt).
- Tests: `vp test --project node` for `src/**/*.test.ts`. Every test runs in Node; there is no browser project.
- Coverage: `vp run test:coverage` (`vp test run --coverage`).

## Architecture

- Single Vite app built on Effect UI (`effect/ui`, `effect/ui/html`, `effect/ui/kit`), a frontend framework for Effect based on the Elm Architecture. There is no React.
- Effect UI ships in the `effect` package since 4.2 (experimental: its APIs may change in minor releases); the dev inspector and MCP server come from `@effect/ui-devtools`. Keep every `effect` and `@effect/*` package on the same version. Its docs ship with the package: read `node_modules/effect/AGENTS.md` and the examples in `node_modules/effect/ai-docs/src/90_ui` before changing components, and prefer them over memory.
- Entrypoint is `src/main.ts`, which hydrates the root component `src/app.ts` and provides platform Layers only (the Router, and telemetry when enabled).
- Pages are server rendered: `src/entry.server.ts` is the server entry for the `HtmlServerVite` plugin in `vite.config.ts`. `vp dev` renders every request with it; `vp build` prerenders the paths in its `prerender` list to static HTML (`index.html`, `about.html`, `404.html`) that nginx serves. There is no Node server in production. Add a new route's path to `prerender`.
- Dev tools: `vp dev` mounts the Effect UI inspector overlay (bottom right: message log, instance tree, time travel) and starts a read-only MCP server at `http://127.0.0.1:4774/mcp`, registered for agents in `.mcp.json` as `effect-ui`. It only exists while the dev server runs. Use its tools (`list_sessions`, `list_instances`, `get_state`, `get_chain`) to inspect the running app instead of guessing at state.
- Code that runs during a render must work without `window`: `init` and `view` are pure, and the server runs no Command and no Subscription, so browser-only reads (localStorage, media queries) belong in those. A component whose data only exists in the browser provides its Layers with `Component.provide(C, layer, { server: false })` and its parent passes a `fallback` (see `UserList`, `AccountMenu`).
- The layout follows Effect UI's "Organizing an app" guide (`node_modules/effect/ai-docs/src/90_ui`), with each feature keeping its own domain instead of a top-level `domain` folder:
  - `src/features/<feature>/domain`: the feature's Schemas with their types, pure functions over them and `Query.Tag` invalidation tags (`user/domain/user.ts` with `UsersTag`, `user/domain/user-filter.ts`, `language`, `post`, `theme`, `debug/domain/debug-settings.ts`). Domain files import packages and other domain files only.
  - `src/queries`: every `Query.Service` (`list-users`, `get-debug-settings`, `feature-flag`), since pages, components and server rendering all read them.
  - `src/components`: app components shared across features or pages, such as the slotted `AppShell`.
  - `src/features/<feature>/{services,components}`: services with their Layers, and the components only that feature uses (`user`, `post`, `search`, `account`, `analytics`, `debug`, `theme`). A Command lives in the file of the component that runs it (`CreateUser` in `user-form.ts`, `RefetchUsers` in `user-list.ts`, `SetDebugFlag` in `account-menu.ts`, the theme Commands in `app.ts`). A component's own pure helpers sit next to it, named after it (`user-list-sort.ts`, `user-filter-segments.ts`, `user-form-validation.ts`).
  - `src/shared` holds code with no feature: `api` (HTTP client, errors, mock client), `ui` (view helpers) and `lib`. `src/infrastructure` holds app-wide platform Layers (config, telemetry, the Anthropic language model).
  - Every app import uses the `@/` alias (`@/features/user/domain/user`, `@/queries/list-users`, `@/components/app-shell`). Pages import features, components and queries; nothing imports pages except `app.ts`.
- Composition: the root `App` keeps the route and theme state and fills `AppShell`'s `nav`, `actions`, `main` and `footer` slots. Each page composes features: children by value with `onEmit` (`UserFilter` inside `UserList`'s `filter` slot), children by service with `Feature.Service`, and `Component.lazy` when a child only needs to be split off (`AccountMenu`). `UserCreation` (`features/user/components/user-creation.ts`) is the feature contract `HomePage` renders. `HomePage` provides `CreateUserForm` for it from a Layer built with `import()`, so the form stays in its own chunk and a test can provide a fake. Build a slot's content in locals before passing the slots map; inline values can leave the map's type uninferred.
- Routes are the `AppRoute` union in `src/routes.ts`; one component per route lives in `src/pages`, in folders that mirror the URL (`home/home-page.ts`, `about/about-page.ts`, and `not-found-page.ts` for the `NotFound` route). Build links with `AppRoute.<Tag>.href()`.
- A component is Schemas for props, Model, messages and events plus pure `init`, `update` and `view` functions (`Html.component({...}).make({...})`). Side effects are Commands (`Command.Service`) and Subscriptions; data is loaded with queries (`Query.Service`) declared in the component's `queries`.
- Each component provides the domain Layers it needs with `Component.provide`. The plain name (`UserList`) has them provided; `UserListNoDeps` is exported for tests.
- URL state is owned by the route: the user filter lives in the `filter` search param of `Home` and is written with `Router.patchSearch`.
- API access goes through `src/shared/api/client.ts` (`ApiLive`) and prepends `VITE_API_BASE_URL`.
- Debug flags are persisted in localStorage keys `debug:simulation:v1`, `debug:otel:v1` and `debug:flags:v1`; changing them reloads the page so the Layers are rebuilt.
- Analytics and feature flags go through the `Analytics` service (`src/features/analytics/services/analytics.ts`, PostHog). The create-user form is gated by the `allow-user-creation` flag. In `vp dev`, Debug → Force Feature Flags (`debug:flags:v1`) turns every flag on; production builds ignore it.
- The command center uses Anthropic through the Vite `/anthropic` proxy and requires `ANTHROPIC_API_KEY` (no `VITE_` prefix, so it never reaches the client bundle) for successful AI calls.

## Env And Proxies

- Copy `.env.example` for local env names; important Vite vars are `VITE_API_BASE_URL`, `VITE_OTLP_BASE_URL`, `VITE_PUBLIC_POSTHOG_KEY`, `VITE_PUBLIC_POSTHOG_HOST`, and `VITE_APP_VERSION`, plus the server-only `ANTHROPIC_API_KEY`. Every `VITE_*` variable is public: it is inlined into the client bundle.
- Vite dev proxies `/api`, `/otlp`, `/ingest`, and `/anthropic`; Docker/nginx also proxies `/api`, `/otlp`, and `/ingest`.
- nginx serves one prerendered HTML file per route (`try_files $uri $uri.html`) and `404.html` with a 404 status for everything else; there is no SPA fallback.
- Docker build args set Vite-time URLs; Docker runtime env (`API_URL`, `API_HOST`, `OTLP_URL`, `POSTHOG_REGION`) is substituted into `nginx.conf`.

## Testing Notes

- Effect service tests use `@effect/vitest`, `it.effect`, and `TestClock.adjust` to skip simulated sleeps/timeouts.
- Component tests use Effect UI's test tools with `it.effect`: a `Story` (`effect/ui/testing`) drives `update` and checks the Model and issued Commands; an `HtmlScene` (`effect/ui/html/testing`) drives the view with clicks and typing and checks what it shows.
- Test the `NoDeps` component. Write query results with `loaded(name, value)` / `loadFailed(name, error)`, settle Commands with `resolve`, and acknowledge events with `emitted`; a test fails if any of them is left unsettled.
- A Scene of a parent does not render a child component's own view; test the child on its own.
- Test API services with `src/shared/api/mock-client.ts` instead of real network calls.

## Style

- Imports, Tailwind classes inside `cn`/`cva`/`cx` calls, and `package.json` scripts are sorted by `oxfmt` config.
- `oxfmt` ignores `index.html`, `observability`, and the anti-slop Oxlint plugins.
- Lint is strict and must pass with no warnings: no ternaries (use early returns or small named helpers), no manual `_tag` comparisons (use `Predicate.isTagged` or `Match`), and blank lines between statements where `anti-slop/require-readable-spacing` asks for them. `vp lint --fix` fixes the spacing.
- Shared UI lives in `src/shared/ui` as view functions that take `h` and return an element builder (`Button(h, { variant }).on("click", message).children("Save")`), styled with `cva`/`cn` and Tailwind v4 tokens from `src/index.css`.
- Popups (select, menu, dialog, tooltip) use the headless `effect/ui/kit` components directly; their shared classes are exported from `src/shared/ui/{select,menu,tooltip}.ts`. Style popup state with `data-open`, `data-highlighted`, `data-starting-style`, and `data-ending-style`.
- Name messages as facts in the past tense (`ClickedSort`, `SucceededCreateUser`), never as instructions.
- Icons come from the framework-free `lucide` package through `Icon(h, IconNode)`.

## Vite+ Workflow

- Vite+ is the unified toolchain in this repo (`vite-plus` in `devDependencies`, `vite` overridden to `@voidzero-dev/vite-plus-core`).
- `vp <name>` runs built-in Vite+ commands; `vp run <name>` runs `package.json` scripts or `vite.config.ts` tasks.
- Use `vp run <script>` when the project defines a script, such as `build` or `test:coverage`.
- This repo configures Vite+ directly in `vite.config.ts` (`fmt`, `lint`, `staged`, and plugins), and lint enforces `vite-plus/prefer-vite-plus-imports`.
- Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Vite+ Tooling

- `vp toolchain` shows versions and relationships in the active Vite+ release.
- Use `vp toolchain <tool>` (for example `vp toolchain vite`) to inspect one tool.
- Use `vp toolchain --global` to inspect the global toolchain.
- Use `vp why <package>` for dependency graph debugging.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes or before first run on a fresh checkout.
- [ ] Run `vp check` and `vp test` for full validation (format, lint, type check, and tests) when preparing a branch.
- [ ] Run targeted commands via `vp` for smaller changes (`dev`, `build`, `lint`, `test`, `test:coverage`).
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.
