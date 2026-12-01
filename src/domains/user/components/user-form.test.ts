import { HtmlCommand } from "@effect/ui/html";
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing";
import { Locator, Story } from "@effect/ui/testing";
import { assert, describe, it } from "@effect/vitest";
import { Effect, Schema } from "effect";

import { type User, UserId } from "@/domains/user/model";
import { NetworkError } from "@/shared/api/errors";

import { CreateUser, CreateUserFormNoDeps, UserFormMessage } from "./user-form";

const alice: User = {
  id: Schema.decodeSync(UserId)(1),
  name: "Alice",
  username: "alice",
  email: "alice@test.com",
};

const name = Locator.testId("user-form-name");

const username = Locator.testId("user-form-username");

const email = Locator.testId("user-form-email");

const language = Locator.testId("user-form-language");

const submit = Locator.testId("user-form-submit");

const fieldset = Locator.testId("user-form-fieldset");

const error = (field: string) => Locator.testId(`user-form-${field}-error`);

const status = Locator.testId("user-form-status");

const focused = { found: true };

const valid = {
  name: "Alice",
  username: "alice",
  email: "alice@test.com",
  language: "en",
};

/** A form whose user list has loaded, so its fieldset is enabled. */
const makeScene = Effect.map(
  HtmlScene.make(CreateUserFormNoDeps, {}),
  (scene) => scene.loaded("users", [alice]),
);

/** A story with every field filled in with valid values. */
const filledStory = Effect.map(Story.make(CreateUserFormNoDeps, {}), (story) =>
  story
    .loaded("users", [alice])
    .send(UserFormMessage.UpdatedField({ name: "name", value: valid.name }))
    .send(
      UserFormMessage.UpdatedField({
        name: "username",
        value: valid.username,
      }),
    )
    .send(UserFormMessage.UpdatedField({ name: "email", value: valid.email }))
    .send(UserFormMessage.PickedLanguage({ language: valid.language })),
);

