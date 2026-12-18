import { ArrowRight, Heart, MapPin, Package, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router';
import { useGetCurrentUserQuery } from '@/features/auth/auth.api';
import { AccountSkeleton, AccountState } from '@/components/account/account-ui';

const summaryCards = [
  { title: 'Orders', detail: 'View and track your purchases', to: '/orders', icon: Package },
  { title: 'Wishlist', detail: 'Return to your saved styles', to: '/wishlist', icon: Heart },
  { title: 'Cart', detail: 'Review items ready to shop', to: '/cart', icon: ShoppingBag },
  { title: 'Addresses', detail: 'Manage your delivery details', to: '/account/addresses', icon: MapPin },
];

export function AccountDashboardPage() {
  const user = useGetCurrentUserQuery();

  if (user.isLoading) return <AccountSkeleton/>;
  if (user.isError || !user.data?.data.user) {
    return <AccountState error title="Account details unavailable" message="We couldn’t load your account. Please sign in again." retry={user.refetch}/>;
  }

  const profile = user.data.data.user;

  return (
    <div className="space-y-5">
      <header className="border-b border-border/70 pb-4">
        <p className="text-[10px] font-bold uppercase tracking-[.2em] text-primary">Overview</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Hello, {profile.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Welcome back to TrendFusion.</p>
      </header>

      <section aria-label="Account shortcuts" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(({ title, detail, to, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group relative flex min-h-32 items-center gap-3 overflow-hidden rounded-lg border border-border bg-card p-4 text-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
              <Icon size={20} aria-hidden="true"/>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold tracking-tight">{title}</span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">{detail}</span>
            </span>
            <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"/>
          </Link>
        ))}
      </section>
    </div>
  );
}
