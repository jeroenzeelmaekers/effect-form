import { Validation } from "@effect/ui";
import { Predicate } from "effect";

import { languageValues } from "@/features/language/domain/language";
import { UserForm } from "@/features/user/domain/user";

const Rule = Validation.Rule;

export const UserFormValidation = Validation.make(
  {
    name: {
      required: "Name is required",
      rules: [
        Rule.fromSchema(UserForm.fields.name, "Name can max be 50 characters"),
      ],
    },
    username: {
      required: "Username is required",
      rules: [
        Rule.fromSchema(
          UserForm.fields.username,
          "Username can max be 50 characters",
        ),
      ],
    },
    email: {
      required: "Invalid email address",
      rules: [Rule.fromSchema(UserForm.fields.email, "Invalid email address")],
    },
    language: {
      required: "Select a language",
      rules: [Rule.oneOf(languageValues, "Select a language")],
    },
  },
  { mode: "onBlur" },
);

export type FormState = typeof UserFormValidation.State.Type;

export type FieldName = keyof FormState["values"];

export const fieldOrder: ReadonlyArray<FieldName> = [
  "name",
  "username",
  "email",
  "language",
];

export const isInvalid = Predicate.isTagged("Invalid");

export const emptyForm = () =>
  UserFormValidation.init({ name: "", username: "", email: "", language: "" });

export const isDirty = (form: FormState) =>
  Object.values(form.values).some((value) => value !== "");

const showsError = (form: FormState, name: FieldName) =>
  isInvalid(UserFormValidation.validate(form).fields[name]);

const untouch = (form: FormState, name: FieldName): FormState => ({
  ...form,
  touched: form.touched.filter((touched) => touched !== name),
});

export const changeField = <K extends FieldName>(
  form: FormState,
  name: K,
  value: FormState["values"][K],
) => {
  const changed = UserFormValidation.change(form, name, value);

  if (showsError(form, name)) return changed;

  return untouch(changed, name);
};

export const blurField = (form: FormState, name: FieldName) => {
  if (!form.edited.includes(name)) return form;

  return UserFormValidation.blur(form, name);
};

export const pickField = <K extends FieldName>(
  form: FormState,
  name: K,
  value: FormState["values"][K],
) =>
  UserFormValidation.blur(UserFormValidation.change(form, name, value), name);

export const touchAll = (form: FormState) =>
  fieldOrder.reduce(
    (state, name) => UserFormValidation.blur(state, name),
    form,
  );
