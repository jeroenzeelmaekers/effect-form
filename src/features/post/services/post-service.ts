import { Context, Effect, Layer, Schema } from "effect";
import { HttpClientRequest } from "effect/http";

import { Post } from "@/features/post/domain/post";
import { type ApiError, ApiClient, RequestTimeout } from "@/shared/api/client";

interface PostServiceInterface {
  readonly getPosts: Effect.Effect<ReadonlyArray<Post>, ApiError>;
}

export class PostService extends Context.Service<
  PostService,
  PostServiceInterface
>()("effect-form/domains/post/PostService") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const client = yield* ApiClient;

      const getPosts = client
        .json(HttpClientRequest.get("/posts"), Schema.Array(Post), {
          timeout: RequestTimeout.read,
        })
        .pipe(Effect.withSpan("PostService.getPosts"));

      return PostService.of({ getPosts });
    }),
  );
}
