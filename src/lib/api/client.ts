import { clearSession, getSession, setSession } from "@/lib/api/session";
import type { AuthSession } from "@/lib/api/session";
import { ApiError, type ApiEnvelope, type RequestOptions } from "@/lib/api/types";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://localhost:4000";

let refreshingPromise: Promise<AuthSession | null> | null = null;

function buildUrl(path: string, query?: RequestOptions["query"]) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const base = API_BASE_URL.replace(/\/+$/, "");
  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";
  const url = new URL(`${base}${normalized}`, API_BASE_URL.startsWith("http") ? undefined : origin);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function isUnauthorizedError(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

async function readJson(response: Response) {
  try {
    return (await response.json()) as ApiEnvelope<unknown>;
  } catch {
    if (!response.ok) {
      throw new ApiError({
        code: "HTTP_ERROR",
        message: `HTTP ${response.status}`,
        status: response.status
      });
    }
    return null;
  }
}

async function refreshTokens(refreshToken: string) {
  const response = await fetch(buildUrl("/auth/refresh"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken })
  });

  const payload = await readJson(response);
  if (!payload || !("success" in payload)) {
    throw new ApiError({
      code: "AUTH_REFRESH_FAILED",
      message: "Refresh failed.",
      status: response.status
    });
  }

  if (!payload.success) {
    throw new ApiError({
      code: payload.code ?? "AUTH_REFRESH_FAILED",
      message: payload.message ?? "Refresh failed.",
      status: response.status || 401,
      details: payload.details
    });
  }

  const existing = getSession();
  if (!existing) {
    throw new ApiError({
      code: "AUTH_NO_SESSION",
      message: "Session is missing.",
      status: 401
    });
  }

  const tokenData = payload.data as { accessToken: string; refreshToken: string };
  const next: AuthSession = {
    ...existing,
    accessToken: tokenData.accessToken,
    refreshToken: tokenData.refreshToken
  };
  setSession(next);
  return next;
}

async function ensureRefreshedSession(refreshToken: string) {
  if (!refreshingPromise) {
    refreshingPromise = refreshTokens(refreshToken)
      .catch((error) => {
        if (isUnauthorizedError(error)) {
          clearSession();
          return null;
        }
        throw error;
      })
      .finally(() => {
        refreshingPromise = null;
      });
  }
  return refreshingPromise;
}

async function doRequest<T>(path: string, options: RequestOptions, attempt = 0): Promise<T> {
  const method = options.method ?? "GET";
  const session = getSession();
  const headers: HeadersInit = {
    Accept: "application/json"
  };
  if (method !== "GET") headers["Content-Type"] = "application/json";
  if (options.auth !== false && session?.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  }

  const response = await fetch(buildUrl(path, options.query), {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal
  });

  if (response.status === 401 && options.auth !== false && attempt === 0 && session?.refreshToken) {
    const refreshed = await ensureRefreshedSession(session.refreshToken);
    if (refreshed) {
      return doRequest<T>(path, options, 1);
    }
    throw new ApiError({
      code: "AUTH_UNAUTHORIZED",
      message: "Session expired. Please sign in again.",
      status: 401
    });
  }

  const payload = await readJson(response);
  if (!payload || !("success" in payload)) {
    if (!response.ok) {
      throw new ApiError({
        code: "HTTP_ERROR",
        message: `HTTP ${response.status}`,
        status: response.status
      });
    }
    return null as T;
  }

  if (!payload.success) {
    throw new ApiError({
      code: payload.code || "API_ERROR",
      message: payload.message || "Request failed.",
      status: response.status || 500,
      details: payload.details
    });
  }

  return payload.data as T;
}

export function apiRequest<T, TBody = unknown>(path: string, options: RequestOptions<TBody> = {}) {
  return doRequest<T>(path, options);
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
