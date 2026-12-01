import { Query } from "@effect/ui";
import { Schema } from "effect";

import { languageValues } from "@/features/language/domain/language";

export const UserId = Schema.Finite.pipe(Schema.brand("UserId"));

export type UserId = typeof UserId.Type;

const MAX_NAME_LENGTH = 50;

const Name = Schema.String.check(
  Schema.isMinLength(1, { message: "Name is required" }),
  Schema.isMaxLength(MAX_NAME_LENGTH, {
    message: `Name can max be ${MAX_NAME_LENGTH} characters`,
  }),
);

const Username = Schema.String.check(
  Schema.isMinLength(1, { message: "Username is required" }),
  Schema.isMaxLength(MAX_NAME_LENGTH, {
    message: `Username can max be ${MAX_NAME_LENGTH} characters`,
  }),
);
/* oxlint-disable */
const Email = Schema.String.check(
  Schema.isPattern(
    /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/,
    {
      message: "Invalid email address",
    },
  ),
);

const Language = Schema.String.check(
  Schema.makeFilter<string>((value) => {
    if (languageValues.includes(value)) return undefined;

    return "Select a language";
  }),
);

const User = Schema.Struct({
  id: UserId,
  name: Name,
  username: Username,
  email: Email,
  language: Schema.optionalKey(Language),
});

export interface User extends Schema.Schema.Type<typeof User> {}

const UserForm = Schema.Struct({
  name: Name,
  username: Username,
  email: Email,
  language: Language,
});

export interface UserForm extends Schema.Schema.Type<typeof UserForm> {}

export { User, UserForm };

export const UsersTag = Query.Tag("users");
