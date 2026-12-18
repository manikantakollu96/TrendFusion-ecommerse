import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { BarChart3, Bell, Image, LogOut, PackageCheck, Percent, Store, Users } from 'lucide-react';
import { useLogoutMutation } from '@/features/auth/auth.api';
import { useGetAdminNotificationsQuery } from '@/features/admin/admin.api';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/api-error-message';
import { BrandName } from '@/components/brand-name';

export function AdminLayout() {
  const [logout, { isLoading }] = useLogoutMutation();
  const navigate = useNavigate();
  const { data: notificationData } = useGetAdminNotificationsQuery(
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
  const links = [
    { to: '/admin/dashboard', label: 'Overview', icon: BarChart3, end: true },
    { to: '/admin/sellers', label: 'Sellers', icon: Store },
    { to: '/admin/products', label: 'Products', icon: PackageCheck },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/banners', label: 'Banners', icon: Image },
    { to: '/admin/coupons', label: 'Coupons', icon: Percent },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-card/95 backdrop-blur">
        <div className="mx-auto flex min-h-[4.5rem] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/admin/dashboard" className="flex items-center gap-3" aria-label="TrendFusion admin dashboard">
            <BrandName size="md" />
            <span className="rounded-full bg-primary px-3 py-1 text-[11px] font-bold uppercase tracking-[.12em] text-primary-foreground">Admin</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/" className="min-h-10 content-center rounded-full px-3 text-sm font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground">Marketplace</Link>
            <button disabled={isLoading} onClick={signOut} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-4 text-xs font-semibold transition hover:border-primary/30 hover:bg-secondary disabled:opacity-60">
              <LogOut size={15} />{isLoading ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[228px_minmax(0,1fr)] lg:gap-7 lg:px-8">
        <nav aria-label="Admin navigation" className="min-w-0 rounded-xl border border-border bg-card p-2 lg:sticky lg:top-24 lg:h-fit lg:p-3">
          <p className="hidden px-3 pb-3 pt-2 text-[10px] font-bold uppercase tracking-[.2em] text-muted-foreground lg:block">Workspace</p>
          <div className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} aria-label={to === '/admin/notifications' && unreadCount ? `Notifications, ${unreadCount} unread` : label} className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${
                isActive ? 'bg-secondary text-foreground shadow-[inset_3px_0_0_var(--accent)]' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}>
                <span className="relative inline-flex"><Icon size={17} />{to === '/admin/notifications' && unreadCount > 0 && <span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-4 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}</span>{label}
              </NavLink>
            ))}
          </div>
        </nav>
        <main className="min-w-0 py-0.5"><Outlet /></main>
      </div>
    </div>
  );
}
