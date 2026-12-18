import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useClearCartMutation, useGetCartQuery, useRemoveCartItemMutation, useUpdateCartItemMutation } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState } from '@/components/account/account-ui';
import { AvailableCoupons } from '@/features/account/available-coupons';
import { CloudinaryImage } from '@/components/cloudinary-image';

const money = (minor:number,currency='INR') => new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:2}).format(minor/100);

export function CartPage() {
  const navigate = useNavigate();
  const {data,isLoading,isError,refetch} = useGetCartQuery();
  const [update,{isLoading:updating}] = useUpdateCartItemMutation();
  const [remove,{isLoading:removing}] = useRemoveCartItemMutation();
  const [clear,{isLoading:clearing}] = useClearCartMutation();
  const warnedIssues=useRef({unavailable:false,mixedCurrencies:false});
  useEffect(()=>{
    const currentCart=data?.data;
    if(!currentCart)return;
    if(currentCart.unavailableCount>0&&!warnedIssues.current.unavailable){
      toast.warning('Some items are unavailable or have changed stock. Remove them before checkout.');
    }
    if(currentCart.mixedCurrencies&&!warnedIssues.current.mixedCurrencies){
      toast.warning('Your cart has multiple currencies. Remove items until one currency remains.');
    }
    warnedIssues.current={unavailable:currentCart.unavailableCount>0,mixedCurrencies:Boolean(currentCart.mixedCurrencies)};
  },[data]);
  if(isLoading) return <AccountSkeleton/>;
  if(isError||!data) return <AccountState error title="Cart unavailable" message="Could not load your cart." retry={refetch}/>;
  const cart=data.data;
  const changeQuantity=async(productId:string,variantId:string,quantity:number)=>{try{await update({productId,variantId,quantity}).unwrap()}catch(error){toast.error(apiErrorMessage(error,'Could not update quantity.'))}};
  const removeItem=async(productId:string,variantId:string)=>{try{await remove({productId,variantId}).unwrap()}catch(error){toast.error(apiErrorMessage(error,'Could not remove item.'))}};
  const clearAll=async()=>{try{await clear().unwrap();toast.success('Cart cleared.')}catch(error){toast.error(apiErrorMessage(error))}};
  return <AccountPanel title="Your bag" eyebrow={`${cart.itemCount} items`}>
    {!cart.items.length?<><AccountState title="Your cart is empty" message="Find something you love and it will be waiting here."/><Link to="/products" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Browse products</Link><AvailableCoupons onApply={(code)=>navigate(`/checkout?coupon=${encodeURIComponent(code)}`)}/></>:<div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">{cart.items.map(item=><article key={`${item.productId}:${item.variantId}`} className="flex gap-3 rounded-2xl border p-3 sm:gap-4 sm:p-4">
        <Link to={item.slug?`/product/${encodeURIComponent(item.slug)}`:'/products'} className="h-28 w-22 shrink-0 overflow-hidden rounded-xl bg-secondary sm:h-36 sm:w-28"><CloudinaryImage loading="lazy" src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover"/></Link>
        <div className="min-w-0 flex-1"><div className="flex items-start gap-2"><div className="min-w-0 flex-1"><Link to={item.slug?`/product/${encodeURIComponent(item.slug)}`:'/products'} className="font-semibold hover:text-primary">{item.productName}</Link><p className="mt-1 text-xs text-muted-foreground">{item.color} · {item.size} · SKU {item.sku}</p></div><button aria-label={`Remove ${item.productName}`} disabled={removing} onClick={()=>void removeItem(item.productId,item.variantId)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border text-muted-foreground hover:text-destructive"><Trash2 size={15}/></button></div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div className="inline-flex items-center rounded-full border"><button aria-label="Decrease quantity" disabled={updating||item.quantity<=1||!item.available} onClick={()=>void changeQuantity(item.productId,item.variantId,item.quantity-1)} className="grid h-9 w-9 place-items-center"><Minus size={14}/></button><span className="w-8 text-center text-sm">{item.quantity}</span><button aria-label="Increase quantity" disabled={updating||item.quantity>=item.stockAvailable||!item.available} onClick={()=>void changeQuantity(item.productId,item.variantId,item.quantity+1)} className="grid h-9 w-9 place-items-center"><Plus size={14}/></button></div><strong className="text-sm">{item.lineTotalMinorUnits==null?'Unavailable':money(item.lineTotalMinorUnits,item.currency)}</strong></div>
        </div>
      </article>)}<button onClick={()=>void clearAll()} disabled={clearing} className="min-h-10 px-2 text-xs font-semibold text-muted-foreground hover:text-destructive">{clearing?'Clearing…':'Clear cart'}</button></div>
      <aside className="h-fit rounded-2xl border bg-card p-5"><h2 className="font-semibold">Order summary</h2><div className="mt-4 flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span>{cart.subtotalMinorUnits==null?'Multiple currencies':money(cart.subtotalMinorUnits,cart.currency||'INR')}</span></div><p className="mt-2 text-xs text-muted-foreground">Shipping and discounts are calculated at checkout.</p><Link aria-disabled={Boolean(cart.unavailableCount||cart.mixedCurrencies)} to={cart.unavailableCount||cart.mixedCurrencies?'/cart':'/checkout'} className={`mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground ${(cart.unavailableCount||cart.mixedCurrencies)?'pointer-events-none opacity-50':''}`}>Continue to checkout</Link><AvailableCoupons onApply={(code)=>navigate(`/checkout?coupon=${encodeURIComponent(code)}`)}/></aside>
    </div>}
  </AccountPanel>;
}