describe("CreateUserForm", () => {
  describe("Render form", () => {
    it.effect("renders all form fields", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.expect(name)
          .toExist()
          .expect(username)
          .toExist()
          .expect(email)
          .toExist()
          .expect(language)
          .toExist();
      }),
    );

    it.effect("renders submit button with correct text", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.expect(submit).toHaveText("Create User");
      }),
    );

    it.effect("disables fieldset until the users have loaded", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(CreateUserFormNoDeps, {});

        s.expect(fieldset).toBeDisabled().keepPending("users");
      }),
    );

    it.effect("disables fieldset while the users are refetched", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(CreateUserFormNoDeps, {});

        s.loaded("users", [alice], { waiting: true })
          .expect(fieldset)
          .toBeDisabled();
      }),
    );

    it.effect("disables fieldset when the users failed to load", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(CreateUserFormNoDeps, {});

        s.loadFailed("users", new NetworkError({ traceId: "trace" }))
          .expect(fieldset)
          .toBeDisabled();
      }),
    );

    it.effect("enables fieldset when the users have loaded", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.expect(fieldset).toBeDisabled(false);
      }),
    );
  });

  describe("Handle form submission", () => {
    it.effect("creates the user with the form values on valid submit", () =>
      Effect.gen(function* () {
        const s = yield* filledStory;

        s.send(UserFormMessage.SubmittedForm()).expectExact(CreateUser);
        assert.deepStrictEqual(s.pending[0]?.command.args, valid);
        assert.strictEqual(s.model.status, "pending");

        s.resolve(CreateUser, UserFormMessage.SucceededCreateUser());
        assert.strictEqual(s.model.status, "success");
      }),
    );

    it.effect("resets the form right after a valid submit", () =>
      Effect.gen(function* () {
        const s = yield* filledStory;

        s.send(UserFormMessage.SubmittedForm());

        assert.deepStrictEqual(s.model.form.values, {
          name: "",
          username: "",
          email: "",
          language: "",
        });

        s.resolve(CreateUser, UserFormMessage.SucceededCreateUser());
      }),
    );

    it.effect("shows the outcome, then clears it after three seconds", () =>
      Effect.gen(function* () {
        const s = yield* filledStory;

        s.send(UserFormMessage.SubmittedForm()).resolve(
          CreateUser,
          UserFormMessage.FailedCreateUser(),
        );

        assert.strictEqual(s.model.status, "error");
        // The timer runs while the outcome shows.
        assert.include(s.subscriptions.join(), "status");

        s.send(UserFormMessage.CompletedWaitBeforeIdle());
        assert.strictEqual(s.model.status, "idle");
      }),
    );

    it.effect("types into the fields and submits through the view", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.type(name, valid.name)
          .type(username, valid.username)
          .type(email, valid.email)
          .expect(name)
          .toHaveValue(valid.name)
          // No language yet, so the submit shows its error instead of saving.
          .click(submit)
          .resolve(HtmlCommand.Focus, focused)
          .expect(error("language"))
          .toHaveText("Select a language");
      }),
    );

    it.effect("keeps one status region and changes its text", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.expect(HtmlLocator.role("status"))
          .toHaveCount(1)
          .expect(status)
          .toHaveText("");
      }),
    );
  });

  describe("Handle validation errors", () => {
    it.effect("shows error when name is empty on submit", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.type(username, valid.username)
          .type(email, valid.email)
          .click(submit)
          .resolve(HtmlCommand.Focus, focused)
          .expect(error("name"))
          .toHaveText("Name is required");
      }),
    );

    it.effect("shows error when username is empty on submit", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.type(name, valid.name)
          .type(email, valid.email)
          .click(submit)
          .resolve(HtmlCommand.Focus, focused)
          .expect(error("username"))
          .toHaveText("Username is required");
      }),
    );

    it.effect("shows error when email is invalid on submit", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.type(name, valid.name)
          .type(username, valid.username)
          .type(email, "not-an-email")
          .click(submit)
          .resolve(HtmlCommand.Focus, focused)
          .expect(error("email"))
          .toHaveText("Invalid email address");
      }),
    );

    it.effect("shows error when no language selected on submit", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.type(name, valid.name)
          .type(username, valid.username)
          .type(email, valid.email)
          .click(submit)
          .resolve(HtmlCommand.Focus, focused)
          .expect(error("language"))
          .toHaveText("Select a language");
      }),
    );

    it.effect("marks invalid fields for assistive technology", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.click(submit)
          .resolve(HtmlCommand.Focus, focused)
          .expect(name)
          .toHaveAttribute("aria-invalid", "true")
          .expect(name)
          .toHaveAttribute("aria-describedby", "name-error")
          .expect(error("name"))
          .toHaveAttribute("id", "name-error")
          .expect(email)
          .toHaveAttribute("aria-describedby", "email-hint email-error")
          .expect(language)
          .toHaveAttribute(
            "aria-describedby",
            "effect-form-select-language-error",
          )
          // Focus announces the errors, so none is a live region.
          .expect(HtmlLocator.role("alert"))
          .toBeAbsent();
      }),
    );

    it.effect("links the email hint and not a hidden error", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.expect(email)
          .toHaveAttribute("aria-describedby", "email-hint")
          .expect(name)
          .toHaveAttribute("aria-describedby", false)
          .expect(name)
          .toHaveAttribute("required", "");
      }),
    );

    it.effect(
      "does not show errors while typing before the field is left",
      () =>
        Effect.gen(function* () {
          const s = yield* makeScene;

          s.type(email, "not-an-email")
            .expect(error("email"))
            .toBeAbsent()
            .expect(email)
            .toHaveAttribute("aria-invalid", false);
        }),
    );

    it.effect("does not show errors when an untouched field is left", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.blur(name).expect(error("name")).toBeAbsent();
      }),
    );

    it.effect("shows the error once an edited field is left", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.type(email, "not-an-email")
          .blur(email)
          .expect(error("email"))
          .toHaveText("Invalid email address")
          .expect(email)
          .toHaveAttribute("aria-invalid", "true");
      }),
    );

    it.effect("clears a shown error as soon as the value is fixed", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.type(email, "not-an-email")
          .blur(email)
          .type(email, valid.email)
          .expect(error("email"))
          .toBeAbsent();
      }),
    );

    it.effect("waits for the next blur before showing a new error", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.type(email, valid.email)
          .blur(email)
          .type(email, "jane@")
          .expect(error("email"))
          .toBeAbsent()
          .blur(email)
          .expect(error("email"))
          .toExist();
      }),
    );

    it.effect("clears validation errors after correcting data", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.click(submit)
          .resolve(HtmlCommand.Focus, focused)
          .expect(error("name"))
          .toExist()
          .type(name, valid.name)
          .expect(error("name"))
          .toBeAbsent();
      }),
    );

    it.effect("does not create a user when validation fails", () =>
      Effect.gen(function* () {
        const s = yield* makeScene;

        s.click(submit)
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, focused);
      }),
    );
  });

  describe("Move focus on a failed submit", () => {
    it.effect("focuses the first field when every field is invalid", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(CreateUserFormNoDeps, {});

        s.loaded("users", [alice])
          .send(UserFormMessage.SubmittedForm())
          .expectExact(HtmlCommand.Focus);
        assert.nestedPropertyVal(
          s.pending[0]?.command.args,
          "ref.name",
          "CreateUserForm.name",
        );

        s.resolve(HtmlCommand.Focus, focused);
      }),
    );

    it.effect("focuses the first invalid field in form order", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(CreateUserFormNoDeps, {});

        s.loaded("users", [alice])
          .send(
            UserFormMessage.UpdatedField({ name: "name", value: valid.name }),
          )
          .send(
            UserFormMessage.UpdatedField({
              name: "username",
              value: valid.username,
            }),
          )
          .send(UserFormMessage.SubmittedForm())
          .expectExact(HtmlCommand.Focus);
        assert.nestedPropertyVal(
          s.pending[0]?.command.args,
          "ref.name",
          "CreateUserForm.email",
        );

        s.resolve(HtmlCommand.Focus, focused);
      }),
    );

    it.effect("focuses the language select when only it is missing", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(CreateUserFormNoDeps, {});

        s.loaded("users", [alice])
          .send(
            UserFormMessage.UpdatedField({ name: "name", value: valid.name }),
          )
          .send(
            UserFormMessage.UpdatedField({
              name: "username",
              value: valid.username,
            }),
          )
          .send(
            UserFormMessage.UpdatedField({ name: "email", value: valid.email }),
          )
          .send(UserFormMessage.SubmittedForm())
          .expectExact(HtmlCommand.Focus);
        assert.nestedPropertyVal(
          s.pending[0]?.command.args,
          "ref.name",
          "CreateUserForm.language",
        );

        s.resolve(HtmlCommand.Focus, focused);
      }),
    );
  });
});
