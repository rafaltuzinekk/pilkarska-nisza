/** Zapytania przeglądarki do własnego API. Każdy problem (sieć, limit czasu, błąd serwera) to wyjątek. */

const TIMEOUT_MS = 10_000;

/** Serwer odpowiedział, ale kodem błędu. */
export class HttpError extends Error {
  constructor(
    url: string,
    readonly status: number,
  ) {
    super(`${url}: HTTP ${status}`);
    this.name = "HttpError";
  }
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache: "no-store", ...init, signal: controller.signal });
    if (!response.ok) throw new HttpError(url, response.status);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function postJson<T>(url: string, payload: unknown, init?: RequestInit): Promise<T> {
  return requestJson<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    ...init,
  });
}
