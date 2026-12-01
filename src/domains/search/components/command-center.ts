import { Command, Component, Router, UiSchema } from "@effect/ui";
import { Dialog } from "@effect/ui-kit";
import { Html, HtmlSubscription } from "@effect/ui/html";
import { Effect, Layer, Option, Schema } from "effect";
import { LoaderCircle, Search, X } from "lucide";

import { CommandService } from "@/domains/search/command-service";
import { AppRoute } from "@/routes";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import {
  InputGroup,
  InputGroupAddon,
} from "@/shared/components/ui/input-group";
import { Kbd } from "@/shared/components/ui/kbd";
import { cn, overlayMotion } from "@/shared/lib/utils";

const AppNavigation = Router.navigable(AppRoute);

/** What the status region says: read out while a prompt is processed. */
const busyText = (isPending: boolean) => {
  if (isPending) return "Processing your prompt…";

  return "";
};

/** Submitting again while a prompt is processed does nothing. */
const submittedPrompt = (isPending: boolean) => {
  if (isPending) return undefined;

  return CommandCenterMessage.SubmittedPrompt();
};

export const CommandCenterMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  UpdatedPrompt: { prompt: Schema.String },
  SubmittedPrompt: {},
  // `filter` is the user filter the model asked to show, absent when it
  // asked for nothing.
  SucceededProcessPrompt: { filter: Schema.optional(Schema.String) },
  FailedProcessPrompt: {},
});

/**
 * Sends a natural-language prompt to the AI `CommandService`.
 *
 * A newer prompt replaces one still in flight, so the answer always belongs
 * to what was last submitted.
 */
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

/**
 * The command palette: a prompt field in a dialog, opened from its button
 * or with Ctrl/Cmd+K.
 *
 * Submitting sends the prompt to the AI command service. When the model asks
 * to show users, the palette closes and navigates to the users page with the
 * filter in the URL.
 */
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
                      // A form, so Enter submits through the browser's
                      // implicit submission, which waits for an IME
                      // composition to end.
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
                    // Always in the document, so the change of its text
                    // is announced.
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
