// Only real backend endpoints (module 3.1). Responses: { data: { user } }.
import { api } from './api.js';

export const getCurrentUser = (signal) => api.get('/auth/me', { signal });
export const login = (email, password) => api.post('/auth/login', { email, password });
export const register = (payload) => api.post('/auth/register', payload);
export const logout = () => api.post('/auth/logout');