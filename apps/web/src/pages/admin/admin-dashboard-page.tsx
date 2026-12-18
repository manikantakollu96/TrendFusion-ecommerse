import{BarChart3,Boxes,ClipboardList,Store,Users}from'lucide-react';import{useGetAnalyticsQuery,useGetAdminOrdersQuery}from'@/features/admin/admin.api';import{AccountPanel,AccountSkeleton,AccountState}from'@/components/account/account-ui';
const money=(n:number,c:string)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:c,maximumFractionDigits:0}).format(n/100);function Bars({title,rows}:{title:string;rows:Array<{label:string;value:number;color?:string}>}){const max=Math.max(1,...rows.map(r=>r.value));return <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"><h2 className="text-sm font-semibold tracking-tight">{title}</h2><div className="mt-4 space-y-4">{rows.map(r=><div key={r.label}><div className="mb-1.5 flex justify-between text-xs"><span className="text-muted-foreground">{r.label}</span><b className="tabular-nums">{r.value.toLocaleString()}</b></div><div className="h-2 overflow-hidden rounded-full bg-secondary"><div className={`h-full rounded-full ${r.color||'bg-primary'}`} style={{width:`${Math.max(r.value?3:0,(r.value/max)*100)}%`}}/></div></div>)}</div></section>}
export function AdminDashboardPage() {
  const { data, isLoading, isError, refetch } = useGetAnalyticsQuery();
  const pending = useGetAdminOrdersQuery({ page: 1, limit: 1, status: 'PENDING' });
  const confirmed = useGetAdminOrdersQuery({ page: 1, limit: 1, status: 'CONFIRMED' });
  const processing = useGetAdminOrdersQuery({ page: 1, limit: 1, status: 'PROCESSING' });
  const packed = useGetAdminOrdersQuery({ page: 1, limit: 1, status: 'PACKED' });
  const shipped = useGetAdminOrdersQuery({ page: 1, limit: 1, status: 'SHIPPED' });
  const outForDelivery = useGetAdminOrdersQuery({ page: 1, limit: 1, status: 'OUT_FOR_DELIVERY' });
  const delivered = useGetAdminOrdersQuery({ page: 1, limit: 1, status: 'DELIVERED' });
  const cancelled = useGetAdminOrdersQuery({ page: 1, limit: 1, status: 'CANCELLED' });

  if (isLoading) return <AccountSkeleton />;
  if (isError || !data) {
    return <AccountState error title="Analytics unavailable" message="Could not load marketplace analytics." retry={refetch} />;
  }

  const analytics = data.data;
  const cards = [
    ['Total users', analytics.users.total, Users],
    ['Total sellers', analytics.sellers.total, Store],
    ['Pending sellers', analytics.sellers.pending, Store],
    ['Approved sellers', analytics.sellers.approved, Store],
    ['Total products', analytics.products.total, Boxes],
    ['Pending products', analytics.products.pending, Boxes],
    ['Approved products', analytics.products.approved, Boxes],
    ['Total orders', analytics.totalOrders, ClipboardList],
  ] as const;
  const orderStats = [
    { label: 'Pending', value: pending.data?.data.pagination.total || 0, color: 'bg-accent' },
    { label: 'Confirmed', value: confirmed.data?.data.pagination.total || 0, color: 'bg-primary' },
    { label: 'Processing', value: processing.data?.data.pagination.total || 0, color: 'bg-secondary-foreground' },
    { label: 'Packed', value: packed.data?.data.pagination.total || 0, color: 'bg-accent' },
    { label: 'Shipped', value: shipped.data?.data.pagination.total || 0, color: 'bg-primary-hover' },
    { label: 'Out for delivery', value: outForDelivery.data?.data.pagination.total || 0, color: 'bg-primary' },
    { label: 'Delivered', value: delivered.data?.data.pagination.total || 0, color: 'bg-success' },
    { label: 'Cancelled', value: cancelled.data?.data.pagination.total || 0, color: 'bg-destructive' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-2 border-b border-border/70 pb-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-primary">Marketplace overview</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Admin dashboard</h1>
        </div>
        <p className="text-xs text-muted-foreground">Analytics snapshot · {new Date(analytics.asOf).toLocaleString()}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(([title, value, Icon]) => (
          <article key={title} className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition hover:border-accent/50 sm:p-5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-primary"><Icon size={17} /></span>
            <p className="mt-3 text-xs font-medium text-muted-foreground">{title}</p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{value.toLocaleString()}</p>
          </article>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Bars title="Users overview" rows={[{ label: 'Active', value: analytics.users.active, color: 'bg-success' }, { label: 'Disabled', value: analytics.users.disabled, color: 'bg-destructive' }]} />
        <Bars title="Products overview" rows={[{ label: 'Approved', value: analytics.products.approved, color: 'bg-success' }, { label: 'Pending', value: analytics.products.pending, color: 'bg-accent' }, { label: 'Rejected', value: analytics.products.rejected, color: 'bg-destructive' }]} />
        <Bars title="Orders overview" rows={orderStats} />
      </div>
      <AccountPanel title="Revenue summary" eyebrow="Analytics endpoint snapshot">
        <div className="grid gap-3 sm:grid-cols-2">
          {analytics.revenue.byCurrency.map((row) => (
            <article key={row.currency} className="rounded-2xl border border-border/60 bg-background p-4">
              <p className="text-xs text-muted-foreground">Gross paid · lifetime · {row.currency}</p>
              <p className="mt-1 text-xl font-semibold">{money(row.lifetimeGrossPaidMinorUnits, row.currency)}</p>
              <p className="mt-3 text-xs text-muted-foreground">
                Last 30 days: {money(row.last30DaysGrossPaidMinorUnits, row.currency)} · {row.paidOrders} paid orders
              </p>
            </article>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">{analytics.revenue.basis}</p>
      </AccountPanel>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <BarChart3 size={15} />
        Orders are counted from the existing admin order listing; other charts use analytics status aggregates. These are not time-series charts.
      </div>
    </div>
  );
}
