import {
  Command,
  Component,
  Subscription,
  UiSchema,
  Validation,
} from "@effect/ui";
import { Select } from "@effect/ui-kit";
import { Html, HtmlCommand } from "@effect/ui/html";
import { Effect, Layer, Option, Predicate, Schema, Stream } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Check, ChevronDown } from "lucide";

import { languages, languageValues } from "@/domains/language/model";
import { type User, UserForm, UserId } from "@/domains/user/model";
import { ListUsers, UsersTag } from "@/domains/user/queries/list-users";
import { UserService } from "@/domains/user/service";
import { ApiLive } from "@/shared/api/client";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  fieldLabelClass,
  FieldRequiredMark,
} from "@/shared/components/ui/field";
import { Icon } from "@/shared/components/ui/icon";
import { Input } from "@/shared/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/shared/components/ui/input-group";
import {
  popoverResetClass,
  selectItemClass,
  selectItemIndicatorClass,
  selectPopupClass,
  selectTriggerClass,
  selectValueClass,
} from "@/shared/components/ui/select";
import { cn, trueAttribute } from "@/shared/lib/utils";

const Rule = Validation.Rule;

/**
 * The form's rules. Each field reuses its `UserForm` Schema, so the rules
 * and the payload the API receives can't drift apart. A field shows its
 * result once it was edited and left, or once a submit was tried.
 */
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

/** The fields in the order they're drawn, for focusing the first invalid. */
const fieldOrder: ReadonlyArray<FieldName> = [
  "name",
  "username",
  "email",
  "language",
];

/** The `id` of each field's control. */
const fieldIds: Record<FieldName, string> = {
  name: "name",
  username: "username",
  email: "email",
  language: "effect-form-select-language",
};

const errorId = (name: FieldName) => `${fieldIds[name]}-error`;

const emailHintId = "email-hint";

/** The controls a failed submit can move focus to. */
const fieldRefs = {
  name: Html.ref("CreateUserForm.name", "input"),
  username: Html.ref("CreateUserForm.username", "input"),
  email: Html.ref("CreateUserForm.email", "input"),
  language: Html.ref("CreateUserForm.language", "button"),
};

const TextFieldName = Schema.Literals(["name", "username", "email"]);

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
  // A negative id marks the row as optimistic until the server answers.
  // oxlint-disable-next-line effecttsgo/global-date
  id: Schema.decodeSync(UserId)(-Date.now()),
  name: formValues.name,
  username: formValues.username,
  email: formValues.email,
  language: formValues.language,
});

/**
 * Creates a user through the API.
 *
 * While the request is in flight a temporary user is patched into the
 * {@link ListUsers} cache, so the list shows it at once. The patch is dropped
 * when the run ends, and the list refetches because the run invalidates
 * `UsersTag`.
 */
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
          Effect.match({
            onSuccess: () => UserFormMessage.SucceededCreateUser(),
            onFailure: () => UserFormMessage.FailedCreateUser(),
          }),
        );
    }),
  );
}

/** Whether a field is showing a validation error. */
const isInvalid = Predicate.isTagged("Invalid");

const emptyForm = () =>
  UserFormValidation.init({ name: "", username: "", email: "", language: "" });

const isDirty = (form: FormState) =>
  Object.values(form.values).some((value) => value !== "");

const showsError = (form: FormState, name: FieldName) =>
  isInvalid(UserFormValidation.validate(form).fields[name]);

/** Hides a field's result until it is left again. */
const untouch = (form: FormState, name: FieldName): FormState => ({
  ...form,
  touched: form.touched.filter((touched) => touched !== name),
});

/**
 * Records an edit. A field that shows an error re-validates as the user
 * types, so the error clears or changes at once. Any other field waits for
 * the next blur, so typing never raises a new error mid-word.
 */
const changeField = <K extends FieldName>(
  form: FormState,
  name: K,
  value: FormState["values"][K],
) => {
  const changed = UserFormValidation.change(form, name, value);

  if (showsError(form, name)) return changed;

  return untouch(changed, name);
};

/** Leaving a field shows its result, once the user has edited it. */
const blurField = (form: FormState, name: FieldName) => {
  if (!form.edited.includes(name)) return form;

  return UserFormValidation.blur(form, name);
};

/**
 * A tried submit shows every field's result. It leaves each field touched
 * rather than recording `submit`, so editing a field afterwards follows the
 * same rules as before the submit.
 */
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

/** Joins the ids for `aria-describedby`, or leaves it out when there are none. */
const describedBy = (ids: ReadonlyArray<string | false>) => {
  const present = ids.filter(Predicate.isString);

  if (present.length === 0) return undefined;

  return present.join(" ");
};

/**
 * Asks the browser to confirm leaving the page. It reports nothing: the
 * listener only lives while the Subscription is listed.
 */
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
  // Popups and the submit status belong to one visit; the typed values stay.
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
    // Screen readers announce a field's error when focus reaches it.
    onNone: () => {
      const firstInvalid = fieldOrder.find((name) => isInvalid(fields[name]));

      if (firstInvalid === undefined) return $.evolve({ form });

      return $.evolve({ form }).run(focusField(firstInvalid));
    },
    // The list shows the new user at once, so the form is free for the next.
    onSome: (values) =>
      $.evolve({ form: emptyForm(), status: "pending" }).run(
        CreateUser.make(values),
      ),
  });
});

const userFormView = UserFormDef.view((h, model) => {
  const { fields } = UserFormValidation.validate(model.form);
  const usersResult = h.queries.users;

  // Submissions make no sense while the list they add to is unavailable.
  const isDisabled =
    AsyncResult.isFailure(usersResult) ||
    AsyncResult.isWaiting(usersResult) ||
    AsyncResult.isInitial(usersResult);

  const errorsOf = (field: Validation.Field<unknown>) => {
    if (isInvalid(field)) return field.errors;

    return undefined;
  };

  // The error is listed only while it shows: a description is read even
  // when its element is hidden.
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
                  // Above the input, so autofill popups don't cover it.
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
                    sideOffset: 4,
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
                // Always in the page, so a change of its text is announced.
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

/**
 * Form for creating a new user with optimistic UI updates.
 *
 * Submitting the form immediately shows a temporary user in the list (see
 * {@link CreateUser}) while the POST request is in flight. Once the server
 * responds the temporary entry is replaced with real data on success, or
 * rolled back on failure, and a status message shows for three seconds.
 *
 * The entire fieldset is disabled while the user list is loading or in an
 * error state — preventing submissions when the backing data is unavailable.
 *
 * Validation runs through {@link UserFormValidation}: a field shows its
 * error once it was edited and left, or once a submit was tried. While it
 * shows an error it re-validates on every change; a failed submit moves
 * focus to the first invalid field.
 *
 * A `beforeunload` warning is shown while the form has unsaved changes.
 */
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
    // Picking commits the value, as leaving a text field does.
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
    // The outcome message clears itself after three seconds.
    (model.status === "success" || model.status === "error") &&
      Subscription.make("status", model.status, () =>
        Stream.fromEffect(
          Effect.as(
            Effect.sleep("3 seconds"),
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
    CreateUser.layer.pipe(
      Layer.provide(UserService.layer),
      Layer.provide(ApiLive),
      Layer.orDie,
    ),
  ]),
);
