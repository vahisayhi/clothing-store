import { api } from './api.js';

export async function createOrder(payload) {
  const { data } = await api.post('/orders', payload);
  return data.order;
}

export async function getOrder(id, signal) {
  const { data } = await api.get(`/orders/${encodeURIComponent(id)}`, { signal });
  return data.order;
}

export const getOrders = (params, signal) => api.get('/orders', { params, signal });

export async function cancelOrder(id, reason) {
  const { data } = await api.patch(`/orders/${encodeURIComponent(id)}/cancel`, reason ? { reason } : {});
  return data.order;
}