import { api } from './api.js';

const pick = (key) => ({ data }) => data[key];
const whole = ({ data }) => data;

export const getDashboard = (signal) => api.get('/admin/dashboard', { signal }).then(pick('dashboard'));

export const getAdminProducts = (params, signal) => api.get('/admin/products', { params, signal });
export const getAdminProduct = (id, signal) => api.get(`/admin/products/${id}`, { signal }).then(pick('product'));
export const createProduct = (payload) => api.post('/admin/products', payload).then(pick('product'));
export const updateProduct = (id, changes) => api.patch(`/admin/products/${id}`, changes).then(pick('product'));
export const deleteProduct = (id) => api.delete(`/admin/products/${id}`);
export const setProductStyles = (id, styleIds) => api.put(`/admin/products/${id}/styles`, { styleIds }).then(whole);

export const createVariant = (productId, payload) => api.post(`/admin/products/${productId}/variants`, payload).then(pick('variant'));
export const updateVariant = (id, changes) => api.patch(`/admin/variants/${id}`, changes).then(pick('variant'));
export const deleteVariant = (id) => api.delete(`/admin/variants/${id}`);

export const createImage = (productId, payload) => api.post(`/admin/products/${productId}/images`, payload).then(whole);
export const updateImage = (id, changes) => api.patch(`/admin/images/${id}`, changes).then(whole);
export const deleteImage = (id) => api.delete(`/admin/images/${id}`).then(whole);

export const getAdminCategories = (signal) => api.get('/admin/categories', { signal }).then(whole);
export const createCategory = (payload) => api.post('/admin/categories', payload).then(pick('category'));
export const updateCategory = (id, changes) => api.patch(`/admin/categories/${id}`, changes).then(pick('category'));
export const deleteCategory = (id) => api.delete(`/admin/categories/${id}`);

export const getAdminStyles = (signal) => api.get('/admin/styles', { signal }).then(whole);
export const createStyle = (payload) => api.post('/admin/styles', payload).then(pick('style'));
export const updateStyle = (id, changes) => api.patch(`/admin/styles/${id}`, changes).then(pick('style'));
export const deleteStyle = (id) => api.delete(`/admin/styles/${id}`);

export const getAdminOrders = (params, signal) => api.get('/admin/orders', { params, signal });
export const getAdminOrder = (id, signal) => api.get(`/admin/orders/${id}`, { signal }).then(pick('order'));
export const updateOrderStatus = (id, status, note) =>
  api.patch(`/admin/orders/${id}/status`, { status, ...(note && { note }) }).then(pick('order'));

export const getAdminUsers = (params, signal) => api.get('/admin/users', { params, signal });
export const getAdminUser = (id, signal) => api.get(`/admin/users/${id}`, { signal }).then(pick('user'));
export const updateAdminUser = (id, changes) => api.patch(`/admin/users/${id}`, changes).then(pick('user'));