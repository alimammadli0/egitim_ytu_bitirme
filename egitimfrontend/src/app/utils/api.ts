// Every request to the backend goes through here.

export interface ApiResult<T> {
  data: T | null;
  error: string | null;
}

export const SIGNED_OUT_EVENT = 'airehberim:signed-out';

const UNREACHABLE = 'Sunucuya ulaşılamıyor. Lütfen biraz sonra tekrar deneyin.';

export async function api<T = null>(path: string, method = 'GET', body?: unknown): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();

    if (response.ok) return { data: text ? (JSON.parse(text) as T) : null, error: null };

    if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    return { data: null, error: errorMessage(text) };
  } catch {
    return { data: null, error: UNREACHABLE };
  }
}

function errorMessage(text: string): string {
  try {
    const { detail } = JSON.parse(text);
    return typeof detail === 'string' ? detail : 'Girilen bilgiler geçerli değil.';
  } catch {
    return UNREACHABLE; // the backend is not running, so the answer is an error page
  }
}
