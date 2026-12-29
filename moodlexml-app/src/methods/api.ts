export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly issues?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getFriendlyError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (
      error.code &&
      ["INVALID_QUIZ", "INVALID_MODEL_OUTPUT", "GENERATION_QUOTA_REACHED", "GENERATION_RATE_LIMITED", "GENERATION_PROVIDER_FAILED"].includes(error.code)
    ) {
      return [error.message, ...(error.issues ?? []).slice(0, 5).map((issue) => `${issue.path}: ${issue.message}`)].join(" ");
    }
    if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "The email or password you entered doesn’t match our records.";
    if (error.status === 400) return "Please check the information and try again.";
    if (error.status === 401) return "Your session may have expired. Please sign in again.";
    if (error.status === 403) return "You don’t have permission to do that.";
    if (error.status === 429) return "There are too many requests right now. Please wait a moment and try again.";
    if (error.status >= 500) return "Something went wrong on our end. Please try again in a few moments.";
  }

  if (error instanceof TypeError) return "We couldn’t connect. Check your internet connection and try again.";
  return fallback;
}

async function api<T>(
  method: "POST" | "PUT" | "GET",
  isAuth: boolean,
  endpoint: string,
  payload: T,
  headers?: HeadersInit,
  version: "1" | "2" = "1",
): Promise<unknown> {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001/api";
  const url = `${apiBaseUrl.replace(/\/$/, "")}/${isAuth ? "auth" : `v${version}`}/${endpoint}`;
  const requestHeaders = new Headers(headers);
  if (method !== "GET" && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }
  const response = await fetch(url, {
    method,
    headers: requestHeaders,
    ...("GET" === method ? {} : { body: JSON.stringify(payload) }),
    credentials: "include",
  });

  const responseText = await response.text();
  if (response.ok && response.headers.get("content-type")?.includes("application/xml")) return responseText;
  let serializedResponse: unknown = null;
  try {
    serializedResponse = responseText ? (JSON.parse(responseText) as unknown) : null;
  } catch {
    serializedResponse = { message: responseText };
  }

  const responseBody = serializedResponse !== null && typeof serializedResponse === "object" ? (serializedResponse as Record<string, unknown>) : {};

  if (!response.ok || (responseBody.code === "INVALID_EMAIL_OR_PASSWORD" && responseBody.message)) {
    const code = typeof responseBody.code === "string" ? responseBody.code : undefined;
    const message = Array.isArray(responseBody.message)
      ? responseBody.message.filter((part): part is string => typeof part === "string").join(" ")
      : typeof responseBody.message === "string"
        ? responseBody.message
        : "The request could not be completed.";
    const issues = Array.isArray(responseBody.issues)
      ? responseBody.issues.filter((issue): issue is { path: string; message: string } =>
          Boolean(issue && typeof issue === "object" && typeof issue.path === "string" && typeof issue.message === "string"),
        )
      : undefined;
    throw new ApiError(message, response.status, code, issues);
  }

  return serializedResponse;
}

export { api };
