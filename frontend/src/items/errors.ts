import { ApiError, describeError, type FieldErrors } from "../api/client";

/** Like describeError, but a 409 ("Café já está na lista.") belongs under the "Nome" field. */
export function describeItemError(error: unknown): { general: string | null; fields: FieldErrors } {
  if (error instanceof ApiError && error.status === 409) {
    return { general: null, fields: { name: [error.message] } };
  }
  return describeError(error);
}

export function isGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

const ACTION_FAILED = "Não deu para concluir. Confira a lista e tente de novo.";

/** The text of a failed action on the list, never empty (an empty notice would not show). */
export function actionErrorText(error: unknown): string {
  return describeError(error).general ?? ACTION_FAILED;
}
