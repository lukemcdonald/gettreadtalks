import type { ActionResult } from '@/lib/forms/types';

export function isFailedActionResult(
  result: unknown
): result is Extract<ActionResult<unknown>, { success: false }> {
  return (
    typeof result === 'object' &&
    result !== null &&
    'success' in result &&
    result.success === false
  );
}

export function getActionErrorMessage(
  result: Extract<ActionResult<unknown>, { success: false }>
) {
  const { _form, root, ...fieldErrors } = result.errors;
  const [firstFieldError] = Object.values(fieldErrors);

  return _form ?? root ?? firstFieldError ?? 'An error occurred';
}
