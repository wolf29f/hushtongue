/** ApiError is a failed API call; message is shown to the user. */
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

const unavailableMessage = "Le serveur ne répond pas, réessayez plus tard.";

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
    throw new ApiError(0, UNAVAILABLE, unavailableMessage);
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
      return new ApiError(response.status, body.error, body.message, body.details);
    }
  } catch {
    // Not JSON: a reverse proxy error page
  }
  return new ApiError(response.status, UNAVAILABLE, unavailableMessage);
}

function isErrorBody(
  body: unknown,
): body is { error: string; message: string; details?: Record<string, unknown> } {
  return (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "string" &&
    "message" in body &&
    typeof body.message === "string"
  );
}
