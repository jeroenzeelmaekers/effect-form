import { Command, Component, Router, UiSchema } from "@effect/ui";
import { Dialog } from "@effect/ui-kit";
import { Html, HtmlSubscription } from "@effect/ui/html";
import { cn } from "cn";
import { Effect, Layer, Option, Schema } from "effect";
import { LoaderCircle, Search, X } from "lucide";

import { CommandService } from "@/features/search/services/command-service";
import { AppRoute } from "@/routes";
import { overlayMotion } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { InputGroup, InputGroupAddon } from "@/shared/ui/input-group";
import { Kbd } from "@/shared/ui/kbd";

const AppNavigation = Router.navigable(AppRoute);

const busyText = (isPending: boolean) => {
  if (isPending) return "Processing your prompt…";

  return "";
};

const submittedPrompt = (isPending: boolean) => {
  if (isPending) return undefined;

  return CommandCenterMessage.SubmittedPrompt();
};

export const CommandCenterMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  UpdatedPrompt: { prompt: Schema.String },
  SubmittedPrompt: {},
  SucceededProcessPrompt: { filter: Schema.optional(Schema.String) },
  FailedProcessPrompt: {},
});

export class ProcessPrompt extends Command.Service<ProcessPrompt>()(
  "search/ProcessPrompt",
  {
    args: { prompt: Schema.String },
    success: CommandCenterMessage,
    mode: "switch",
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const commands = yield* CommandService;

      return ({ prompt }) =>
        commands.processPrompt(prompt).pipe(
          Effect.tapError((error) =>
            Effect.logWarning("Processing the prompt failed").pipe(
              Effect.annotateLogs({ error: error.message }),
            ),
          ),
          Effect.tapDefect((defect) =>
            Effect.logError("Processing the prompt crashed", defect),
          ),
          Effect.matchCause({
            onSuccess: (filter) =>
              CommandCenterMessage.SucceededProcessPrompt({
                filter: Option.getOrUndefined(filter),
              }),
            onFailure: () => CommandCenterMessage.FailedProcessPrompt(),
          }),
        );
    }),
  ).pipe(Layer.provide(CommandService.layer));
}

export const CommandCenterNoDeps = Html.component({
  name: "CommandCenter",
  model: Schema.Struct({
    open: Schema.Boolean,
    prompt: Schema.String,
    failed: Schema.Boolean,
  }),
  message: CommandCenterMessage,
  restore: false,
}).make({
  init: () => ({ open: false, prompt: "", failed: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    UpdatedPrompt: ($, { prompt }) => $.evolve({ prompt }),
    SubmittedPrompt: ($) => {
      if ($.model.prompt.trim() === "") return $.model;

      return $.evolve({ failed: false }).run(
        ProcessPrompt.make({ prompt: $.model.prompt }),
      );
    },
    SucceededProcessPrompt: ($, { filter }) => {
      const closed = $.evolve({ open: false, prompt: "" });

      if (filter === undefined) return closed;

      return closed.run(
        AppNavigation.Home.push({
          search: { filter: filter || undefined },
        }).pipe(Command.asNoop),
      );
    },
    FailedProcessPrompt: ($) => $.evolve({ failed: true }),
  },
  subscriptions: () => [
    HtmlSubscription.onDocument(
      "keydown",
      ({ ctrl, key, meta }) => {
        if ((ctrl || meta) && key.toLowerCase() === "k") {
          return CommandCenterMessage.RequestedOpen();
        }

        return undefined;
      },
      { preventDefault: true },
    ),
  ],
  view: (h, model) => {
    const isPending = h.isRunning(ProcessPrompt);

    return Dialog(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => CommandCenterMessage.RequestedOpen(),
        RequestedClose: () => CommandCenterMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.div.class("flex max-w-md flex-1 flex-col gap-4").children(
          dialog
            .trigger(
              Button(h, {
                class:
                  "bg-muted/40 hover:bg-muted/60 border-input hover:border-input/80 text-muted-foreground hover:text-foreground h-8.5 w-full min-w-0 justify-between rounded-md border px-2 py-0.5 text-sm font-normal shadow-none transition-colors md:text-xs/relaxed",
              }),
            )
            .children(
              "Ready at your next command...",
              h.div
                .class("space-x-1.5")
                .children(Kbd(h).children("⌘"), Kbd(h).children("K")),
            ),
          dialog.portal(h.div)?.children(
            dialog.backdrop(
              h.div.class(
                cn(
                  overlayMotion,
                  "fixed inset-0 bg-black/80 supports-backdrop-filter:backdrop-blur-xs",
                ),
              ),
            ),
            dialog
              .popup(
                h.div
                  .attr("data-slot", "dialog-content")
                  .class(
                    cn(
                      overlayMotion,
                      "bg-popover text-popover-foreground ring-foreground/10 fixed inset-x-0 top-1/3 mx-auto grid h-fit w-full max-w-[calc(100%-2rem)] gap-4 overflow-hidden rounded-xl p-0 text-xs/relaxed ring-1 outline-none data-ending-style:scale-95 data-starting-style:scale-95 sm:max-w-sm",
                    ),
                  ),
              )
              .children(
                h.div
                  .class("sr-only")
                  .children(
                    dialog.title(h.h1).children("Command Palette"),
                    dialog
                      .description(h.p)
                      .children("Search for a command to run..."),
                  ),
                h.div
                  .class(
                    "bg-popover text-popover-foreground flex size-full flex-col overflow-hidden rounded-xl p-1",
                  )
                  .children(
                    h.div.class("flex items-center gap-1 p-1 pb-0").children(
                      h.form
                        .attr("novalidate", "")
                        .class("relative min-w-0 flex-1")
                        .on("submit", () => submittedPrompt(isPending))
                        .children(
                          InputGroup(h, {
                            class: "bg-muted/40 h-8!",
                          }).children(
                            h.input
                              .attrs({
                                type: "text",
                                "aria-label": "Command prompt",
                                enterkeyhint: "send",
                                placeholder:
                                  "Type a prompt, e.g. show users with email @acme.com…",
                              })
                              .class(
                                "w-full text-xs/relaxed outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
                              )
                              .value(model.prompt)
                              .on("input", ({ value }) =>
                                CommandCenterMessage.UpdatedPrompt({
                                  prompt: value,
                                }),
                              ),
                            InputGroupAddon(h).children(
                              Icon(h, Search, {
                                class: "size-3.5 shrink-0 opacity-50",
                              }),
                            ),
                          ),
                          isPending &&
                            Icon(h, LoaderCircle, {
                              class:
                                "text-muted-foreground absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin motion-reduce:animate-[spin_3s_linear_infinite]",
                            }),
                        ),
                      dialog
                        .close(Button(h, { variant: "ghost", size: "icon-sm" }))
                        .attr("aria-label", "Close command palette")
                        .children(Icon(h, X)),
                    ),
                    h.p
                      .attr("role", "status")
                      .class("sr-only")
                      .children(busyText(isPending)),
                    model.failed &&
                      h.p
                        .attr("role", "alert")
                        .class("text-destructive px-4 py-3 text-sm")
                        .children("Something went wrong. Please try again."),
                    !model.failed &&
                      h.div
                        .class("py-6 text-center text-xs/relaxed")
                        .children("No results found."),
                  ),
              ),
          ),
        ),
    });
  },
});

export const CommandCenter = CommandCenterNoDeps.pipe(
  Component.provide(ProcessPrompt.layer),
);
