async function api<T>(method: "POST" | "PUT" | "GET", isAuth: boolean, endpoint: string, payload: T, headers?: any): Promise<unknown> {
  const url = `http://localhost:3001/api/${isAuth ? "auth/" : "v1/"}${endpoint}`;
  const response = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      headers,
    },
    ...(isAuth ? { credentials: "include" } : {}),
    ...("GET" === method ? {} : { body: JSON.stringify(payload) }),
    credentials: "include",
  });

  const serializedResponse = await response.json();

  if (!response.ok || ("INVALID_EMAIL_OR_PASSWORD" === serializedResponse.code && serializedResponse.message)) {
    throw new Error(serializedResponse.message);
  }

  return serializedResponse;
}

export { api };
