import { Tag } from 'lucide-react';
import { useGetAvailableCouponsQuery, type AvailableCoupon } from '@/features/account/account.api';

const money = (minor: number, currency: string) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency,
  maximumFractionDigits: 2,
}).format(minor / 100);

function discountLabel(coupon: AvailableCoupon) {
  return coupon.discountType === 'percent'
    ? `${coupon.discountValue % 100 === 0 ? coupon.discountValue / 100 : (coupon.discountValue / 100).toFixed(2)}% OFF`
    : `${money(coupon.discountValue, coupon.currency)} OFF`;
}

export function AvailableCoupons({ onApply, applying = false }: { onApply: (code: string) => void; applying?: boolean }) {
  const { data, isLoading, isError, refetch } = useGetAvailableCouponsQuery();
  const coupons = data?.data.items || [];

  return <section aria-labelledby="available-coupons-title" className="mt-5 border-t pt-4">
    <h3 id="available-coupons-title" className="mb-3 flex items-center gap-2 text-sm font-semibold"><Tag size={15}/>Available coupons</h3>
    {isLoading ? <p className="text-xs text-muted-foreground">Loading available coupons…</p>
      : isError ? <div className="flex items-center justify-between gap-3 text-xs text-destructive"><span>Coupons could not be loaded.</span><button onClick={() => void refetch()} className="font-semibold underline">Retry</button></div>
        : !coupons.length ? <p className="text-xs text-muted-foreground">No active coupons right now.</p>
          : <ul className="space-y-2">{coupons.map((coupon) => <li key={coupon.id} className="flex items-center justify-between gap-3 rounded-xl border p-3">
            <div className="min-w-0">
              <p className="font-mono text-sm font-bold">{coupon.code}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{discountLabel(coupon)} {coupon.minimumOrderMinorUnits ? `above ${money(coupon.minimumOrderMinorUnits, coupon.currency)}` : 'with no minimum order'}</p>
            </div>
            <button type="button" disabled={applying} onClick={() => onApply(coupon.code)} className="min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold text-primary disabled:opacity-50">Apply</button>
          </li>)}</ul>}
  </section>;
}
