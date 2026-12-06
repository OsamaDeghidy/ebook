/**
 * Robust JSON parsing for outbound HTTP responses.
 *
 * Some proxies / infrastructure (e.g. Cloud Run front-ends) reply with a plain
 * TEXT body such as "upstream request timeout" instead of JSON. Calling
 * res.json() on that throws the opaque
 *   `Unexpected token 'u', "upstream r"... is not valid JSON`
 * which hides the real upstream error (status 504, gateway timeout, etc.).
 *
 * safeJson() reads the body as text first, so it can surface a precise,
 * actionable error for non-2xx responses and for any non-JSON success body.
 */
export async function safeJson(res: Response): Promise<any> {
  const raw = await res.text();
  let parsed: any;
  let isJson = true;
  try {
    parsed = JSON.parse(raw);
  } catch {
    isJson = false;
  }

  if (!res.ok) {
    const truncated = raw.slice(0, 200);
    const message = isJson
      ? parsed?.error?.message || parsed?.message || `HTTP ${res.status}`
      : `Non-JSON response (status ${res.status}): ${truncated}`;
    const err: any = new Error(message);
    err.status = res.status;
    err.code = isJson ? parsed?.error?.code || res.status : res.status;
    err.body = raw;
    throw err;
  }

  if (!isJson) {
    throw new Error(`Non-JSON response (status ${res.status}): ${raw.slice(0, 200)}`);
  }

  return parsed;
}
