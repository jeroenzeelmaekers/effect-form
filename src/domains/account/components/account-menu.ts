import { Command, Component, UiSchema } from "@effect/ui";
import { Avatar, Menu } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Effect, Layer, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Bug, Check, ChevronRight, Moon, Sun } from "lucide";

import { GetDebugSettings } from "@/domains/debug/get-debug-settings";
import { DebugService } from "@/domains/debug/service";
import { buttonClass } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import {
  menuCheckableItemClass,
  menuIndicatorClass,
  menuItemClass,
  menuLabelClass,
  menuPopupClass,
  menuPositionerClass,
  menuSeparatorClass,
  menuSubTriggerClass,
} from "@/shared/components/ui/menu";
import { cn } from "@/shared/lib/utils";
import { Theme } from "@/shared/theme/theme";

const DebugFlag = Schema.Literals(["simulation", "otel", "flags"]);

export const AccountMenuMessage = UiSchema.TaggedEnum({
  RequestedOpenMenu: {},
  RequestedCloseMenu: {},
  RequestedOpenTheme: {},
  RequestedCloseTheme: {},
  RequestedOpenDebug: {},
  RequestedCloseDebug: {},
  PickedTheme: { theme: Theme },
  ToggledDebugFlag: { flag: DebugFlag, enabled: Schema.Boolean },
});

export const AccountMenuEvents = UiSchema.TaggedEnum({
  /** Asks for the app's theme to become `theme`. */
  PickedTheme: { theme: Theme },
});

/**
 * Persists a debug flag and reloads the page, so the service Layers are
 * rebuilt with it.
 */
export class SetDebugFlag extends Command.Service<SetDebugFlag>()(
  "debug/SetDebugFlag",
  { args: { flag: DebugFlag, enabled: Schema.Boolean } },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const debug = yield* DebugService;

      const setters = {
        simulation: debug.setSimulationEnabled,
        otel: debug.setOtelEnabled,
        flags: debug.setFlagsForced,
      };

      return ({ enabled, flag }) => setters[flag](enabled);
    }),
  ).pipe(Layer.provide(DebugService.layer));
}

const themes = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const satisfies ReadonlyArray<{ value: Theme; label: string }>;

const isTheme = Schema.is(Theme);

const isDebugFlag = Schema.is(DebugFlag);

/** A pick in the theme submenu, ignored when it is not a theme. */
const pickedTheme = (value: string) => {
  if (!isTheme(value)) return undefined;

  return AccountMenuMessage.PickedTheme({ theme: value });
};

/**
 * The debug toggles that only make sense in development: forcing feature
 * flags on is ignored by a production build.
 */
const devDebugItems = (flagsForced: boolean, loaded: boolean) => {
  if (!import.meta.env.DEV) return [];

  return [
    {
      value: "flags",
      label: "Force Feature Flags",
      checked: flagsForced,
      disabled: !loaded,
    },
  ];
};

/** A toggle in the debug submenu, ignored when it is not a debug flag. */
const toggledDebugFlag = (value: string, checked: boolean | undefined) => {
  if (!isDebugFlag(value)) return undefined;

  return AccountMenuMessage.ToggledDebugFlag({
    flag: value,
    enabled: checked === true,
  });
};

// The kit asks for every event to be mapped; these report state the menu
// doesn't need to store.
const ignored = {
  Highlighted: () => undefined,
  RequestedQuery: () => undefined,
  Settled: () => undefined,
};

/**
 * Avatar dropdown menu for account-level actions.
 *
 * Contains two sub-menus:
 * - **Theme** — radio items to switch between `light`, `dark`, and `system`.
 *   The theme is the app's, so the menu shows the `theme` prop and asks for a
 *   change with `PickedTheme`.
 * - **Debug** — checkboxes to toggle simulation mode, OpenTelemetry tracing
 *   and, in development, forced feature flags. All are disabled until the
 *   debug settings have loaded.
 *
 * Also exposes a (currently no-op) "Log out" destructive menu item.
 */
