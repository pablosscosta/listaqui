import { ApiError, describeError, NetworkError, type FieldErrors } from "../api/client";

type DescribedError = { general: string | null; fields: FieldErrors };

export const OFFLINE_CHANGE = "Sem conexão: a mudança não foi salva.";

/** Like describeError, for a change to the list: with no signal, says the change was not saved. */
export function describeChangeError(error: unknown): DescribedError {
  if (error instanceof NetworkError) {
    return { general: OFFLINE_CHANGE, fields: {} };
  }
  return describeError(error);
}

/** Like describeChangeError, but a 409 ("Café já está na lista.") belongs under "Nome". */
export function describeItemError(error: unknown): DescribedError {
  if (error instanceof ApiError && error.status === 409) {
    return { general: null, fields: { name: [error.message] } };
  }
  return describeChangeError(error);
}

export function isGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

const ACTION_FAILED = "Não deu para concluir. Confira a lista e tente de novo.";

/** The text of a failed action on the list, never empty (an empty notice would not show). */
export function actionErrorText(error: unknown): string {
  return describeChangeError(error).general ?? ACTION_FAILED;
}
