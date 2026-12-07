import {
  Bell,
  Home,
  Info,
  LogOut,
  Moon,
  Package,
  Shield,
  Store,
  Sun,
  User,
  X,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import React, { useCallback, useEffect, useState } from 'react';
import { CheckoutModal } from './components/CheckoutModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AdminDashboardView } from './pages/AdminDashboardView';
import { CustomerDashboardView } from './pages/CustomerDashboardView';
import { HomeView } from './pages/HomeView';
import { InfoPagesView } from './pages/InfoPagesView';
import { ProductDetailView } from './pages/ProductDetailView';
import { StoreView } from './pages/StoreView';
import {
  AppView,
  CustomerOrder,
  InfoTab,
  PublicProduct,
  StoreSettings,
} from './types/store';

function StoreShell() {
  const {
    firebaseUser,
    dbUser,
    notifications,
    authBusy,
    authError,
    clearAuthError,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    apiFetch,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [view, setView] = useState<AppView>('home');
  const [infoTab, setInfoTab] = useState<InfoTab>('about');
  const [storeQuery, setStoreQuery] = useState('');
  const [storeCategory, setStoreCategory] = useState('All');

  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [customerOrders, setCustomerOrders] = useState<CustomerOrder[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<PublicProduct | null>(null);
  const [checkoutProduct, setCheckoutProduct] = useState<PublicProduct | null>(null);
  const [resumeOrder, setResumeOrder] = useState<CustomerOrder | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loadingStore, setLoadingStore] = useState(true);
  const [adminTabTrigger, setAdminTabTrigger] = useState(0);

  const openAdminOrders = () => {
    setAdminTabTrigger((n) => n + 1);
    setView('admin');
  };

  const loadCustomerOrders = useCallback(async () => {
    if (!firebaseUser) {
      setCustomerOrders([]);
      return;
    }
    try {
      const res = await apiFetch('/api/orders/mine');
      if (res.ok) {
        const data = await res.json();
        setCustomerOrders(data.orders ?? []);
      }
    } catch {
      // Ignore background order fetch error
    }
  }, [firebaseUser, apiFetch]);

  const loadPublicStore = useCallback(async () => {
    try {
      const res = await fetch('/api/store/public');
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings ?? null);
        setProducts(data.products ?? []);
      }
    } catch (err) {
      console.error('Failed to load store:', err);
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    loadPublicStore();
  }, [loadPublicStore]);

  useEffect(() => {
    loadCustomerOrders();
  }, [loadCustomerOrders, view]);

  const approvedOrders = customerOrders.filter((o) => o.status === 'approved');

  const unreadCount = notifications.filter((n) => !n.isRead && n.userId !== null).length;

  const handleBrowseStore = (initialQuery = '', initialCategory = 'All') => {
    setStoreQuery(initialQuery);
    setStoreCategory(initialCategory);
    setView('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewDetails = (product: PublicProduct) => {
    setSelectedProduct(product);
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBuyNow = (product: PublicProduct) => {
    setResumeOrder(null);
    setCheckoutProduct(product);
  };

  const handleResumeCheckout = (order: CustomerOrder) => {
    const matched = products.find((p) => p.id === order.productId) || null;
    setCheckoutProduct(matched);
    setResumeOrder(order);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100 pb-20 md:pb-0 transition-colors duration-200">
        {/* Top Navigation Bar — 3-Zone Contract */}
        <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#09090B]/90 backdrop-blur-md border-b border-zinc-200 dark:border-white/[0.08]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
            {/* Zone 1: Brand Wordmark */}
            <button
              type="button"
              onClick={() => setView('home')}
              className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-lg"
            >
              <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-700 to-orange-600 flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4 text-white" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
                FF Panel Store
              </span>
            </button>

            {/* Zone 2: Desktop Single-Line Navigation Links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-400">
              <button
                type="button"
                onClick={() => setView('home')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
                  view === 'home' ? 'text-orange-600 dark:text-orange-400 font-semibold' : ''
                }`}
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => handleBrowseStore('', 'All')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
                  view === 'store' || view === 'product'
                    ? 'text-orange-600 dark:text-orange-400 font-semibold'
                    : ''
                }`}
              >
                Store
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={openAdminOrders}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
                    view === 'admin' ? 'text-orange-600 dark:text-orange-400 font-semibold' : ''
                  }`}
                >
                  Orders
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setInfoTab('about');
                  setView('info');
                }}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
                  view === 'info' ? 'text-orange-600 dark:text-orange-400 font-semibold' : ''
                }`}
              >
                Policies
              </button>
              <button
                type="button"
                onClick={() => setView('admin')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
                  view === 'admin' ? 'text-orange-600 dark:text-orange-400 font-semibold' : ''
                }`}
              >
                Admin
              </button>
            </nav>

            {/* Zone 3: Theme Switch + Notifications + Primary Action */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-orange-400" />
                ) : (
                  <Moon className="w-4 h-4 text-zinc-700" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="Open notifications"
                className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-orange-500" />
                )}
              </button>

              {firebaseUser ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setView(isAdmin ? 'admin' : 'dashboard')}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0 max-w-[150px] truncate"
                  >
                    {dbUser?.displayName || firebaseUser.email?.split('@')[0] || 'Account'}
                  </button>
                  <button
                    type="button"
                    onClick={() => signOutUser()}
                    aria-label="Sign out"
                    className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.08] text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => signInWithGoogle()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-all"
                >
                  {authBusy ? 'Signing In...' : 'Sign In'}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
          {authError && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 flex items-center justify-between gap-3 text-xs sm:text-sm text-red-800 dark:text-red-200">
              <span>{authError}</span>
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="Dismiss sign-in notice"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-red-100 dark:hover:bg-white/[0.08] text-red-700 dark:text-red-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {loadingStore ? (
            <div className="py-20 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Loading FF Panel Store...
            </div>
          ) : (
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {view === 'home' && (
                <HomeView
                  settings={settings}
                  products={products}
                  approvedOrders={approvedOrders}
                  onBrowseStore={handleBrowseStore}
                  onViewDetails={handleViewDetails}
                  onBuyNow={handleBuyNow}
                  onOpenAccount={() => setView('dashboard')}
                />
              )}

              {view === 'store' && (
                <StoreView
                  products={products}
                  initialQuery={storeQuery}
                  initialCategory={storeCategory}
                  onViewDetails={handleViewDetails}
                  onBuyNow={handleBuyNow}
                />
              )}

              {view === 'product' && selectedProduct && (
                <ProductDetailView
                  product={selectedProduct}
                  settings={settings}
                  onBack={() => setView('store')}
                  onBuyNow={handleBuyNow}
                />
              )}

              {view === 'dashboard' && (
                <CustomerDashboardView
                  settings={settings}
                  onBrowseStore={() => handleBrowseStore('', 'All')}
                  onResumeCheckout={handleResumeCheckout}
                />
              )}

              {view === 'admin' && (
                <AdminDashboardView
                  onStoreDataChanged={() => {
                    loadPublicStore();
                    loadCustomerOrders();
                  }}
                  ordersNavTrigger={adminTabTrigger}
                />
              )}

              {view === 'info' && (
                <InfoPagesView
                  activeTab={infoTab}
                  onChangeTab={setInfoTab}
                  settings={settings}
                />
              )}
            </motion.div>
          )}
        </main>

        {/* Clean Footer */}
        <footer className="border-t border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0B0B0E] mt-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="space-y-1">
              <p className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-200">
                FF Panel Store
              </p>
              <p>
                Authorized tournament management panels, guild operations tools, and player analytics utilities.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {(
                [
                  { id: 'about', label: 'About Us' },
                  { id: 'contact', label: 'Contact' },
                  { id: 'privacy', label: 'Privacy Policy' },
                  { id: 'terms', label: 'Terms' },
                  { id: 'refund', label: 'Refund Policy' },
                ] as const
              ).map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    setInfoTab(link.id);
                    setView('info');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>
        </footer>

        {/* Android-First Fixed Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0D0D11]/95 backdrop-blur-md border-t border-zinc-200 dark:border-white/[0.1] pb-safe"
        >
          <div className={`grid ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'} h-14 items-center`}>
            <button
              type="button"
              onClick={() => setView('home')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                view === 'home'
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Home className="w-5 h-5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => handleBrowseStore('', 'All')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                view === 'store' || view === 'product'
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Store className="w-5 h-5" />
              <span>Store</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={openAdminOrders}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  view === 'admin'
                    ? 'text-orange-600 dark:text-orange-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Package className="w-5 h-5" />
                <span>Orders</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setView('admin')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                view === 'admin'
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <User className="w-5 h-5" />
              <span>Admin</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInfoTab('about');
                setView('info');
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                view === 'info'
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Info className="w-5 h-5" />
              <span>Info</span>
            </button>
          </div>
        </nav>

        {/* Checkout Sheet / Modal */}
        {(checkoutProduct || resumeOrder) && (
          <CheckoutModal
            product={checkoutProduct}
            settings={settings}
            existingOrder={resumeOrder}
            onClose={() => {
              setCheckoutProduct(null);
              setResumeOrder(null);
            }}
            onOrderUpdated={() => {
              loadCustomerOrders();
            }}
            onGoToOrders={() => setView('dashboard')}
          />
        )}

        {/* Notifications Drawer */}
        <NotificationsDrawer
          open={notifOpen}
          onClose={() => setNotifOpen(false)}
          notifications={notifications}
        />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <StoreShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
