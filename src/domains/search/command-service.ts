import { Context, Effect, Layer, Option, Ref, Schema } from "effect";
import { type AiError, LanguageModel, Tool, Toolkit } from "effect/ai";

class RequestedFilter extends Context.Service<
  RequestedFilter,
  Ref.Ref<Option.Option<string>>
>()("effect-form/domains/search/RequestedFilter") {
  static readonly layer = Layer.effect(this, Ref.make(Option.none<string>()));
}

const ShowUsersTool = Tool.make("show_users", {
  description:
    "Navigate to the users list page and optionally filter the results. " +
    "Use field:value syntax to filter. Supported fields: name, username, email. " +
    "Combine with AND / OR and group with parentheses.",
  parameters: Schema.Struct({
    filterQuery: Schema.String.annotate({
      description:
        'Filter query string, e.g. "email:john@acme.com" or "name:alice AND email:*@acme.com". ' +
        "Leave empty to just navigate to the users page without filtering.",
    }),
  }),
  success: Schema.Void,
  failure: Schema.Never,
});

const CommandToolkit = Toolkit.make(ShowUsersTool);

const CommandToolkitLayer = CommandToolkit.toLayer(
  Effect.gen(function* () {
    const requested = yield* RequestedFilter;

    return CommandToolkit.of({
      show_users: Effect.fn("CommandToolkit.show_users")(function* (params: {
        readonly filterQuery: string;
      }) {
        yield* Ref.set(requested, Option.some(params.filterQuery));
      }),
    });
  }),
);

const SYSTEM_PROMPT = `You are a navigation assistant for a user management application.

When the user asks to find, show, filter, or search for users, call the show_users tool with the appropriate filterQuery.

Filter query syntax:
- Field filters: name:<value>, username:<value>, email:<value>
- Boolean operators: AND, OR (uppercase)
- Grouping: use parentheses, e.g. (name:alice OR name:bob)
- Wildcard: use * for partial matches, e.g. email:*@acme.com
- Free text (no field prefix) matches across all fields

If the user asks for something unrelated to users or navigation, still call show_users with no filterQuery to navigate to the users page.

Always call the show_users tool — do not respond with plain text.`;

interface CommandServiceInterface {
  readonly processPrompt: (
    prompt: string,
  ) => Effect.Effect<Option.Option<string>, AiError.AiError>;
}

export class CommandService extends Context.Service<
  CommandService,
  CommandServiceInterface
>()("effect-form/domains/search/CommandService") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const toolkit = yield* CommandToolkit;
      const requested = yield* RequestedFilter;

      const keepToolAnswer = Effect.fn("CommandService.keepToolAnswer")(
        function* (error: AiError.AiError) {
          const filter = yield* Ref.get(requested);

          if (Option.isNone(filter)) return yield* error;

          yield* Effect.logWarning(
            "Ignored a failure after the tool call",
          ).pipe(Effect.annotateLogs({ error: error.message }));
        },
      );

      const processPrompt = Effect.fn("CommandService.processPrompt")(
        function* (prompt: string) {
          const { LanguageModelLive } = yield* Effect.promise(
            () => import("@/domains/ai/language-model"),
          );

          yield* Ref.set(requested, Option.none());

          yield* LanguageModel.generateText({
            prompt: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: prompt },
            ],
            toolkit,
          }).pipe(
            Effect.asVoid,
            Effect.provide(LanguageModelLive),
            Effect.catchTag("AiError", (error) => keepToolAnswer(error)),
          );

          return yield* Ref.get(requested);
        },
      );

      return CommandService.of({ processPrompt });
    }),
  ).pipe(
    Layer.provide(CommandToolkitLayer),
    Layer.provide(RequestedFilter.layer),
  );
}
