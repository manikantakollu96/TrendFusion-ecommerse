import { createBrowserRouter, Navigate, useLocation } from 'react-router';
import { PublicLayout } from '@/layouts/public-layout';
import { AuthLayout } from '@/layouts/auth-layout';
import { UserLayout } from '@/layouts/user-layout';
import { SellerLayout } from '@/layouts/seller-layout';
import { AdminLayout } from '@/layouts/admin-layout';
import { ProtectedRoute } from './protected-route';
import { RouteErrorView } from '@/components/route-error-view';
import { LoadingState } from '@/components/loading-state';

const homePage = () => import('@/pages/home-page').then((module) => ({ Component: module.HomePage }));
const aboutPage = () => import('@/pages/about-page').then((module) => ({ Component: module.AboutPage }));
const contactPage = () => import('@/pages/contact-page').then((module) => ({ Component: module.ContactPage }));
const faqPage = () => import('@/pages/faq-page').then((module) => ({ Component: module.FaqPage }));
const privacyPolicyPage = () => import('@/pages/privacy-policy-page').then((module) => ({ Component: module.PrivacyPolicyPage }));
const termsAndConditionsPage = () => import('@/pages/terms-and-conditions-page').then((module) => ({ Component: module.TermsAndConditionsPage }));
const productListingPage = () => import('@/pages/product-listing-page').then((module) => ({ Component: module.ProductListingPage }));
const productDetailPage = () => import('@/pages/product-detail-page').then((module) => ({ Component: module.ProductDetailPage }));
const loginPage = () => import('@/pages/auth/login-page').then((module) => ({ Component: module.LoginPage }));
const registerPage = () => import('@/pages/auth/register-page').then((module) => ({ Component: module.RegisterPage }));
const verifyEmailPage = () => import('@/pages/auth/verify-email-page').then((module) => ({ Component: module.VerifyEmailPage }));
const forgotPasswordPage = () => import('@/pages/auth/forgot-password-page').then((module) => ({ Component: module.ForgotPasswordPage }));
const accountDashboardPage = () => import('@/pages/account/account-dashboard-page').then((module) => ({ Component: module.AccountDashboardPage }));
const profilePage = () => import('@/pages/account/profile-page').then((module) => ({ Component: module.ProfilePage }));
const addressesPage = () => import('@/pages/account/addresses-page').then((module) => ({ Component: module.AddressesPage }));
const ordersPage = () => import('@/pages/account/orders-page').then((module) => ({ Component: module.OrdersPage }));
const orderDetailPage = () => import('@/pages/account/orders-page').then((module) => ({ Component: module.OrderDetailPage }));
const cartPage = () => import('@/pages/account/cart-page').then((module) => ({ Component: module.CartPage }));
const checkoutPage = () => import('@/pages/account/checkout-page').then((module) => ({ Component: module.CheckoutPage }));
const paymentPage = () => import('@/pages/account/checkout-page').then((module) => ({ Component: module.PaymentPage }));
const paymentSuccessPage = () => import('@/pages/account/checkout-page').then((module) => ({ Component: module.PaymentSuccessPage }));
const paymentFailurePage = () => import('@/pages/account/checkout-page').then((module) => ({ Component: module.PaymentFailurePage }));
const wishlistPage = () => import('@/pages/account/wishlist-page').then((module) => ({ Component: module.WishlistPage }));
const notificationsPage = () => import('@/pages/account/notifications-page').then((module) => ({ Component: module.NotificationsPage }));
const sellerRegisterPage = () => import('@/pages/seller/seller-register-page').then((module) => ({ Component: module.SellerRegisterPage }));
const sellerDashboardPage = () => import('@/pages/seller/seller-dashboard-page').then((module) => ({ Component: module.SellerDashboardPage }));
const sellerProfilePage = () => import('@/pages/seller/seller-profile-page').then((module) => ({ Component: module.SellerProfilePage }));
const sellerProductsPage = () => import('@/pages/seller/seller-products-page').then((module) => ({ Component: module.SellerProductsPage }));
const sellerProductFormPage = () => import('@/pages/seller/seller-products-page').then((module) => ({ Component: module.SellerProductFormPage }));
const sellerOrdersPage = () => import('@/pages/seller/seller-orders-page').then((module) => ({ Component: module.SellerOrdersPage }));
const sellerNotificationsPage = () => import('@/pages/seller/seller-notifications-page').then((module) => ({ Component: module.SellerNotificationsPage }));
const adminDashboardPage = () => import('@/pages/admin/admin-dashboard-page').then((module) => ({ Component: module.AdminDashboardPage }));
const adminSellersPage = () => import('@/pages/admin/admin-sellers-page').then((module) => ({ Component: module.AdminSellersPage }));
const adminProductsPage = () => import('@/pages/admin/admin-products-page').then((module) => ({ Component: module.AdminProductsPage }));
const adminUsersPage = () => import('@/pages/admin/admin-users-page').then((module) => ({ Component: module.AdminUsersPage }));
const adminBannersPage = () => import('@/pages/admin/admin-banners-page').then((module) => ({ Component: module.AdminBannersPage }));
const adminCouponsPage = () => import('@/pages/admin/admin-coupons-page').then((module) => ({ Component: module.AdminCouponsPage }));
const adminNotificationsPage = () => import('@/pages/admin/admin-notifications-page').then((module) => ({ Component: module.AdminNotificationsPage }));

