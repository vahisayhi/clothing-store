import { api } from './api.js';

export const getProducts = (params, signal) => api.get('/products', { params, signal });

export async function getProduct(slug, signal) {
  const { data } = await api.get(`/products/${encodeURIComponent(slug)}`, { signal });
  return data.product;
}

export async function getRelatedProducts(slug, limit = 4, signal) {
  const { data } = await api.get(`/products/${encodeURIComponent(slug)}/related`, { params: { limit }, signal });
  return data;
}