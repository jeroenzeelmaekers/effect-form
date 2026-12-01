import {
  Command,
  Component,
  Subscription,
  UiSchema,
  Validation,
} from "@effect/ui";
import { Select } from "@effect/ui-kit";
import { Html, HtmlCommand } from "@effect/ui/html";
import { cn } from "cn";
import { Effect, Layer, Option, Predicate, Schema, Stream } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Check, ChevronDown } from "lucide";

import { languages, languageValues } from "@/domains/language/model";
import { ListUsers, UsersTag } from "@/domains/user/list-users";
import { type User, UserForm, UserId } from "@/domains/user/model";
import { UserService } from "@/domains/user/service";
import { popupSideOffset, trueAttribute } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  fieldLabelClass,
  FieldRequiredMark,
} from "@/shared/ui/field";
import { Icon } from "@/shared/ui/icon";
import { Input } from "@/shared/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/shared/ui/input-group";
import {
  popoverResetClass,
  selectItemClass,
  selectItemIndicatorClass,
  selectPopupClass,
  selectTriggerClass,
  selectValueClass,
} from "@/shared/ui/select";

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

type FormState = typeof UserFormValidation.State.Type;

type FieldName = keyof FormState["values"];

const fieldOrder: ReadonlyArray<FieldName> = [
  "name",
  "username",
  "email",
  "language",
];

const fieldIds: Record<FieldName, string> = {
  name: "name",
  username: "username",
  email: "email",
  language: "effect-form-select-language",
};

const errorId = (name: FieldName) => `${fieldIds[name]}-error`;

const emailHintId = "email-hint";

const fieldRefs = {
  name: Html.ref("CreateUserForm.name", "input"),
  username: Html.ref("CreateUserForm.username", "input"),
  email: Html.ref("CreateUserForm.email", "input"),
  language: Html.ref("CreateUserForm.language", "button"),
};

const TextFieldName = Schema.Literals(["name", "username", "email"]);

const STATUS_RESET_DELAY = "3 seconds";

const SubmitStatus = Schema.Literals(["idle", "pending", "success", "error"]);

type SubmitStatus = typeof SubmitStatus.Type;

export const UserFormMessage = UiSchema.TaggedEnum({
  UpdatedField: { name: TextFieldName, value: Schema.String },
  BlurredField: { name: TextFieldName },
  RequestedOpenLanguage: {},
  RequestedCloseLanguage: {},
  PickedLanguage: { language: Schema.String },
  SubmittedForm: {},
  SucceededCreateUser: {},
  FailedCreateUser: {},
  CompletedWaitBeforeIdle: {},
});

const createTempUser = (formValues: UserForm): User => ({
  // oxlint-disable-next-line effecttsgo/global-date
  id: Schema.decodeSync(UserId)(-Date.now()),
  name: formValues.name,
  username: formValues.username,
  email: formValues.email,
  language: formValues.language,
});

export class CreateUser extends Command.Service<CreateUser>()(
  "users/CreateUser",
  {
    args: UserForm.fields,
    success: UserFormMessage,
    optimistic: (formValues) => [
      ListUsers.patch({}, (users) => [...users, createTempUser(formValues)]),
    ],
    invalidates: () => [UsersTag],
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const users = yield* UserService;

      return (formValues) =>
        users.createUser(formValues).pipe(
          Effect.tapError((error) =>
            Effect.logWarning("Creating the user failed").pipe(
              Effect.annotateLogs({
                error: error._tag,
                traceId: error.traceId ?? "unknown",
              }),
            ),
          ),
          Effect.match({
            onSuccess: () => UserFormMessage.SucceededCreateUser(),
            onFailure: () => UserFormMessage.FailedCreateUser(),
          }),
        );
    }),
  );
}

const isInvalid = Predicate.isTagged("Invalid");

const emptyForm = () =>
  UserFormValidation.init({ name: "", username: "", email: "", language: "" });

const isDirty = (form: FormState) =>
  Object.values(form.values).some((value) => value !== "");

