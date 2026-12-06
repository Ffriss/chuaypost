// Browser-side helper for calling our /api routes.
// Throws ApiError with the server's Thai message so components can show it.

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  url: string,
  init?: { method?: string; body?: unknown },
): Promise<T> {
  const response = await fetch(url, {
    method: init?.method ?? "GET",
    headers:
      init?.body !== undefined
        ? { "Content-Type": "application/json" }
        : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });

  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      json?.error?.message ?? "เกิดข้อผิดพลาด กรุณาลองใหม่",
      response.status,
      json?.error?.code,
    );
  }
  return json?.data as T;
}
