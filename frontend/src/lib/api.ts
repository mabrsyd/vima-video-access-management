export class ApiError extends Error {
  public code: string;
  public status: number;
  public details?: any[];

  constructor(status: number, code: string, message: string, details?: any[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  const headers: HeadersInit = {
    Accept: 'application/json',
    ...(options.headers || {})
  };

  // If body is NOT FormData, default to application/json
  if (options.body && !(options.body instanceof FormData) && !('Content-Type' in headers)) {
    (headers as any)['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include' // Always pass httpOnly cookies
  });

  const contentType = response.headers.get('content-type');
  let data: any = null;

  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const errorObj = data?.error || {};
    throw new ApiError(
      response.status,
      errorObj.code || 'UNKNOWN_ERROR',
      errorObj.message || `Terjadi kesalahan (HTTP ${response.status})`,
      errorObj.details
    );
  }

  return data;
}
