/** Tiny fetch wrapper: returns parsed JSON, or null on any failure. */
export async function api<T>(
  url: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T | null> {
  const { json, ...rest } = init;
  try {
    const res = await fetch(url, {
      ...rest,
      headers: { "Content-Type": "application/json" },
      body: json === undefined ? rest.body : JSON.stringify(json),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}