const showsError = (form: FormState, name: FieldName) =>
  isInvalid(UserFormValidation.validate(form).fields[name]);

const untouch = (form: FormState, name: FieldName): FormState => ({
  ...form,
  touched: form.touched.filter((touched) => touched !== name),
});

const changeField = <K extends FieldName>(
  form: FormState,
  name: K,
  value: FormState["values"][K],
) => {
  const changed = UserFormValidation.change(form, name, value);

  if (showsError(form, name)) return changed;

  return untouch(changed, name);
};

const blurField = (form: FormState, name: FieldName) => {
  if (!form.edited.includes(name)) return form;

  return UserFormValidation.blur(form, name);
};

const touchAll = (form: FormState) =>
  fieldOrder.reduce(
    (state, name) => UserFormValidation.blur(state, name),
    form,
  );

const focusField = (name: FieldName) =>
  HtmlCommand.Focus.make({ ref: fieldRefs[name] }).pipe(Command.asNoop);

const statusMessages: Record<SubmitStatus, string> = {
  idle: "",
  pending: "",
  success: "User created successfully",
  error: "Failed to create user. Please try again.",
};

const statusClasses: Record<SubmitStatus, string> = {
  idle: "",
  pending: "",
  success: "text-green-600 dark:text-green-400",
  error: "text-destructive",
};

const describedBy = (ids: ReadonlyArray<string | false>) => {
  const present = ids.filter(Predicate.isString);

  if (present.length === 0) return undefined;

  return present.join(" ");
};

const warnBeforeUnload = Stream.callback<never>(() =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const listener = (event: BeforeUnloadEvent) => event.preventDefault();
      window.addEventListener("beforeunload", listener);

      return listener;
    }),
    (listener) =>
      Effect.sync(() => window.removeEventListener("beforeunload", listener)),
  ),
);

const UserFormDef = Html.component({
  name: "CreateUserForm",
  model: Schema.Struct({
    form: UserFormValidation.State,
    status: SubmitStatus,
    languageOpen: Schema.Boolean,
  }),
  message: UserFormMessage,
  queries: { users: { query: ListUsers, args: () => ({}) } },
  restore: (model) => ({
    ...model,
    status: "idle" as const,
    languageOpen: false,
  }),
});

const submittedForm = UserFormDef.update("SubmittedForm", ($) => {
  const form = touchAll($.model.form);
  const { fields, value } = UserFormValidation.validate(form);

  return Option.match(value, {
    onNone: () => {
      const firstInvalid = fieldOrder.find((name) => isInvalid(fields[name]));

      if (firstInvalid === undefined) return $.evolve({ form });

      return $.evolve({ form }).run(focusField(firstInvalid));
    },
    onSome: (values) =>
      $.evolve({ form: emptyForm(), status: "pending" }).run(
        CreateUser.make(values),
      ),
  });
});

