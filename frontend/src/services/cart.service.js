import { api } from './api.js';

export async function getCart(signal) {
    const { data } = await api.get('/cart', { signal });
    return data.cart;
}

export async function addCartItem(variantId, quantity) {
    const { data } = await api.post('/cart/items', { variantId, quantity });
    return data.cart;
}

export async function updateCartItem(itemId, quantity) {
    const { data } = await api.patch(`/cart/items/${itemId}`, { quantity });
    return data.cart;
}

export async function removeCartItem(itemId) {
    const { data } = await api.delete(`/cart/items/${itemId}`);
    return data.cart;
}
export async function addCartItems(items) {
    const { data } = await api.post('/cart/items/bulk', { items });
    return data.cart;
}