import { api } from './api.js';

const pick = (key) => ({ data }) => data[key];
const base = (slug) => `/products/${encodeURIComponent(slug)}/reviews`;

export const getReviews = (slug, params, signal) => api.get(base(slug), { params, signal });
export const getReviewSummary = (slug, signal) => api.get(`${base(slug)}/summary`, { signal }).then(pick('summary'));
export const getMyReview = (slug, signal) => api.get(`${base(slug)}/mine`, { signal }).then(({ data }) => data);
export const createReview = (slug, payload) => api.post(base(slug), payload).then(pick('review'));
export const updateReview = (id, changes) => api.patch(`/reviews/${id}`, changes).then(pick('review'));
export const deleteReview = (id) => api.delete(`/reviews/${id}`);

export const getAdminReviews = (params, signal) => api.get('/admin/reviews', { params, signal });
export const setReviewVisibility = (id, isVisible) => api.patch(`/admin/reviews/${id}/visibility`, { isVisible }).then(pick('review'));
export const deleteAdminReview = (id) => api.delete(`/admin/reviews/${id}`);