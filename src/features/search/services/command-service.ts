import { Array, Context, Effect, Layer, Option, Schema } from "effect";
import { type AiError, LanguageModel, Tool, Toolkit } from "effect/ai";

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

const decodeShowUsers = Schema.decodeUnknownOption(
  ShowUsersTool.parametersSchema,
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

const loadLanguageModel = Effect.promise(
  () => import("@/infrastructure/language-model"),
).pipe(Effect.map(({ LanguageModelLive }) => LanguageModelLive));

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
      const scope = yield* Effect.scope;

      const languageModel = yield* Effect.cached(
        Effect.flatMap(loadLanguageModel, (layer) =>
          Layer.buildWithScope(layer, scope).pipe(
            Effect.map(Context.get(LanguageModel.LanguageModel)),
          ),
        ),
      );

      const processPrompt = Effect.fn("CommandService.processPrompt")(
        function* (prompt: string) {
          const model = yield* languageModel;

          const response = yield* LanguageModel.generateText({
            prompt: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: prompt },
            ],
            toolkit: CommandToolkit,
            disableToolCallResolution: true,
          }).pipe(Effect.provideService(LanguageModel.LanguageModel, model));

          return Array.findFirst(response.toolCalls, (call) =>
            decodeShowUsers(call.params).pipe(
              Option.map(({ filterQuery }) => filterQuery),
            ),
          );
        },
      );

      return CommandService.of({ processPrompt });
    }),
  );
}
