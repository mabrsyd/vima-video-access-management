export class ApiError extends Error {
  public code: string;
  public status: number;
  public details?: unknown[];

  constructor(status: number, code: string, message: string, details?: unknown[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function handleUnauthorizedRedirect(url: string) {
  if (
    typeof window !== 'undefined' &&
    !url.includes('/api/auth/login') &&
    !url.includes('/api/auth/me') &&
    window.location.pathname !== '/login'
  ) {
    window.location.replace('/login');
  }
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };

  if (options.body && !(options.body instanceof FormData) && !('Content-Type' in headers)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });

  const contentType = response.headers.get('content-type');
  let data: any = null;

  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    if (response.status === 401) {
      handleUnauthorizedRedirect(url);
    }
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

export function uploadWithProgress<T = any>(
  endpoint: string,
  method: 'POST' | 'PATCH',
  formData: FormData,
  onProgress?: (percent: number) => void
): Promise<T> {
  const url = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let data: any = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        if (xhr.status === 401) {
          handleUnauthorizedRedirect(url);
        }
        const errorObj = data?.error || {};
        reject(
          new ApiError(
            xhr.status,
            errorObj.code || 'UPLOAD_ERROR',
            errorObj.message || `Gagal mengunggah (HTTP ${xhr.status})`,
            errorObj.details
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(new ApiError(0, 'NETWORK_ERROR', 'Koneksi jaringan terputus saat mengunggah.'));
    };

    xhr.send(formData);
  });
}