function LoginAlias({ role }: { role: 'SELLER' | 'ADMIN' }) {
  const location = useLocation();
  const forwardedState = location.state && typeof location.state === 'object' && !Array.isArray(location.state)
    ? location.state
    : {};
  return <Navigate to="/login" replace state={{ ...forwardedState, loginRole: role }} />;
}

function SellerLoginAlias() {
  return <LoginAlias role="SELLER"/>;
}

function AdminLoginAlias() {
  return <LoginAlias role="ADMIN"/>;
}

export const router = createBrowserRouter([
  {
    path: '/', Component: PublicLayout, errorElement: <RouteErrorView />,
    children: [
      { index: true, handle: { title: 'Home' }, HydrateFallback: LoadingState, lazy: homePage },
      { path: 'about', handle: { title: 'About Us' }, HydrateFallback: LoadingState, lazy: aboutPage },
      { path: 'contact', handle: { title: 'Contact Us' }, HydrateFallback: LoadingState, lazy: contactPage },
      { path: 'faq', handle: { title: 'Frequently Asked Questions' }, HydrateFallback: LoadingState, lazy: faqPage },
      { path: 'privacy-policy', handle: { title: 'Privacy Policy' }, HydrateFallback: LoadingState, lazy: privacyPolicyPage },
      { path: 'terms-and-conditions', handle: { title: 'Terms & Conditions' }, HydrateFallback: LoadingState, lazy: termsAndConditionsPage },
      { path: 'products', handle: { title: 'Products' }, HydrateFallback: LoadingState, lazy: productListingPage },
      { path: 'product/:slug', handle: { title: 'Product' }, HydrateFallback: LoadingState, lazy: productDetailPage },
      { path: 'login', handle: { title: 'Sign in' }, HydrateFallback: LoadingState, lazy: loginPage },
      { path: 'register', handle: { title: 'Create account' }, HydrateFallback: LoadingState, lazy: registerPage },
      { path: 'verify-email', handle: { title: 'Verify email' }, HydrateFallback: LoadingState, lazy: verifyEmailPage },
      { path: 'forgot-password', handle: { title: 'Reset password' }, HydrateFallback: LoadingState, lazy: forgotPasswordPage },
    ],
  },
  {
    element: <ProtectedRoute allowedRoles={['USER']} />,
    children: [{ Component: UserLayout, errorElement: <RouteErrorView />, children: [
      { path: 'account', handle: { title: 'Account' }, HydrateFallback: LoadingState, lazy: accountDashboardPage },
      { path: 'account/profile', handle: { title: 'Profile' }, HydrateFallback: LoadingState, lazy: profilePage },
      { path: 'account/addresses', handle: { title: 'Addresses' }, HydrateFallback: LoadingState, lazy: addressesPage },
      { path: 'wishlist', handle: { title: 'Wishlist' }, HydrateFallback: LoadingState, lazy: wishlistPage },
      { path: 'notifications', handle: { title: 'Notifications' }, HydrateFallback: LoadingState, lazy: notificationsPage },
      { path: 'cart', handle: { title: 'Cart' }, HydrateFallback: LoadingState, lazy: cartPage },
      { path: 'checkout', handle: { title: 'Checkout' }, HydrateFallback: LoadingState, lazy: checkoutPage },
      { path: 'checkout/payment/:orderId', handle: { title: 'Payment' }, HydrateFallback: LoadingState, lazy: paymentPage },
      { path: 'checkout/success/:orderId', handle: { title: 'Order confirmed' }, HydrateFallback: LoadingState, lazy: paymentSuccessPage },
      { path: 'checkout/failure/:orderId', handle: { title: 'Payment failed' }, HydrateFallback: LoadingState, lazy: paymentFailurePage },
      { path: 'orders', handle: { title: 'Orders' }, HydrateFallback: LoadingState, lazy: ordersPage },
      { path: 'orders/:orderId', handle: { title: 'Order details' }, HydrateFallback: LoadingState, lazy: orderDetailPage },
    ] }],
  },
  {
    path: 'seller', errorElement: <RouteErrorView />,
    children: [
      { path: 'login', handle: { title: 'Sign in' }, Component: SellerLoginAlias },
      { path: 'register', Component: AuthLayout, children: [{ index: true, handle: { title: 'Seller registration' }, HydrateFallback: LoadingState, lazy: sellerRegisterPage }] },
      { element: <ProtectedRoute allowedRoles={['SELLER']} />, children: [{ Component: SellerLayout, children: [
        { path: 'dashboard', handle: { title: 'Seller dashboard' }, HydrateFallback: LoadingState, lazy: sellerDashboardPage },
        { path: 'profile', handle: { title: 'Seller profile' }, HydrateFallback: LoadingState, lazy: sellerProfilePage },
        { path: 'products', handle: { title: 'Seller products' }, HydrateFallback: LoadingState, lazy: sellerProductsPage },
        { path: 'products/new', handle: { title: 'Add product' }, HydrateFallback: LoadingState, lazy: sellerProductFormPage },
        { path: 'products/:productId/edit', handle: { title: 'Edit product' }, HydrateFallback: LoadingState, lazy: sellerProductFormPage },
        { path: 'orders', handle: { title: 'Seller orders' }, HydrateFallback: LoadingState, lazy: sellerOrdersPage },
        { path: 'notifications', handle: { title: 'Seller notifications' }, HydrateFallback: LoadingState, lazy: sellerNotificationsPage },
      ] }] },
    ],
  },
  {
    path: 'admin', errorElement: <RouteErrorView />,
    children: [
      { path: 'login', handle: { title: 'Sign in' }, Component: AdminLoginAlias },
      { element: <ProtectedRoute allowedRoles={['ADMIN']} />, children: [{ Component: AdminLayout, children: [
        { path: 'dashboard', handle: { title: 'Admin dashboard' }, HydrateFallback: LoadingState, lazy: adminDashboardPage },
        { path: 'sellers', handle: { title: 'Seller management' }, HydrateFallback: LoadingState, lazy: adminSellersPage },
        { path: 'products', handle: { title: 'Product moderation' }, HydrateFallback: LoadingState, lazy: adminProductsPage },
        { path: 'users', handle: { title: 'User management' }, HydrateFallback: LoadingState, lazy: adminUsersPage },
        { path: 'banners', handle: { title: 'Banner management' }, HydrateFallback: LoadingState, lazy: adminBannersPage },
        { path: 'coupons', handle: { title: 'Coupon management' }, HydrateFallback: LoadingState, lazy: adminCouponsPage },
        { path: 'notifications', handle: { title: 'Admin notifications' }, HydrateFallback: LoadingState, lazy: adminNotificationsPage },
      ] }] },
    ],
  },
  { path: '*', handle: { title: 'Not found' }, HydrateFallback: LoadingState, lazy: () => import('./placeholders/not-found'), errorElement: <RouteErrorView /> },
]);
