import { Context, Effect, Layer, Option, Ref, Schema } from "effect";
import { LanguageModel, Tool, Toolkit } from "effect/ai";

/**
 * The filter query the model asked for through `show_users` during the
 * prompt being processed, or `None` when it has not called the tool.
 *
 * The tool handler only records the request here. `processPrompt` returns it,
 * and the command center navigates, so the URL stays the only owner of the
 * active filter.
 */
class RequestedFilter extends Context.Service<
  RequestedFilter,
  Ref.Ref<Option.Option<string>>
>()("effect-form/domains/search/RequestedFilter") {
  static readonly layer = Layer.effect(this, Ref.make(Option.none<string>()));
}

/**
 * Tool that Claude can call to navigate to the users list and apply a filter.
 *
 * Parameters:
 * - `filterQuery` — optional filter query string using the app's filter syntax:
 *     `field:value`, `AND` / `OR` boolean operators, and grouping with parens.
 *     Supported fields: `name`, `username`, `email`.
 *     Examples:
 *       `email:john@acme.com`
 *       `name:alice AND email:*@acme.com`
 *       `(name:alice OR name:bob)`
 */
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
  /**
   * Sends the prompt to the model and resolves with the filter query it
   * asked to show, or `None` when it did not call `show_users`.
   */
  readonly processPrompt: (
    prompt: string,
  ) => Effect.Effect<Option.Option<string>>;
}

/**
 * Service that turns a natural-language prompt from the command center into
 * a user filter query, by letting the model call the `show_users` tool.
 *
 * The service performs no navigation: the caller applies the returned filter
 * by navigating to the users page with it in the URL.
 */
export class CommandService extends Context.Service<
  CommandService,
  CommandServiceInterface
>()("effect-form/domains/search/CommandService") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const toolkit = yield* CommandToolkit;
      const requested = yield* RequestedFilter;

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
            // The tool handler runs before generateText resolves. If the
            // library fails to decode the response metadata (a known
            // @effect/ai-anthropic bug with the `caller.toolId` field), the
            // requested filter was already recorded — log and ignore.
            Effect.catchTag("AiError", (e) =>
              Effect.logWarning(
                `AiError suppressed (known @effect/ai-anthropic caller.toolId bug): ${e.message}`,
              ),
            ),
            Effect.provide(LanguageModelLive),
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
