import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';

/** Field names map to messages. `_form` holds the form-level error. */
type ServerErrors = Record<string, string>;

export function setServerErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  errors: ServerErrors
): void {
  const { _form, ...fieldErrors } = errors;

  // 'root' is a special field name supported by React Hook Form but not in the FieldPath type
  if (_form) {
    setError('root' as FieldPath<T>, {
      message: _form,
      type: 'server',
    });
  }

  // Field names from server may not match form fields exactly, but React Hook Form handles this gracefully
  for (const [field, message] of Object.entries(fieldErrors)) {
    setError(field as FieldPath<T>, {
      message,
      type: 'server',
    });
  }
}
