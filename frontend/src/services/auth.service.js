import { api } from './api.js';

export const getCurrentUser = (signal) => api.get('/auth/me', { signal });
export const login = (email, password) => api.post('/auth/login', { email, password });
export const register = (payload) => api.post('/auth/register', payload);
export const logout = () => api.post('/auth/logout');

export const verifyEmail = (email, code) => api.post('/auth/verify-email', { email, code });
export const resendVerification = (email) => api.post('/auth/resend-verification', { email }).then(({ data }) => data);
export const forgotPassword = (email) => api.post('/auth/forgot-password', { email }).then(({ data }) => data);
export const verifyResetCode = (email, code) => api.post('/auth/forgot-password/verify', { email, code }).then(({ data }) => data.resetToken);
export const resetPassword = (resetToken, newPassword) => api.post('/auth/reset-password', { resetToken, newPassword });