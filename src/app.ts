import {
  Command,
  Component,
  Head,
  Router,
  Subscription,
  UiSchema,
} from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Effect, Predicate, Schema, Stream } from "effect";

import { AppShell } from "@/components/app-shell";
import { CookieBanner } from "@/features/analytics/components/cookie-banner";
import { Analytics } from "@/features/analytics/services/analytics";
import { CommandCenter } from "@/features/search/components/command-center";
import { Theme, themeClass, themeColor } from "@/features/theme/domain/theme";
import {
  storedThemeChanges,
  writeStoredTheme,
} from "@/features/theme/theme-storage";
import { AboutPage } from "@/pages/about/about-page";
import { HomePage } from "@/pages/home/home-page";
import { NotFoundPage } from "@/pages/not-found-page";
import { AppRoute } from "@/routes";
import { Skeleton } from "@/shared/ui/skeleton";

const AccountMenu = Component.lazy("AccountMenu", () =>
  import("@/features/account/components/account-menu").then(
    (module) => module.AccountMenu,
  ),
);

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  LoadedStoredTheme: { theme: Theme },
  PickedAccountTheme: { theme: Theme },
});

export const StoreTheme = Command.make(
  "theme/StoreTheme",
  { args: { theme: Theme } },
  ({ theme }) => Effect.sync(() => writeStoredTheme(theme)),
);

export const ApplyThemeColor = Command.make(
  "theme/ApplyThemeColor",
  { args: { theme: Theme } },
  ({ theme }) =>
    Effect.sync(() => {
      for (const meta of document.querySelectorAll<HTMLMetaElement>(
        'meta[name="theme-color"]',
      )) {
        meta.content = themeColor(theme, meta.media);
      }
    }),
);

const currentPage = (
  route: typeof AppRoute.Type,
  tag: (typeof AppRoute.Type)["_tag"],
) => {
  if (Predicate.isTagged(route, tag)) return "page" as const;

  return undefined;
};

const navLinkClass =
  "text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground transition-colors aria-[current=page]:font-bold";

const NavLink = <M>(
  h: Html.H<M>,
  route: typeof AppRoute.Type,
  options: {
    readonly tag: (typeof AppRoute.Type)["_tag"];
    readonly href: string;
    readonly label: string;
  },
) =>
  h.li(
    h.a
      .attrs({
        href: options.href,
        "aria-current": currentPage(route, options.tag),
      })
      .class(navLinkClass)
      .children(options.label),
  );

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
  head: ({ model }) => [
    Head.titleTemplate((title) => `${title} · Effect Form`),
    HtmlHead.lang("en"),
    HtmlHead.htmlClass(themeClass(model.theme)),
    HtmlHead.meta({
      name: "description",
      content: "A demo of a form with data fetching, built with Effect UI.",
    }),
  ],
  view: (h, { route, theme }) => {
    const nav = h.nav.attr("aria-label", "Main").children(
      h.ul.class("flex flex-row space-x-2").children(
        NavLink(h, route, {
          tag: "Home",
          href: AppRoute.Home.href(),
          label: "Home",
        }),
        NavLink(h, route, {
          tag: "About",
          href: AppRoute.About.href(),
          label: "About",
        }),
      ),
    );

    const actions = [
      CommandCenter(h, {}),
      AccountMenu(h, {
        props: { theme },
        fallback: () => Skeleton(h, { class: "size-7 rounded-full" }),
        onEmit: {
          PickedTheme: ({ theme }) => AppMessage.PickedAccountTheme({ theme }),
        },
      }),
    ];

    const main = AppRoute.match(route, {
      Home: (route) =>
        HomePage(h, { key: AppRoute.printPath(route), props: { route } }),
      About: (route) => AboutPage(h, { key: AppRoute.printPath(route) }),
      NotFound: () => NotFoundPage(h, {}),
    });

    const footer = CookieBanner(h, {});

    return AppShell(h, { slots: { nav, actions, main, footer } });
  },
});

export const App = AppNoDeps.pipe(Component.provide(Analytics.layer));
