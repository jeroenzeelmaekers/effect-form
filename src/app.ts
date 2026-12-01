import {
  Command,
  Component,
  Head,
  Router,
  Subscription,
  UiSchema,
} from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Predicate, Schema, Stream } from "effect";

import { AccountMenu } from "@/domains/account/components/account-menu";
import { CommandCenter } from "@/domains/search/components/command-center";
import { Analytics } from "@/infrastructure/analytics";
import { AboutPage } from "@/pages/about/about-page";
import { HomePage } from "@/pages/home-page";
import { AppRoute } from "@/routes";
import { CookieBanner } from "@/shared/components/cookie-banner";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  ApplyThemeColor,
  StoreTheme,
  storedThemeChanges,
  Theme,
  themeClass,
} from "@/shared/theme/theme";

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  LoadedStoredTheme: { theme: Theme },
  PickedAccountTheme: { theme: Theme },
});

/** `aria-current="page"` for the link of the route being shown. */
const currentPage = (
  route: typeof AppRoute.Type,
  tag: (typeof AppRoute.Type)["_tag"],
) => {
  if (Predicate.isTagged(route, tag)) return "page" as const;

  return undefined;
};

const navLinkClass =
  "text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground transition-colors aria-[current=page]:font-bold";

/**
 * The root component: the application shell around the current page.
 *
 * - A visually hidden skip-to-content link for keyboard and screen-reader
 *   users.
 * - A top `<header>` with the main navigation, the command center and the
 *   account menu.
 * - A `<main id="main">` area with the page for the current route.
 * - The cookie banner for analytics opt-in.
 *
 * The root owns the two pieces of app-wide state: the route, which the
 * Router delivers as messages, and the theme, which it writes to `<html>`
 * through the document head.
 */
export const AppNoDeps = Html.component({
  name: "App",
  // The first route arrives through props and every later one as a message,
  // which keeps `init` pure and puts navigation in the log.
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({
    route: AppRoute,
    theme: Theme,
  }),
  message: AppMessage,
}).make({
  // The server can't read the stored theme, so every render starts from
  // `system`, which leaves the colors to the stylesheet's media query. In the
  // browser the Subscription below reports the stored theme at once, and the
  // inline script in `index.html` has already put its class on `<html>`.
  init: ($) => ({ route: $.props.route, theme: "system" }),
  update: {
    ChangedRoute: ($, { route }) => $.evolve({ route }),
    LoadedStoredTheme: ($, { theme }) =>
      $.evolve({ theme }).run(
        ApplyThemeColor.make({ theme }).pipe(Command.asNoop),
      ),
    PickedAccountTheme: ($, { theme }) =>
      $.evolve({ theme }).run(
        StoreTheme.make({ theme }).pipe(Command.asNoop),
        ApplyThemeColor.make({ theme }).pipe(Command.asNoop),
      ),
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) =>
      AppMessage.ChangedRoute({ route }),
    ),
    // The stored theme on load, and again whenever another tab changes it.
    Subscription.make("stored-theme", null, () =>
      storedThemeChanges().pipe(
        Stream.map((theme) => AppMessage.LoadedStoredTheme({ theme })),
      ),
    ),
  ],
  head: ({ model }) => {
    const shared = [
      Head.titleTemplate((title) => `${title} · Effect Form`),
      HtmlHead.lang("en"),
      HtmlHead.htmlClass(themeClass(model.theme)),
      // Pages override it with a description of their own.
      HtmlHead.meta({
        name: "description",
        content: "A demo of a form with data fetching, built with Effect UI.",
      }),
    ];

    // Pages set their own title, which the template above wraps. The
    // not-found page is drawn by the root itself, so its title is written
    // out in full.
    if (Predicate.isTagged(model.route, "NotFound")) {
      return [
        Head.title("Page not found · Effect Form"),
        ...shared,
        HtmlHead.meta({
          name: "description",
          content: "This page does not exist.",
        }),
      ];
    }

    return shared;
  },
  view: (h, { route, theme }) =>
    h.div(
      h.a
        .attr("href", "#main")
        .class(
          "bg-background text-foreground focus-visible:outline-ring fixed top-0 left-1/2 z-50 -translate-x-1/2 -translate-y-full rounded-b-md px-4 py-2 text-sm font-medium focus-visible:translate-y-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid motion-safe:transition-transform",
        )
        .children("Skip to content"),
      h.header
        .class("border-border flex items-center justify-between border-b p-2")
        .children(
          h.nav.attr("aria-label", "Main").children(
            h.ul.class("flex flex-row space-x-2").children(
              h.li(
                h.a
                  .attrs({
                    href: AppRoute.Home.href(),
                    "aria-current": currentPage(route, "Home"),
                  })
                  .class(navLinkClass)
                  .children("Home"),
              ),
              h.li(
                h.a
                  .attrs({
                    href: AppRoute.About.href(),
                    "aria-current": currentPage(route, "About"),
                  })
                  .class(navLinkClass)
                  .children("About"),
              ),
            ),
          ),
          CommandCenter(h, {}),
          AccountMenu(h, {
            props: { theme },
            // Holds the avatar's place in the server render.
            fallback: () => Skeleton(h, { class: "size-7 rounded-full" }),
            onEmit: {
              PickedTheme: ({ theme }) =>
                AppMessage.PickedAccountTheme({ theme }),
            },
          }),
        ),
      h.main.attr("id", "main").children(
        // Keyed by path, so a new path mounts a fresh page while a search
        // change, such as the user filter, updates the page in place.
        AppRoute.match(route, {
          Home: (route) =>
            HomePage(h, { key: AppRoute.printPath(route), props: { route } }),
          About: (route) => AboutPage(h, { key: AppRoute.printPath(route) }),
          NotFound: () =>
            h.div
              .class("p-3")
              .children(
                h.h1
                  .class("text-2xl leading-loose font-semibold text-balance")
                  .children("Page not found"),
                h.a
                  .attr("href", AppRoute.Home.href())
                  .class("text-sm underline underline-offset-2")
                  .children("Back to the users"),
              ),
        }),
      ),
      CookieBanner(h, {}),
    ),
});

// Analytics holds the PostHog client, so the root owns its lifetime and the
// components below share that one instance.
export const App = AppNoDeps.pipe(Component.provide(Analytics.layer));
