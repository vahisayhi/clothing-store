import { api } from './api.js';

export async function getCategories(signal) {
  const { data } = await api.get('/categories', { signal });
  return data;
}

export async function getCategory(slug, signal) {
  const { data } = await api.get(`/categories/${encodeURIComponent(slug)}`, { signal });
  return data.category;
}

export async function getStyles(signal) {
  const { data } = await api.get('/styles', { signal });
  return data;
}