import { Router } from "@effect/ui";
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing";
import { Locator, Story } from "@effect/ui/testing";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  CommandCenterMessage,
  CommandCenterNoDeps,
  ProcessPrompt,
} from "./command-center";

/** An open palette with a prompt typed in. */
const prompted = Effect.map(Story.make(CommandCenterNoDeps, {}), (story) =>
  story
    .send(CommandCenterMessage.RequestedOpen())
    .send(
      CommandCenterMessage.UpdatedPrompt({ prompt: "show the acme users" }),
    ),
);

describe("CommandCenter", () => {
  it.effect("opens and closes on request", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CommandCenterNoDeps, {});

      assert.isFalse(s.model.open);

      s.send(CommandCenterMessage.RequestedOpen());
      assert.isTrue(s.model.open);

      s.send(CommandCenterMessage.RequestedClose());
      assert.isFalse(s.model.open);
    }),
  );

  it.effect("ignores a blank prompt", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CommandCenterNoDeps, {});

      s.send(CommandCenterMessage.UpdatedPrompt({ prompt: "   " }))
        .send(CommandCenterMessage.SubmittedPrompt())
        .expectNone();
    }),
  );

  it.effect("sends the prompt to the command service", () =>
    Effect.gen(function* () {
      const s = yield* prompted;

      s.send(CommandCenterMessage.SubmittedPrompt()).expectExact(
        ProcessPrompt.make({ prompt: "show the acme users" }),
      );

      s.resolve(ProcessPrompt, CommandCenterMessage.SucceededProcessPrompt({}));
    }),
  );

  it.effect("closes and shows the requested filter on the users page", () =>
    Effect.gen(function* () {
      const s = yield* prompted;

      s.send(CommandCenterMessage.SubmittedPrompt())
        .resolve(
          ProcessPrompt,
          CommandCenterMessage.SucceededProcessPrompt({
            filter: "email:*@acme.com",
          }),
        )
        .expectExact(Router.Push);

      assert.isFalse(s.model.open);
      assert.strictEqual(s.model.prompt, "");
      assert.include(
        JSON.stringify(s.pending[0]?.command.args),
        "email:*@acme.com",
      );

      s.resolve(Router.Push, "navigated");
    }),
  );

  it.effect("closes without navigating when no filter was requested", () =>
    Effect.gen(function* () {
      const s = yield* prompted;

      s.send(CommandCenterMessage.SubmittedPrompt())
        .resolve(ProcessPrompt, CommandCenterMessage.SucceededProcessPrompt({}))
        .expectNone();

      assert.isFalse(s.model.open);
    }),
  );

  it.effect("stays open and reports a failure, until the next attempt", () =>
    Effect.gen(function* () {
      const s = yield* prompted;

      s.send(CommandCenterMessage.SubmittedPrompt()).resolve(
        ProcessPrompt,
        CommandCenterMessage.FailedProcessPrompt(),
      );

      assert.isTrue(s.model.open);
      assert.isTrue(s.model.failed);

      s.send(CommandCenterMessage.SubmittedPrompt());
      assert.isFalse(s.model.failed);

      s.resolve(ProcessPrompt, CommandCenterMessage.SucceededProcessPrompt({}));
    }),
  );
});

describe("CommandCenter view", () => {
  const prompt = HtmlLocator.role("textbox", { name: "Command prompt" });

  const opened = Effect.map(HtmlScene.make(CommandCenterNoDeps, {}), (scene) =>
    scene.fireDocument("keydown", { key: "k", ctrl: true }),
  );

  it.effect(
    "titles the palette with a level-one heading and a close button",
    () =>
      Effect.gen(function* () {
        const s = yield* opened;

        s.expect(
          HtmlLocator.role("heading", { name: "Command Palette", level: 1 }),
        )
          .toExist()
          .expect(HtmlLocator.role("button", { name: "Close command palette" }))
          .toExist();
      }),
  );

  it.effect("submits the prompt from its form and announces the work", () =>
    Effect.gen(function* () {
      const s = yield* opened;

      s.type(prompt, "show the acme users")
        .submit(Locator.tag("form"))
        .expectExact(ProcessPrompt.make({ prompt: "show the acme users" }))
        .expect(HtmlLocator.role("status"))
        .toHaveText("Processing your prompt…")
        .resolve(
          ProcessPrompt,
          CommandCenterMessage.SucceededProcessPrompt({}),
        );
    }),
  );
});
