import { EntitlementDecision } from '../types';

export class ApiError extends Error {
  status: number;
  code?: string;
  entitlement?: EntitlementDecision;

  constructor(
    message: string,
    status: number,
    code?: string,
    entitlement?: EntitlementDecision
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.entitlement = entitlement;
  }
}

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed (${res.status})`,
      res.status,
      data?.code,
      data?.entitlement
    );
  }

  return data as T;
}