const userFormView = UserFormDef.view((h, model) => {
  const { fields } = UserFormValidation.validate(model.form);
  const usersResult = h.queries.users;

  const isDisabled =
    AsyncResult.isFailure(usersResult) ||
    AsyncResult.isWaiting(usersResult) ||
    AsyncResult.isInitial(usersResult);

  const errorsOf = (field: Validation.Field<unknown>) => {
    if (isInvalid(field)) return field.errors;

    return undefined;
  };

  const describedByFor = (name: FieldName, hintId?: string) =>
    describedBy([hintId ?? false, isInvalid(fields[name]) && errorId(name)]);

  const textInput = <
    B extends ReturnType<typeof Input<typeof UserFormMessage.Type>>,
  >(
    builder: B,
    name: typeof TextFieldName.Type,
    attributes: Record<string, string>,
    hintId?: string,
  ) =>
    builder
      .ref(fieldRefs[name])
      .attrs({
        id: fieldIds[name],
        name,
        "data-testid": `user-form-${name}`,
        required: "",
        "aria-invalid": trueAttribute(isInvalid(fields[name])),
        "aria-describedby": describedByFor(name, hintId),
        ...attributes,
      })
      .value(fields[name].value)
      .on("input", ({ value }) => UserFormMessage.UpdatedField({ name, value }))
      .on("blur", UserFormMessage.BlurredField({ name }));

  const error = (name: FieldName) => {
    const errors = errorsOf(fields[name]);

    return (
      errors !== undefined &&
      FieldError(h, errors, { id: errorId(name) }).attr(
        "data-testid",
        `user-form-${name}-error`,
      )
    );
  };

  const label = (name: FieldName, text: string) =>
    FieldLabel(h)
      .attr("for", fieldIds[name])
      .children(text, FieldRequiredMark(h));

  const languageLabel = languages.find(
    (language) => language.value === fields.language.value,
  )?.label;

  return Card(h, { class: "h-fit w-full lg:max-w-sm lg:min-w-sm", size: "sm" })
    .attr("data-testid", "user-form")
    .children(
      h.form
        .attr("novalidate", "")
        .class("flex flex-col gap-5")
        .on("submit", UserFormMessage.SubmittedForm())
        .children(
          CardHeader(h).children(
            CardTitle(h).children("Create User"),
            CardDescription(h).children(
              "Add a new user with optimistic updates",
            ),
          ),
          h.fieldset
            .attr("data-testid", "user-form-fieldset")
            .disabled(isDisabled)
            .class("flex flex-col gap-5")
            .children(
              h.legend.class("sr-only").children("New user details"),
              CardContent(h, { class: "flex flex-col gap-4" }).children(
                h.p
                  .attr("data-testid", "user-form-required-note")
                  .class("text-muted-foreground text-xs")
                  .children(
                    h.span
                      .attr("aria-hidden", "true")
                      .children(FieldRequiredMark(h), " required"),
                    h.span
                      .class("sr-only")
                      .children("All fields are required."),
                  ),
                Field(h, { invalid: isInvalid(fields.name) }).children(
                  label("name", "Name "),
                  textInput(Input(h), "name", {
                    autocomplete: "name",
                    placeholder: "Jane Doe…",
                  }),
                  error("name"),
                ),
                Field(h, {
                  invalid: isInvalid(fields.username),
                }).children(
                  label("username", "Username "),
                  InputGroup(h).children(
                    textInput(InputGroupInput(h), "username", {
                      autocomplete: "off",
                      spellcheck: "false",
                      placeholder: "janedoe…",
                    }),
                    InputGroupAddon(h).children(
                      h.span.attr("aria-hidden", "true").children("@"),
                    ),
                  ),
                  error("username"),
                ),
                Field(h, { invalid: isInvalid(fields.email) }).children(
                  label("email", "Email "),
                  FieldDescription(h, { id: emailHintId }).children(
                    "We'll use this to send you notifications",
                  ),
                  InputGroup(h).children(
                    textInput(
                      InputGroupInput(h),
                      "email",
                      {
                        type: "email",
                        autocomplete: "email",
                        spellcheck: "false",
                        placeholder: "jane@example.com…",
                      },
                      emailHintId,
                    ),
                  ),
                  error("email"),
                ),
                Select(h, {
                  props: {
                    open: model.languageOpen,
                    items: languages,
                    value: fields.language.value || null,
                    name: "language",
                    id: fieldIds.language,
                    placeholder: "Select",
                    required: true,
                    sideOffset: popupSideOffset,
                  },
                  onEmit: {
                    RequestedOpen: () =>
                      UserFormMessage.RequestedOpenLanguage(),
                    RequestedClose: () =>
                      UserFormMessage.RequestedCloseLanguage(),
                    Picked: ({ value }) =>
                      UserFormMessage.PickedLanguage({
                        language: String(value ?? ""),
                      }),
                    Settled: () => undefined,
                  },
                  view: (select) =>
                    Field(h, {
                      orientation: "responsive",
                      invalid: isInvalid(fields.language),
                    }).children(
                      select
                        .label(
                          h.div
                            .attr("data-slot", "field-label")
                            .class(fieldLabelClass),
                        )
                        .children("Language ", FieldRequiredMark(h)),
                      select
                        .trigger(
                          h.button
                            .ref(fieldRefs.language)
                            .attrs({
                              "data-testid": "user-form-language",
                              "data-slot": "select-trigger",
                              "aria-invalid": trueAttribute(
                                isInvalid(fields.language),
                              ),
                              "aria-describedby": describedByFor("language"),
                            })
                            .class(selectTriggerClass, "w-full"),
                        )
                        .children(
                          select
                            .value(h.span.class(selectValueClass))
                            .children(languageLabel ?? "Select"),
                          select.icon(h.span).children(
                            Icon(h, ChevronDown, {
                              class: "text-muted-foreground size-3.5",
                            }),
                          ),
                        ),
                      select
                        .positioner(h.div.class(popoverResetClass))
                        .children(
                          select.popup(h.div.class(selectPopupClass)).children(
                            languages.map(({ label, value }) =>
                              select
                                .item({
                                  element: h.div.class(selectItemClass),
                                  value,
                                })
                                .children(
                                  select
                                    .itemText(
                                      h.div.class(
                                        "flex flex-1 shrink-0 gap-2 whitespace-nowrap",
                                      ),
                                    )
                                    .children(label),
                                  select
                                    .itemIndicator({
                                      element: h.span.class(
                                        selectItemIndicatorClass,
                                      ),
                                      value,
                                    })
                                    ?.children(Icon(h, Check)),
                                ),
                            ),
                          ),
                        ),
                      error("language"),
                    ),
                }),
              ),
              CardFooter(h, { class: "flex-col gap-2" }).children(
                h.p
                  .attrs({
                    role: "status",
                    "data-testid": "user-form-status",
                  })
                  .class(
                    cn("text-xs empty:hidden", statusClasses[model.status]),
                  )
                  .children(statusMessages[model.status]),
                Button(h, { class: "w-full" })
                  .attrs({ type: "submit", "data-testid": "user-form-submit" })
                  .children("Create User"),
              ),
            ),
        ),
    );
});

