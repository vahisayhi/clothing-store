// The ONE API client. Every request goes through here.
//  - baseURL comes from the environment (never repeated in components)
//  - withCredentials: the HttpOnly login cookie is sent automatically; no token is ever stored in JavaScript
//  - every failure becomes an ApiClientError with { status, code, message, details }
import axios from 'axios';
import { API_BASE_URL } from '../config/env.js';

export class ApiClientError extends Error {
  constructor({ status = 0, code = 'UNKNOWN_ERROR', message, details }) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status; // 0 = the server could not be reached
    this.code = code;
    this.details = details;
  }
}

const client = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

// The auth context registers a function here so a "session is gone" 401 on any request logs the user out in the UI.
let unauthorizedHandler = null;
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const { response } = error;
    if (!response) {
      const timedOut = error.code === 'ECONNABORTED';
      return Promise.reject(
        new ApiClientError({
          code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
          message: timedOut
            ? 'The server took too long to respond. Please try again.'
            : 'Cannot reach the server. Check your connection and try again.',
        }),
      );
    }

    const body = response.data?.error;
    const apiError = new ApiClientError({
      status: response.status,
      code: body?.code ?? 'HTTP_ERROR',
      message:
        body?.message ??
        (response.status >= 500
          ? 'The server is currently unavailable. Please try again in a moment.'
          : 'Something went wrong. Please try again.'),
      details: body?.details,
    });

    // 401 on /auth/* is normal (guest, wrong password). On anything else the session has ended.
    const url = error.config?.url ?? '';
    if (response.status === 401 && !url.startsWith('/auth/') && unauthorizedHandler) unauthorizedHandler(apiError);

    return Promise.reject(apiError);
  },
);

// Returns the unwrapped envelope: { data, meta }
export async function request(method, url, { data, params, signal } = {}) {
  const response = await client.request({ method, url, data, params, signal });
  const body = response.data;
  return { data: body?.data ?? null, meta: body?.meta };
}

export const api = {
  get: (url, options) => request('get', url, options),
  post: (url, data, options) => request('post', url, { ...options, data }),
  put: (url, data, options) => request('put', url, { ...options, data }),
  patch: (url, data, options) => request('patch', url, { ...options, data }),
  delete: (url, options) => request('delete', url, options),
};

export const isCanceled = axios.isCancel;

// Backend validation details [{ field, message }] -> { field: message } for forms
export function getFieldErrors(error) {
  const result = {};
  if (Array.isArray(error?.details)) {
    for (const item of error.details) if (item?.field && !result[item.field]) result[item.field] = item.message;
  }
  return result;
}