import { Feature } from "@effect/ui";
import { Schema } from "effect";

export class UserCreation extends Feature.Service<UserCreation>()(
  "UserCreation",
  { props: Schema.Struct({}) },
) {}
