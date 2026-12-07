// Session token kept strictly in JS memory (never localStorage/sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    let errData: any = {};
    if (contentType.includes('application/json')) {
      errData = await response.json().catch(() => ({}));
    }
    const err = new Error(errData.error || `Erro HTTP ${response.status}`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = response.status;
    err.code = errData.code;
    throw err;
  }

  if (contentType.includes('application/json')) {
    return response.json();
  }
  return response.text() as unknown as T;
}
