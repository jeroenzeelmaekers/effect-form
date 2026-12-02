import { Schema } from "effect";
import { Feature } from "effect/ui";

export class UserCreation extends Feature.Service<UserCreation>()(
  "UserCreation",
  { props: Schema.Struct({}) },
) {}
