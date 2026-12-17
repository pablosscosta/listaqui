import { cameFromCache } from "../pwa/apiCache";

export type FieldErrors = Record<string, string[]>;

/** Error answered by the API in the standard format: {"error": {code, message, details}}. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldErrors;

  constructor(status: number, code: string, message: string, details: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** The request did not reach the server (no signal, server down). */
export class NetworkError extends Error {
  constructor() {
    super("Sem conexão com o servidor.");
    this.name = "NetworkError";
  }
}

const UNEXPECTED_ANSWER = "O servidor não respondeu como esperado. Tente de novo.";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const cookie = document.cookie.split("; ").find((item) => item.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

type RequestOptions = {
  method?: string;
  body?: unknown;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await send<T>(path, options)).data;
}

/** A read that also says whether the answer is the service worker's copy (spec 0005). */
export type ApiRead<T> = { data: T; fromCache: boolean };

export function apiRead<T>(path: string): Promise<ApiRead<T>> {
  return send<T>(path, {});
}

async function send<T>(path: string, options: RequestOptions): Promise<ApiRead<T>> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (!SAFE_METHODS.has(method)) {
    // Django rotates the token on login, so it is read from the cookie on every request.
    const token = readCookie("csrftoken");
    if (token) {
      headers["X-CSRFToken"] = token;
    }
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "same-origin",
    });
  } catch {
    throw new NetworkError();
  }

  const fromCache = cameFromCache(response);
  if (response.status === 204) {
    return { data: null as T, fromCache };
  }
  const data: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw toApiError(response.status, data);
  }
  if (data === undefined) {
    // A 2xx that is not JSON (captive portal, wrong proxy) is not a valid answer.
    throw new ApiError(response.status, "ERROR", UNEXPECTED_ANSWER);
  }
  return { data: data as T, fromCache };
}

function toApiError(status: number, data: unknown): ApiError {
  if (isErrorBody(data)) {
    const { code, message, details } = data.error;
    return new ApiError(status, code, message, details);
  }
  return new ApiError(status, "ERROR", UNEXPECTED_ANSWER);
}

function isErrorBody(
  data: unknown,
): data is { error: { code: string; message: string; details: FieldErrors } } {
  if (typeof data !== "object" || data === null || !("error" in data)) {
    return false;
  }
  const error = data.error;
  return typeof error === "object" && error !== null && "code" in error && "message" in error;
}

/** Splits an error into one general message and per-field messages for a form. */
export function describeError(error: unknown): { general: string | null; fields: FieldErrors } {
  if (!error) {
    return { general: null, fields: {} };
  }
  if (error instanceof ApiError) {
    if (error.code !== "VALIDATION_ERROR") {
      return { general: error.message, fields: {} };
    }
    const { non_field_errors: nonField, ...fields } = error.details;
    return { general: nonField?.[0] ?? null, fields };
  }
  if (error instanceof NetworkError) {
    return { general: error.message, fields: {} };
  }
  return { general: UNEXPECTED_ANSWER, fields: {} };
}
