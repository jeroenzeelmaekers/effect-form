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

const AccountMenu = Component.lazy("AccountMenu", () =>
  import("@/domains/account/components/account-menu").then(
    (module) => module.AccountMenu,
  ),
);

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  LoadedStoredTheme: { theme: Theme },
  PickedAccountTheme: { theme: Theme },
});

const currentPage = (
  route: typeof AppRoute.Type,
  tag: (typeof AppRoute.Type)["_tag"],
) => {
  if (Predicate.isTagged(route, tag)) return "page" as const;

  return undefined;
};

const navLinkClass =
  "text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground transition-colors aria-[current=page]:font-bold";

export const AppNoDeps = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({
    route: AppRoute,
    theme: Theme,
  }),
  message: AppMessage,
}).make({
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
      HtmlHead.meta({
        name: "description",
        content: "A demo of a form with data fetching, built with Effect UI.",
      }),
    ];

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
            fallback: () => Skeleton(h, { class: "size-7 rounded-full" }),
            onEmit: {
              PickedTheme: ({ theme }) =>
                AppMessage.PickedAccountTheme({ theme }),
            },
          }),
        ),
      h.main.attr("id", "main").children(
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

export const App = AppNoDeps.pipe(Component.provide(Analytics.layer));
