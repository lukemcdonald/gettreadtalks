# Forms

Admin CRUD form actions return `ActionResult`: `requireAdminUser()`, Zod `safeParse` for submitted data, `fetchAuthMutation`, and `updateTag()` for affected caches; catch errors and return `toConvexFormErrors(error)`. On failure, the form calls `setServerErrors(form.setError, result.errors)`. Show form-level errors with `<FormError error={form.formState.errors.root} />`.

## FieldError

- Always pass `match` on `FieldError` with React Hook Form. Without it Base UI only shows native ValidityState errors, so RHF messages never render. Applies to `TextField`, `PasswordField`, `TextareaField`, `SelectField`, `CheckboxField`, `UrlField`, and `NumberField`.
- `FieldError` needs a `<Field>` ancestor. Outside a natural field (e.g. `FormError`), wrap it in `<Field className="contents">`.

Visual language, tokens, and component rules live in `DESIGN.md`. A PR that changes a UI pattern updates `DESIGN.md` in the same PR.
