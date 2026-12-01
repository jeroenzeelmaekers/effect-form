import path from "path";

import { DevToolsVite } from "@effect/ui-devtools/node";
import { plugin as effectUiServer } from "@effect/ui/html/HtmlServerVite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv, lazyPlugins } from "vite-plus";

import fmt from "./.oxfmtrc.json";
import lintConfig from "./.oxlintrc.json";

// `@effect/ui` is deliberately not listed: grouping it into one vendor chunk
// pulls framework modules that only lazy pages use back into the initial load.
const vendorChunks = {
  effect: ["effect"],
  ai: ["@effect/ai-anthropic"],
  posthog: ["posthog-js"],
} satisfies Record<string, ReadonlyArray<string>>;

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  // Every `VITE_*` variable is inlined into the client bundle, so a secret
  // must never carry that prefix. Fail loudly on the old name.
  if (env.VITE_ANTHROPIC_API_KEY) {
    throw new Error(
      "VITE_ANTHROPIC_API_KEY would be shipped to the browser. Rename it to ANTHROPIC_API_KEY.",
    );
  }

  // Read only here, on the dev server, and sent by the `/anthropic` proxy.
  const anthropicApiKey = env.ANTHROPIC_API_KEY ?? "";

  return {
    staged: {
      "*": "vp check --fix",
    },
    fmt,
    lint: {
      // SAFETY: lintConfig is imported from the checked-in Vite+ configuration JSON.
      ...(lintConfig as any),
      options: {
        typeAware: true,
        typeCheck: true,
      },
      jsPlugins: [
        {
          name: "vite-plus",
          specifier: "vite-plus/oxlint-plugin",
        },
        {
          name: "anti-slop",
          specifier: "./tools/oxlint/anti-slop/index.ts",
        },
        {
          name: "anti-slop-effect",
          specifier: "./tools/oxlint/anti-slop/effect/index.ts",
        },
        {
          name: "shadcn",
          specifier: "@shadcn/lint",
        },
      ],
    },
    plugins: lazyPlugins(() => [
      tailwindcss(),
      // Renders the app on the server in `vp dev` and prerenders the pages
      // listed in `src/entry.server.ts` at build time.
      effectUiServer({ entry: "/src/entry.server.ts" }),
      // Dev only: an inspector overlay in the page (message log, instance
      // tree, time travel) and a local MCP server at
      // http://127.0.0.1:4774/mcp that agents use to read the running app.
      // `.mcp.json` points Claude Code at it. Agents can only read: pass
      // `dispatch: true` to also let them send messages to components.
      DevToolsVite.plugin({ overlay: { position: "BottomRight" } }),
    ]),
    server: {
      // direnv keeps the Nix flake inputs under `.direnv/`, including their
      // `tsconfig.json` and `index.html` files. Watching them makes Vite
      // clear its cache and reload the page whenever they change.
      watch: { ignored: ["**/.direnv/**"] },
      proxy: {
        "/anthropic": {
          target: "https://api.anthropic.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/anthropic/, ""),
          configure: (proxy) => {
            proxy.on("proxyReq", (proxyReq) => {
              proxyReq.setHeader("x-api-key", anthropicApiKey);
              proxyReq.removeHeader("origin");
              proxyReq.removeHeader("referer");
            });
          },
        },
        "/api": {
          target: "https://jsonplaceholder.typicode.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ""),
        },
        "/otlp": {
          target: "http://localhost:4318",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/otlp/, ""),
        },
        "/ingest/static": {
          target: "https://eu-assets.i.posthog.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/ingest/, ""),
        },
        "/ingest/array": {
          target: "https://eu-assets.i.posthog.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/ingest/, ""),
        },
        "/ingest": {
          target: "https://eu.i.posthog.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/ingest/, ""),
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: Object.entries(vendorChunks).map(([name, deps]) => {
              const group = {
                name,
                test: (id: string) => {
                  const normalizedId = id.replaceAll("\\", "/");

                  return deps.some((dep) =>
                    normalizedId.includes(`node_modules/${dep}`),
                  );
                },
              };

              if (name === "ai") {
                return {
                  ...group,
                  includeDependenciesRecursively: false,
                  priority: 20,
                };
              }

              return group;
            }),
          },
          strictExecutionOrder: true,
        },
      },
    },
  };
});
