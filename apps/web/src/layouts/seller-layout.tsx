import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { ArrowUpRight, BarChart3, Bell, CircleUserRound, LogOut, Package, ShoppingBag, Store } from 'lucide-react';
import { toast } from 'sonner';
import { useLogoutMutation } from '@/features/auth/auth.api';
import { useGetSellerNotificationsQuery } from '@/features/seller/seller.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { BrandName } from '@/components/brand-name';

const links = [
  { to: '/seller/dashboard', label: 'Overview', icon: BarChart3, end: true },
  { to: '/seller/products', label: 'Products', icon: Package },
  { to: '/seller/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/seller/profile', label: 'Shop profile', icon: CircleUserRound },
  { to: '/seller/notifications', label: 'Notifications', icon: Bell },
];

export function SellerLayout() {
  const [logout, { isLoading }] = useLogoutMutation();
  const navigate = useNavigate();
  const { data: notificationData } = useGetSellerNotificationsQuery(
    { page: 1, limit: 1, status: 'unread' },
    { pollingInterval: 30000, refetchOnFocus: true, refetchOnReconnect: true, refetchOnMountOrArgChange: true },
  );
  const unreadCount = notificationData?.data.unreadCount ?? 0;

  const signOut = async () => {
    try {
      await logout().unwrap();
      navigate('/', { replace: true });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-card/95 backdrop-blur">
        <div className="mx-auto flex min-h-[4.5rem] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/seller/dashboard" className="flex min-w-0 items-center gap-2.5 sm:gap-3" aria-label="TrendFusion seller dashboard">
            <BrandName size="md" />
            <span className="hidden rounded-full bg-primary px-3 py-1 text-[10px] font-bold uppercase tracking-[.14em] text-primary-foreground min-[375px]:inline-flex sm:text-[11px]">
              Seller
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              to="/"
              aria-label="Open marketplace"
              title="Marketplace"
              className="inline-flex min-h-10 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-secondary hover:text-primary sm:px-3 sm:text-sm"
            >
              <Store size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Marketplace</span>
              <ArrowUpRight size={14} className="hidden sm:inline" aria-hidden="true" />
            </Link>
            <button
              disabled={isLoading}
              onClick={signOut}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-xs font-semibold transition hover:border-primary/30 hover:bg-secondary disabled:opacity-60 sm:px-4 sm:text-sm"
            >
              <LogOut size={15} aria-hidden="true" />
              <span className="hidden sm:inline">{isLoading ? 'Signing out…' : 'Sign out'}</span>
              <span className="sm:hidden">{isLoading ? 'Wait…' : 'Exit'}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[228px_minmax(0,1fr)] lg:gap-7 lg:px-8">
        <nav
          aria-label="Seller navigation"
          className="min-w-0 rounded-xl border border-border bg-card p-2 lg:sticky lg:top-24 lg:h-fit lg:p-3"
        >
          <div className="hidden px-3 pb-3 pt-2 lg:block">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-muted-foreground">Workspace</p>
            <p className="mt-1 text-xs text-muted-foreground">Manage your shop</p>
          </div>
          <div className="flex gap-1.5 overflow-x-auto lg:flex-col lg:overflow-visible">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                aria-label={to === '/seller/notifications' && unreadCount ? `Notifications, ${unreadCount} unread` : label}
                className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${
                  isActive
                    ? 'bg-secondary text-foreground shadow-[inset_3px_0_0_var(--accent)]'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <span className="relative inline-flex"><Icon size={17} aria-hidden="true" />{to === '/seller/notifications' && unreadCount > 0 && <span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-4 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}</span>
                {label}
              </NavLink>
            ))}
          </div>
        </nav>

        <main className="min-w-0 py-0.5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
