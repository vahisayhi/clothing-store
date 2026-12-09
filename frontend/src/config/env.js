// The ONLY place that reads Vite environment variables.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
export const IS_DEV = import.meta.env.DEV;