export const CreateUserFormNoDeps = UserFormDef.make({
  init: () => ({
    form: emptyForm(),
    status: "idle",
    languageOpen: false,
  }),
  update: {
    UpdatedField: ($, { name, value }) =>
      $.evolve({ form: (form) => changeField(form, name, value) }),
    BlurredField: ($, { name }) =>
      $.evolve({ form: (form) => blurField(form, name) }),
    RequestedOpenLanguage: ($) => $.evolve({ languageOpen: true }),
    RequestedCloseLanguage: ($) => $.evolve({ languageOpen: false }),
    PickedLanguage: ($, { language }) =>
      $.evolve({
        languageOpen: false,
        form: (form) =>
          UserFormValidation.blur(
            UserFormValidation.change(form, "language", language),
            "language",
          ),
      }),
    SubmittedForm: submittedForm,
    SucceededCreateUser: ($) => $.evolve({ status: "success" }),
    FailedCreateUser: ($) => $.evolve({ status: "error" }),
    CompletedWaitBeforeIdle: ($) => $.evolve({ status: "idle" }),
  },
  subscriptions: ({ model }) => [
    (model.status === "success" || model.status === "error") &&
      Subscription.make("status", model.status, () =>
        Stream.fromEffect(
          Effect.as(
            Effect.sleep(STATUS_RESET_DELAY),
            UserFormMessage.CompletedWaitBeforeIdle(),
          ),
        ),
      ),
    isDirty(model.form) &&
      Subscription.make("unsaved", null, () => warnBeforeUnload),
  ],
  view: userFormView,
});

export const CreateUserForm = CreateUserFormNoDeps.pipe(
  Component.provide([
    ListUsers.layerLive,
    CreateUser.layer.pipe(Layer.provide(UserService.layerLive), Layer.orDie),
  ]),
);
