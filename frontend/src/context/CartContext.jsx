import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isCanceled } from '../services/api.js';
import * as cartService from '../services/cart.service.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);
const IDLE = { status: 'idle', cart: null, error: null };

export function CartProvider({ children }) {
    const { status: authStatus, user } = useAuth();
    const userId = authStatus === 'authenticated' && user.role === 'CUSTOMER' ? user.id : null;
    const [state, setState] = useState(IDLE);
    const activeUser = useRef(null);
    activeUser.current = userId;

    useEffect(() => {
        if (!userId) {
            setState(IDLE);
            return undefined;
        }
        const controller = new AbortController();
        setState({ status: 'loading', cart: null, error: null });
        cartService
            .getCart(controller.signal)
            .then((cart) => setState({ status: 'ready', cart, error: null }))
            .catch((error) => {
                if (!isCanceled(error)) setState({ status: 'error', cart: null, error });
            });
        return () => controller.abort();
    }, [userId]);

    const refresh = useCallback(async () => {
        const owner = activeUser.current;
        if (!owner) return;
        try {
            const cart = await cartService.getCart();
            if (activeUser.current === owner) setState({ status: 'ready', cart, error: null });
        } catch (error) {
            if (activeUser.current === owner) setState((current) => (current.cart ? current : { status: 'error', cart: null, error }));
        }
    }, []);

    const apply = useCallback(async (request) => {
        const owner = activeUser.current;
        const cart = await request;
        if (activeUser.current === owner) setState({ status: 'ready', cart, error: null });
        return cart;
    }, []);

    const addItem = useCallback((variantId, quantity) => apply(cartService.addCartItem(variantId, quantity)), [apply]);
    const updateItem = useCallback((itemId, quantity) => apply(cartService.updateCartItem(itemId, quantity)), [apply]);
    const removeItem = useCallback((itemId) => apply(cartService.removeCartItem(itemId)), [apply]);
    const addItems = useCallback((items) => apply(cartService.addCartItems(items)), [apply]);

    const value = useMemo(
        () => ({ ...state, itemCount: state.status === 'ready' ? state.cart.itemCount : 0, refresh, addItem, addItems, updateItem, removeItem }),
        [state, refresh, addItem, addItems, updateItem, removeItem],
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
    const context = useContext(CartContext);
    if (!context) throw new Error('useCart must be used inside <CartProvider>.');
    return context;
}