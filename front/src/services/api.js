import axios from 'axios'
import { products } from '../data/products.js'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 8000,
  headers: { 'Content-Type': 'application/json' },
})

export async function getProducts() {
  if (!import.meta.env.VITE_API_URL) return products

  const response = await api.get('/products')
  return response.data
}
