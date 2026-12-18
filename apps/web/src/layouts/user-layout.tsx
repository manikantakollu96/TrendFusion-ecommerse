import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { Heart, LogOut, Package, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { useLogoutMutation } from '@/features/auth/auth.api';
import { useAppSelector } from '@/app/hooks';
import { apiErrorMessage } from '@/lib/api-error-message';
import { BrandName } from '@/components/brand-name';
import { useGetCartQuery } from '@/features/account/account.api';

const links = [
  { to: '/account', label: 'Overview', icon: UserRound, end: true },
  { to: '/account/profile', label: 'Profile', icon: UserRound },
  { to: '/account/addresses', label: 'Addresses', icon: Package },
  { to: '/orders', label: 'Orders', icon: Package },
  { to: '/wishlist', label: 'Wishlist', icon: Heart },
];

export function UserLayout() {
  const user = useAppSelector((state) => state.auth.user);
  const { data: cartData } = useGetCartQuery();
  const [logout, { isLoading }] = useLogoutMutation();
  const navigate = useNavigate();
  const cartCount = cartData?.data.itemCount ?? 0;
  const signOut = async () => {
    try {
      await logout().unwrap();
      navigate('/', { replace: true });
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Unable to sign out.'));
    }
  };
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-card/95 backdrop-blur">
        <div className="mx-auto flex min-h-[4.5rem] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="TrendFusion home"><BrandName size="md" /></Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-medium text-muted-foreground sm:block">Hi, {user?.name.split(' ')[0]}</span>
            <button disabled={isLoading} onClick={signOut} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-4 text-xs font-semibold transition hover:border-primary/30 hover:bg-secondary disabled:opacity-50">
              <LogOut size={15} />{isLoading ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[228px_minmax(0,1fr)] lg:gap-7 lg:px-8">
        <nav aria-label="Customer navigation" className="min-w-0 rounded-xl border border-border bg-card p-2 lg:sticky lg:top-24 lg:h-fit lg:flex-col lg:p-3">
          <p className="hidden px-3 pb-3 pt-2 text-[10px] font-bold uppercase tracking-[.2em] text-muted-foreground lg:block">Your account</p>
          <div className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${
                isActive ? 'bg-secondary text-foreground shadow-[inset_3px_0_0_var(--accent)]' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}>
                {Icon && <Icon size={17} />}{label}
              </NavLink>
            ))}
            <NavLink to="/cart" aria-label={`Cart${cartCount ? `, ${cartCount} items` : ''}`} className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${
              isActive ? 'bg-secondary text-foreground shadow-[inset_3px_0_0_var(--accent)]' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
            }`}>
              <span className="relative inline-flex">
                <Package size={17} />
                {cartCount > 0 && <span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-bold leading-4 text-primary-foreground">{cartCount > 99 ? '99+' : cartCount}</span>}
              </span>
              Cart
            </NavLink>
          </div>
        </nav>
        <main className="min-w-0 py-0.5"><Outlet /></main>
      </div>
    </div>
  );
}