export const AccountMenuNoDeps = Html.component({
  name: "AccountMenu",
  props: Schema.Struct({ theme: Theme }),
  model: Schema.Struct({
    open: Schema.Boolean,
    themeOpen: Schema.Boolean,
    debugOpen: Schema.Boolean,
  }),
  message: AccountMenuMessage,
  events: AccountMenuEvents,
  queries: { debug: { query: GetDebugSettings, args: () => ({}) } },
  restore: false,
}).make({
  init: () => ({ open: false, themeOpen: false, debugOpen: false }),
  update: {
    RequestedOpenMenu: ($) => $.evolve({ open: true }),
    RequestedCloseMenu: ($) =>
      $.evolve({ open: false, themeOpen: false, debugOpen: false }),
    RequestedOpenTheme: ($) => $.evolve({ themeOpen: true, debugOpen: false }),
    RequestedCloseTheme: ($) => $.evolve({ themeOpen: false }),
    RequestedOpenDebug: ($) => $.evolve({ debugOpen: true, themeOpen: false }),
    RequestedCloseDebug: ($) => $.evolve({ debugOpen: false }),
    PickedTheme: ($, { theme }) =>
      $.set($.model).emit(AccountMenuEvents.PickedTheme({ theme })),
    ToggledDebugFlag: ($, { enabled, flag }) =>
      $.set($.model).run(SetDebugFlag.make({ flag, enabled })),
  },
  view: (h, model) => {
    const debug = h.queries.debug;
    const isDebugLoaded = AsyncResult.isSuccess(debug);
    const simulationEnabled = isDebugLoaded && debug.value.simulationEnabled;
    const otelEnabled = isDebugLoaded && debug.value.otelEnabled;
    const flagsForced = isDebugLoaded && debug.value.flagsForced;

    const debugItems = [
      {
        value: "simulation",
        label: "Simulation Mode",
        checked: simulationEnabled,
        disabled: !isDebugLoaded,
      },
      {
        value: "otel",
        label: "OpenTelemetry",
        checked: otelEnabled,
        disabled: !isDebugLoaded,
      },
      ...devDebugItems(flagsForced, isDebugLoaded),
    ];

    return Menu(h, {
      props: {
        open: model.open,
        items: [
          { value: "theme", label: "Theme" },
          { value: "debug", label: "Debug" },
          { value: "logout", label: "Log out" },
        ],
        side: "bottom",
        align: "end",
        sideOffset: 4,
      },
      onEmit: {
        ...ignored,
        RequestedOpen: () => AccountMenuMessage.RequestedOpenMenu(),
        RequestedClose: () => AccountMenuMessage.RequestedCloseMenu(),
        Picked: () => undefined,
      },
      view: (accountMenu) =>
        h.div(
          accountMenu
            .trigger({
              element: h.button.attr("aria-label", "Open account menu").class(
                buttonClass({
                  variant: "ghost",
                  size: "icon",
                  class: "rounded-full",
                }),
              ),
            })
            .children(
              Avatar(h, {
                props: {
                  src: "https://avatars.githubusercontent.com/u/46943193?v=4",
                },
                view: (avatar) =>
                  avatar
                    .root(
                      h.span
                        .attrs({ "data-slot": "avatar", "data-size": "sm" })
                        .class(
                          "after:border-border relative flex size-6 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:mix-blend-darken dark:after:mix-blend-lighten",
                        ),
                    )
                    .children(
                      avatar.image(
                        h.img
                          .attr("alt", "")
                          .class(
                            "aspect-square size-full rounded-full object-cover",
                          ),
                      ),
                      avatar
                        .fallback(
                          h.span
                            .attr("aria-hidden", "true")
                            .class(
                              "bg-muted text-muted-foreground flex size-full items-center justify-center rounded-full text-xs",
                            ),
                        )
                        ?.children("JZ"),
                    ),
              }),
            ),
          accountMenu.positioner(h.div.class(menuPositionerClass)).children(
            accountMenu.popup(h.div.class(cn(menuPopupClass, "w-48"))).children(
              Menu(h, {
                key: "theme",
                props: {
                  open: model.themeOpen,
                  items: themes.map((theme) => ({
                    ...theme,
                    checked: theme.value === h.props.theme,
                  })),
                  parentItem: "theme",
                  side: "left",
                  align: "start",
                  alignOffset: -3,
                },
                onEmit: {
                  ...ignored,
                  RequestedOpen: () => AccountMenuMessage.RequestedOpenTheme(),
                  RequestedClose: () =>
                    AccountMenuMessage.RequestedCloseTheme(),
                  Picked: ({ value }) => pickedTheme(value),
                },
                view: (themeMenu) =>
                  h.div(
                    accountMenu
                      .item({
                        element: themeMenu.submenuTrigger(
                          h.div.class(menuSubTriggerClass),
                        ),
                        value: "theme",
                      })
                      .children(
                        Icon(h, Sun, { class: "scale-100 dark:scale-0" }),
                        Icon(h, Moon, {
                          class: "absolute scale-0 dark:scale-100",
                        }),
                        "Theme",
                        Icon(h, ChevronRight, { class: "ml-auto" }),
                      ),
                    themeMenu
                      .positioner(h.div.class(menuPositionerClass))
                      .children(
                        themeMenu
                          .popup(h.div.class(cn(menuPopupClass, "w-auto")))
                          .children(
                            themeMenu
                              .radioGroup(h.div.attr("aria-label", "Theme"))
                              .children(
                                themes.map(({ label, value }) =>
                                  themeMenu
                                    .radioItem({
                                      element: h.div.class(
                                        menuCheckableItemClass,
                                      ),
                                      value,
                                    })
                                    .children(
                                      h.span.class(menuIndicatorClass).children(
                                        themeMenu
                                          .radioItemIndicator({
                                            element: h.span,
                                            value,
                                          })
                                          ?.children(Icon(h, Check)),
                                      ),
                                      label,
                                    ),
                                ),
                              ),
                          ),
                      ),
                  ),
              }),
              Menu(h, {
                key: "debug",
                props: {
                  open: model.debugOpen,
                  items: debugItems,
                  parentItem: "debug",
                  side: "left",
                  align: "start",
                  alignOffset: -3,
                },
                onEmit: {
                  ...ignored,
                  RequestedOpen: () => AccountMenuMessage.RequestedOpenDebug(),
                  RequestedClose: () =>
                    AccountMenuMessage.RequestedCloseDebug(),
                  Picked: ({ checked, value }) =>
                    toggledDebugFlag(value, checked),
                },
                view: (debugMenu) =>
                  h.div(
                    accountMenu
                      .item({
                        element: debugMenu.submenuTrigger(
                          h.div.class(menuSubTriggerClass),
                        ),
                        value: "debug",
                      })
                      .children(
                        Icon(h, Bug),
                        "Debug",
                        Icon(h, ChevronRight, { class: "ml-auto" }),
                      ),
                    debugMenu
                      .positioner(h.div.class(menuPositionerClass))
                      .children(
                        debugMenu
                          .popup(h.div.class(cn(menuPopupClass, "w-auto")))
                          .children(
                            debugMenu
                              .group({ element: h.div, group: "settings" })
                              .children(
                                debugMenu
                                  .groupLabel({
                                    element: h.div.class(menuLabelClass),
                                    group: "settings",
                                  })
                                  .children("Debug Settings"),
                                debugItems.map(({ label, value }) =>
                                  debugMenu
                                    .checkboxItem({
                                      element: h.div.class(
                                        menuCheckableItemClass,
                                      ),
                                      value,
                                    })
                                    .children(
                                      h.span.class(menuIndicatorClass).children(
                                        debugMenu
                                          .checkboxItemIndicator({
                                            element: h.span,
                                            value,
                                          })
                                          ?.children(Icon(h, Check)),
                                      ),
                                      label,
                                    ),
                                ),
                              ),
                          ),
                      ),
                  ),
              }),
              accountMenu.separator(h.div.class(menuSeparatorClass)),
              accountMenu
                .item({
                  element: h.div
                    .attr("data-variant", "destructive")
                    .class(menuItemClass),
                  value: "logout",
                })
                .children("Log out"),
            ),
          ),
        ),
    });
  },
});

// The debug settings live in the browser's `localStorage`, so these Layers
// stay off the server: it renders the caller's fallback and the browser
// builds the menu after hydration.
export const AccountMenu = Component.provide(
  AccountMenuNoDeps,
  Layer.mergeAll(GetDebugSettings.layer, SetDebugFlag.layer),
  { server: false },
);
