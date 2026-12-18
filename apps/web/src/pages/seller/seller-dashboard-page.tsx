import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Package, Plus, ShoppingBag, Timer, TrendingUp } from 'lucide-react';
import { useGetSellerOrdersQuery, useGetSellerSummaryQuery } from '@/features/seller/seller.api';
import { AccountSkeleton, AccountState } from '@/components/account/account-ui';
import { Pill } from '@/components/ui/storefront';
import { CloudinaryImage } from '@/components/cloudinary-image';

const cash = (amount: number, currency: string) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency,
  maximumFractionDigits: 0,
}).format(amount / 100);

const orderDate = (date: string) => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
}).format(new Date(date));

export function SellerDashboardPage() {
  const { data, isLoading, isError, refetch } = useGetSellerSummaryQuery();
  const recentOrders = useGetSellerOrdersQuery({ page: 1, limit: 5 });

  if (isLoading) return <AccountSkeleton />;
  if (isError || !data) {
    return <AccountState error title="Dashboard unavailable" message="We couldn’t load your shop summary." retry={refetch} />;
  }

  const summary = data.data;
  const stats = [
    { label: 'Total products', value: summary.products.totalProducts, detail: 'Across your catalog', icon: Package },
    { label: 'Active products', value: summary.products.activeProducts, detail: 'Live in the marketplace', icon: BarChart3 },
    { label: 'Pending approval', value: summary.products.pendingProducts, detail: 'Awaiting review', icon: Timer },
    { label: 'Orders count', value: summary.ordersCount, detail: 'Orders with your products', icon: ShoppingBag },
  ] as const;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-border/70 border-l-4 border-l-primary bg-card px-5 py-5 shadow-sm sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-primary">TrendFusion <span className="mx-1.5 text-border">/</span> Seller workspace</p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">Welcome to your shop.</h1>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted-foreground">
              Your products, orders and sales at a glance. Pick up where your business is moving.
            </p>
          </div>
          <Link
            to="/seller/products/new"
            className="inline-flex min-h-10 w-fit shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus size={16} aria-hidden="true" />
            Add a product
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section aria-label="Shop performance" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon }) => (
          <article key={label} className="group rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition hover:border-accent/50 hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-primary">
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="mt-1 h-2 w-2 rounded-full bg-accent/70 transition group-hover:bg-accent" aria-hidden="true" />
            </div>
            <p className="mt-3 text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{detail}</p>
          </article>
        ))}
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(19rem,.85fr)]">
        <section aria-labelledby="seller-analytics-title" className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
          <div className="flex flex-col gap-3 border-b px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                <TrendingUp size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[.18em] text-primary">Sales performance</p>
                <h2 id="seller-analytics-title" className="mt-0.5 text-xl font-semibold tracking-tight">Sales analytics</h2>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays size={14} aria-hidden="true" />
              Lifetime and last 30 days
            </span>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Chart legend">
              <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />Lifetime</span>
              <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />Last 30 days</span>
            </div>

            {summary.revenue.byCurrency.length > 0 ? (
              <div className="space-y-5" role="img" aria-label="Paid item sales comparison by currency for lifetime and the last 30 days">
                {summary.revenue.byCurrency.map((row) => {
                  const maxAmount = Math.max(row.lifetimePaidItemSalesMinorUnits, row.last30DaysPaidItemSalesMinorUnits, 1);
                  const lifetimeWidth = Math.max(0, row.lifetimePaidItemSalesMinorUnits) / maxAmount * 100;
                  const recentWidth = Math.max(0, row.last30DaysPaidItemSalesMinorUnits) / maxAmount * 100;

                  return (
                    <div key={row.currency} className="rounded-2xl bg-secondary/45 p-4 sm:p-5">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold">{row.currency} <span className="font-normal text-muted-foreground">paid sales</span></p>
                        <p className="text-xs text-muted-foreground">Relative to the higher total</p>
                      </div>
                      <div className="space-y-4">
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                            <span className="text-muted-foreground">Lifetime</span>
                            <span className="font-semibold tabular-nums">{cash(row.lifetimePaidItemSalesMinorUnits, row.currency)}</span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-background">
                            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${lifetimeWidth}%` }} />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                            <span className="text-muted-foreground">Last 30 days</span>
                            <span className="font-semibold tabular-nums">{cash(row.last30DaysPaidItemSalesMinorUnits, row.currency)}</span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-background">
                            <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${recentWidth}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed px-5 py-8 text-center">
                <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-secondary text-primary">
                  <TrendingUp size={19} aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-semibold">Your sales analytics will show here</p>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                  Revenue appears after paid orders are completed.
                </p>
              </div>
            )}
          </div>
        </section>

        <div className="space-y-5">
          <section aria-labelledby="seller-recent-orders-title" className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b px-5 py-5 sm:px-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[.18em] text-primary">Fulfillment</p>
                <h2 id="seller-recent-orders-title" className="mt-0.5 text-xl font-semibold tracking-tight">Recent orders</h2>
              </div>
              <Link to="/seller/orders" className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold text-primary transition hover:bg-secondary">
                All orders <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="p-4 sm:p-5">
              {recentOrders.isLoading ? (
                <div className="space-y-3" aria-label="Loading recent orders" aria-busy="true">
                  {[0, 1, 2].map((row) => <div key={row} className="h-[4.5rem] animate-pulse rounded-2xl bg-secondary/70" />)}
                </div>
              ) : recentOrders.isError || !recentOrders.data ? (
                <AccountState error title="Recent orders unavailable" message="Could not load your latest orders." retry={recentOrders.refetch} />
              ) : recentOrders.data.data.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed px-4 py-8 text-center">
                  <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-secondary text-primary">
                    <ShoppingBag size={19} aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-sm font-semibold">No recent orders</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Eligible orders containing your products will appear here.</p>
                </div>
              ) : (
                <div className="divide-y">
                  {recentOrders.data.data.items.map((order) => {
                    const firstItem = order.items[0];
                    return (
                      <article key={order.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 sm:gap-4">
                        {firstItem?.imageUrl ? (
                          <CloudinaryImage src={firstItem.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-secondary object-cover sm:h-14 sm:w-14" />
                        ) : (
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary sm:h-14 sm:w-14">
                            <Package size={18} aria-hidden="true" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="text-sm font-semibold">{order.orderNumber}</p>
                            <Pill>{order.status}</Pill>
                          </div>
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {firstItem?.productName || 'Order items'}{order.items.length > 1 ? ` · +${order.items.length - 1} more` : ''}
                          </p>
                          <p className="mt-1 text-[11px] text-muted-foreground">{orderDate(order.createdAt)}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="seller-quick-actions" className="space-y-3">
            <div className="px-1">
              <p className="text-[11px] font-bold uppercase tracking-[.18em] text-primary">Keep things moving</p>
              <h2 id="seller-quick-actions" className="mt-1 text-lg font-semibold tracking-tight">Quick actions</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <Link
                to="/seller/products/new"
                className="group flex min-h-20 items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition hover:border-accent/50 hover:shadow-md"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                    <Package size={18} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">Add a product</span>
                    <span className="mt-1 block text-xs text-muted-foreground">Grow your shop catalog</span>
                  </span>
                </span>
                <ArrowRight size={18} className="shrink-0 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" aria-hidden="true" />
              </Link>
              <Link
                to="/seller/orders"
                className="group flex min-h-20 items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition hover:border-accent/50 hover:shadow-md"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                    <ShoppingBag size={18} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">View seller orders</span>
                    <span className="mt-1 block text-xs text-muted-foreground">Review and fulfill orders</span>
                  </span>
                </span>
                <ArrowRight size={18} className="shrink-0 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
