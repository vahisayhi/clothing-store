import { Route, Routes } from 'react-router-dom';
import { IS_DEV } from '../config/env.js';
import { ResetFlowLayout } from '../context/ResetFlowContext.jsx';
import AdminLayout from '../layouts/AdminLayout.jsx';
import CustomerLayout from '../layouts/CustomerLayout.jsx';
import AdminCategoriesPage from '../pages/admin/AdminCategoriesPage.jsx';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage.jsx';
import AdminOrderDetailPage from '../pages/admin/AdminOrderDetailPage.jsx';
import AdminOrdersPage from '../pages/admin/AdminOrdersPage.jsx';
import AdminProductCreatePage from '../pages/admin/AdminProductCreatePage.jsx';
import AdminProductEditPage from '../pages/admin/AdminProductEditPage.jsx';
import AdminProductsPage from '../pages/admin/AdminProductsPage.jsx';
import AdminStylesPage from '../pages/admin/AdminStylesPage.jsx';
import AdminUserDetailPage from '../pages/admin/AdminUserDetailPage.jsx';
import AdminUsersPage from '../pages/admin/AdminUsersPage.jsx';
import CartPage from '../pages/CartPage.jsx';
import CategoryPage from '../pages/CategoryPage.jsx';
import CheckoutPage from '../pages/CheckoutPage.jsx';
import ForgotPasswordPage from '../pages/ForgotPasswordPage.jsx';
import ForgotPasswordVerifyPage from '../pages/ForgotPasswordVerifyPage.jsx';
import HomePage from '../pages/HomePage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import OrderDetailPage from '../pages/OrderDetailPage.jsx';
import OrderSuccessPage from '../pages/OrderSuccessPage.jsx';
import OrdersPage from '../pages/OrdersPage.jsx';
import OutfitFinderPage from '../pages/OutfitFinderPage.jsx';
import ProductDetailPage from '../pages/ProductDetailPage.jsx';
import ProductsPage from '../pages/ProductsPage.jsx';
import ProfilePage from '../pages/ProfilePage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import ResetPasswordPage from '../pages/ResetPasswordPage.jsx';
import SavedOutfitDetailPage from '../pages/SavedOutfitDetailPage.jsx';
import SavedOutfitsPage from '../pages/SavedOutfitsPage.jsx';
import StyleGuidePage from '../pages/StyleGuidePage.jsx';
import VerifyEmailPage from '../pages/VerifyEmailPage.jsx';
import GuestOnly from './GuestOnly.jsx';
import RequireRole from './RequireRole.jsx';
import AdminNotificationsPage from '../pages/admin/AdminNotificationsPage.jsx';
import AdminReviewsPage from '../pages/admin/AdminReviewsPage.jsx';
const CUSTOMER_ONLY = ['CUSTOMER'];
const ADMIN_ONLY = ['ADMIN'];

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<CustomerLayout />}>
        <Route index element={<HomePage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/:slug" element={<ProductDetailPage />} />
        <Route path="category/:slug" element={<CategoryPage />} />

        <Route element={<GuestOnly />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="verify-email" element={<VerifyEmailPage />} />
          <Route element={<ResetFlowLayout />}>
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="forgot-password/verify" element={<ForgotPasswordVerifyPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
          </Route>
        </Route>

        <Route element={<RequireRole />}>
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route element={<RequireRole roles={CUSTOMER_ONLY} />}>
          <Route path="outfit-finder" element={<OutfitFinderPage />} />
          <Route path="saved-outfits" element={<SavedOutfitsPage />} />
          <Route path="saved-outfits/:id" element={<SavedOutfitDetailPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="order-success/:id" element={<OrderSuccessPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
        </Route>

        {IS_DEV && <Route path="design-system" element={<StyleGuidePage />} />}
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="admin" element={<RequireRole roles={ADMIN_ONLY} />}>
        <Route element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="products/new" element={<AdminProductCreatePage />} />
          <Route path="products/:id" element={<AdminProductEditPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="styles" element={<AdminStylesPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="orders/:id" element={<AdminOrderDetailPage />} />
          <Route path="notifications" element={<AdminNotificationsPage />} />
          <Route path="reviews" element={<AdminReviewsPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="users/:id" element={<AdminUserDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}