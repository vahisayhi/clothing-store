import { api } from './api.js';

export async function recommendOutfits(payload) {
  const { data } = await api.post('/outfit-finder/recommend', payload);
  return data;
}

export async function replaceOutfitItem(payload) {
  const { data } = await api.post('/outfit-finder/replace', payload);
  return data;
}