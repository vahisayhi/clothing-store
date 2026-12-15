import { api } from './api.js';

export const getSavedOutfits = (params, signal) => api.get('/saved-outfits', { params, signal });

export async function getSavedOutfit(id, signal) {
  const { data } = await api.get(`/saved-outfits/${encodeURIComponent(id)}`, { signal });
  return data.savedOutfit;
}

export async function createSavedOutfit(payload) {
  const { data } = await api.post('/saved-outfits', payload);
  return data.savedOutfit;
}

export async function deleteSavedOutfit(id) {
  await api.delete(`/saved-outfits/${encodeURIComponent(id)}`);
}