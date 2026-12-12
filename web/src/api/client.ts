import { shownMessages } from "../locale.ts";

/** ApiError is a failed API call; message, in the language shown, is shown to the user. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** details holds extra data, like existing_id. */
  readonly details: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** UNAVAILABLE is the code used when the API doesn't answer. */
export const UNAVAILABLE = "unavailable";

/**
 * errorMessage returns the message of the error code in the language shown: the API's own message
 * is for developers.
 */
function errorMessage(code: string, details: Record<string, unknown> = {}): string {
  const errors = shownMessages().errors;
  if (code === "already_exists" && details.existing_id !== undefined) {
    return errors.word_exists;
  }
  return Object.hasOwn(errors, code) ? errors[code as keyof typeof errors] : errors.internal;
}

/** request calls the API with body as JSON. A read passes its signal, to be cancelled. */
export async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      // Required by the API on every modifying request
      headers: method === "GET" ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }
    throw new ApiError(0, UNAVAILABLE, errorMessage(UNAVAILABLE));
  }
  if (!response.ok) {
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

/** toApiError reads the error of a failed response. */
export async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json();
    if (isErrorBody(body)) {
      return new ApiError(
        response.status,
        body.error,
        errorMessage(body.error, body.details),
        body.details,
      );
    }
  } catch {
    // Not JSON: a reverse proxy error page
  }
  return new ApiError(response.status, UNAVAILABLE, errorMessage(UNAVAILABLE));
}

function isErrorBody(body: unknown): body is { error: string; details?: Record<string, unknown> } {
  return (
    typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
  );
}
