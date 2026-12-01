import { AnthropicClient, AnthropicLanguageModel } from "@effect/ai-anthropic";
import { Layer } from "effect";
import { FetchHttpClient } from "effect/http";

const AnthropicClientLive = AnthropicClient.layer({
  apiUrl: "/anthropic",
}).pipe(Layer.provide(FetchHttpClient.layer));

export const LanguageModelLive = AnthropicLanguageModel.layer({
  model: "claude-haiku-4-5",
}).pipe(Layer.provide(AnthropicClientLive));
