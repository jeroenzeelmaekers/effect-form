import { Schema } from "effect";

const Post = Schema.Struct({
  id: Schema.Finite,
  title: Schema.String,
  body: Schema.String,
  userId: Schema.Finite,
});

export interface Post extends Schema.Schema.Type<typeof Post> {}

export { Post };
