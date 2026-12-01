import { layerHttp } from "@effect/ui/html/HtmlServerHttp";
import { document } from "virtual:@effect/ui/document";

import { App } from "@/app";
import { AppRoute } from "@/routes";

/**
 * The server entry, read by the `HtmlServerVite` plugin.
 *
 * `vp dev` renders every request with it, and `vp build` uses it to
 * prerender the pages listed in `prerender` into static HTML files, which
 * nginx serves and `src/main.ts` hydrates. Nothing here runs in production
 * at request time.
 *
 * The render runs `init` and `view` and fetches queries; it runs no Command
 * and no Subscription. Components whose data only exists in the browser (the
 * user list, the account menu) provide their Layers with `server: false` and
 * render a fallback here.
 */
export default layerHttp(App, {
  routes: AppRoute,
  document,
  base: import.meta.env.BASE_URL,
});

/** The pages written as static HTML at build time. */
export const prerender = [
  AppRoute.Home.href(),
  AppRoute.About.href(),
  // Any path no route matches renders the not-found page, which the build
  // writes to `404.html` for nginx to serve with a 404 status.
  "/404",
];
