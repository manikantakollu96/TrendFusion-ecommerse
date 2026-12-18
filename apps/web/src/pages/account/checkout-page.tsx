import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { CheckCircle2, CreditCard, LoaderCircle, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useCancelOrderMutation, useCheckoutMutation, useGetCartQuery, useGetCustomerAddressesQuery, useGetOrderQuery, useQuoteCheckoutMutation, useVerifyRazorpayPaymentMutation, type CheckoutPayment } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState } from '@/components/account/account-ui';
import { Button } from '@/components/ui/storefront';
import { AvailableCoupons } from '@/features/account/available-coupons';

const money=(minor:number,currency='INR')=>new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:2}).format(minor/100);
const paymentStorageKey=(id:string)=>`trendfusion-payment-${id}`;
type PaymentSession=Extract<CheckoutPayment,{provider:'razorpay'}>;
interface RazorpayResponse {razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string}
interface RazorpayOptions {key:string;amount:number;currency:string;name:string;description:string;order_id:string;handler:(response:RazorpayResponse)=>void;modal:{ondismiss:()=>void};theme:{color:string}}
interface RazorpayInstance {open:()=>void;on:(event:'payment.failed',callback:(response:{error?:{description?:string;reason?:string}})=>void)=>void}
declare global { interface Window { Razorpay?:new(options:RazorpayOptions)=>RazorpayInstance } }

let razorpayScriptPromise:Promise<boolean>|undefined;
function loadRazorpay():Promise<boolean>{
  if(window.Razorpay)return Promise.resolve(true);
  if(razorpayScriptPromise)return razorpayScriptPromise;
  razorpayScriptPromise=new Promise(resolve=>{
    let script=document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]');
    const finish=(loaded:boolean)=>{window.clearTimeout(timeout);const ready=loaded&&Boolean(window.Razorpay);if(!ready)razorpayScriptPromise=undefined;resolve(ready)};
    const timeout=window.setTimeout(()=>{console.error('[Razorpay] Checkout script load timed out after 15 seconds.');finish(false)},15000);
    if(script){
      if(script.dataset.loaded==='true'&&!window.Razorpay){console.error('[Razorpay] Script tag exists but Checkout did not register window.Razorpay.');finish(false);return}
      script.addEventListener('load',()=>{script!.dataset.loaded='true';finish(true)},{once:true});
      script.addEventListener('error',()=>{console.error('[Razorpay] Checkout script request failed.',script!.src);finish(false)},{once:true});
      return;
    }
    script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.async=true;script.dataset.razorpayCheckout='true';script.onload=()=>{script!.dataset.loaded='true';finish(true)};script.onerror=()=>{console.error('[Razorpay] Checkout script request failed.',script!.src);finish(false)};document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

export function CheckoutPage(){
  const navigate=useNavigate();
  const [searchParams,setSearchParams]=useSearchParams();
  const cart=useGetCartQuery();
  const addresses=useGetCustomerAddressesQuery();
  const [checkout,{isLoading:placing}]=useCheckoutMutation();
  const [quote,{isLoading:quoting}]=useQuoteCheckoutMutation();
  const [couponCode,setCouponCode]=useState('');
  const [appliedCode,setAppliedCode]=useState('');
  const [grandTotal,setGrandTotal]=useState<number|null>(null);
  const [selectedAddress,setSelectedAddress]=useState('');
  const [paymentMethod,setPaymentMethod]=useState<'COD'|'RAZORPAY'>('COD');
  const warnedCheckoutIssues=useRef({unavailable:false,mixedCurrencies:false});
  useEffect(()=>{const list=addresses.data?.data.items;if(list?.length&&!selectedAddress)setSelectedAddress(list.find(a=>a.isDefault)?.id||list[0].id)},[addresses.data,selectedAddress]);
  useEffect(()=>{const currentCart=cart.data?.data;if(!currentCart)return;if(currentCart.unavailableCount>0&&!warnedCheckoutIssues.current.unavailable)toast.warning('Resolve unavailable items before checkout.');if(currentCart.mixedCurrencies&&!warnedCheckoutIssues.current.mixedCurrencies)toast.warning('Use a single currency before checkout.');warnedCheckoutIssues.current={unavailable:currentCart.unavailableCount>0,mixedCurrencies:Boolean(currentCart.mixedCurrencies)}},[cart.data]);
  const applyCouponCode=async(code:string)=>{setCouponCode(code);if(!code.trim()){setAppliedCode('');setGrandTotal(null);return}try{const response=await quote({couponCode:code.trim().toUpperCase()}).unwrap();setCouponCode(response.data.couponCode);setAppliedCode(response.data.couponCode);setGrandTotal(response.data.grandTotalMinorUnits);toast.success(`Coupon ${response.data.couponCode} applied.`)}catch(cause){setAppliedCode('');setGrandTotal(null);toast.error(apiErrorMessage(cause,'Coupon could not be applied.'))}};
  const couponFromUrl=searchParams.get('coupon');
  useEffect(()=>{if(!couponFromUrl)return;setSearchParams(previous=>{const next=new URLSearchParams(previous);next.delete('coupon');return next},{replace:true});void applyCouponCode(couponFromUrl.toUpperCase())},[couponFromUrl,setSearchParams]);
  if(cart.isLoading||addresses.isLoading)return <AccountSkeleton/>;
  if(cart.isError||!cart.data)return <AccountState error title="Checkout unavailable" message="Could not load your current cart." retry={()=>void cart.refetch()}/>;
  const currentCart=cart.data.data;
  const addressList=addresses.data?.data.items||[];
  const applyCoupon=async(e:FormEvent)=>{e.preventDefault();await applyCouponCode(couponCode.trim().toUpperCase())};
  const placeOrder=async()=>{if(!selectedAddress){toast.error('Select a delivery address to continue.');return}try{const response=await checkout({addressId:selectedAddress,paymentMethod,...(appliedCode?{couponCode:appliedCode}:{})}).unwrap();const result=response.data;if(result.payment.provider==='cod'||'alreadyPaid'in result.payment){navigate(`/checkout/success/${result.order.id}`,{replace:true});return}const payment=result.payment as PaymentSession;sessionStorage.setItem(paymentStorageKey(result.order.id),JSON.stringify(payment));navigate(`/checkout/payment/${result.order.id}`,{state:{payment},replace:true})}catch(cause){toast.error(apiErrorMessage(cause,'Order could not be placed. Please check stock and try again.'))}};
  const noCheckoutItems=!currentCart.items.length||currentCart.unavailableCount>0||currentCart.mixedCurrencies||!currentCart.currency;
  return <AccountPanel title="Checkout" eyebrow="Delivery, promotion and payment">
    {!currentCart.items.length?<><AccountState title="Your cart is empty" message="Add an item before checking out."/><AvailableCoupons applying={quoting} onApply={(code)=>void applyCouponCode(code)}/></>:<div className="grid gap-6 lg:grid-cols-[1fr_350px]">
      <div className="space-y-6">
        <section><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Delivery address</h2><Link to="/account/addresses" className="text-xs font-semibold text-primary">Manage addresses</Link></div>{addresses.isError?<AccountState error title="Addresses unavailable" message="Could not load saved addresses." retry={()=>void addresses.refetch()}/>:!addressList.length?<div className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">Add a delivery address in <Link to="/account/addresses" className="font-semibold text-primary">Address management</Link> before checkout.</div>:<div className="space-y-3">{addressList.map(address=><label key={address.id} className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${selectedAddress===address.id?'border-primary bg-primary/5':''}`}><input type="radio" name="address" checked={selectedAddress===address.id} onChange={()=>setSelectedAddress(address.id)} className="mt-1 accent-primary"/><span className="min-w-0 text-sm"><span className="flex flex-wrap items-center gap-2 font-semibold">{address.label}{address.isDefault&&<span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">Default</span>}</span><span className="mt-1 block">{address.recipientName} · {address.phone}</span><span className="mt-1 block text-xs text-muted-foreground">{address.line1}{address.line2?`, ${address.line2}`:''}, {address.city}, {address.state} {address.postalCode}, {address.countryCode}</span></span></label>)}</div>}</section>
        <section><h2 className="mb-3 font-semibold">Payment method</h2><div className="grid gap-3 sm:grid-cols-2"><label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${paymentMethod==='COD'?'border-primary bg-primary/5':''}`}><input type="radio" name="payment" checked={paymentMethod==='COD'} onChange={()=>setPaymentMethod('COD')} className="mt-1 accent-primary"/><span><b className="block text-sm">Cash on delivery</b><span className="text-xs text-muted-foreground">Pay when your order arrives.</span></span></label><label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${paymentMethod==='RAZORPAY'?'border-primary bg-primary/5':''}`}><input type="radio" name="payment" checked={paymentMethod==='RAZORPAY'} onChange={()=>setPaymentMethod('RAZORPAY')} className="mt-1 accent-primary"/><span><b className="flex items-center gap-2 text-sm"><CreditCard size={15}/>Razorpay</b><span className="text-xs text-muted-foreground">Secure test-mode checkout.</span></span></label></div></section>
      </div>
      <aside className="h-fit rounded-2xl border bg-card p-5"><h2 className="font-semibold">Order summary</h2><div className="mt-4 max-h-56 space-y-3 overflow-auto">{currentCart.items.map(item=><div key={`${item.productId}:${item.variantId}`} className="flex justify-between gap-3 text-sm"><span className="min-w-0"><span className="block truncate">{item.productName}</span><span className="text-xs text-muted-foreground">{item.color} · {item.size} × {item.quantity}</span></span><span className="shrink-0">{item.lineTotalMinorUnits==null?'Unavailable':money(item.lineTotalMinorUnits,item.currency)}</span></div>)}</div>
        <form onSubmit={applyCoupon} className="mt-4 flex gap-2 border-y py-4"><input aria-label="Coupon code" value={couponCode} onChange={e=>setCouponCode(e.target.value.toUpperCase())} placeholder="Coupon code" maxLength={40} className="min-h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm"/><button disabled={quoting} className="rounded-full border px-4 text-xs font-semibold">{quoting?'Checking…':appliedCode?'Update':'Apply'}</button></form>
        <AvailableCoupons applying={quoting} onApply={(code)=>void applyCouponCode(code)}/>
        {appliedCode&&<p className="mt-3 text-xs font-medium text-success">{appliedCode} applied · verified again when order is placed</p>}
        <div className="mt-4 flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span>{currentCart.subtotalMinorUnits==null?'Unavailable':money(currentCart.subtotalMinorUnits,currentCart.currency||'INR')}</span></div>{grandTotal!==null&&<div className="mt-2 flex justify-between text-sm"><span className="text-muted-foreground">Discounted total</span><span>{money(grandTotal,currentCart.currency||'INR')}</span></div>}<div className="mt-2 flex justify-between text-sm"><span className="text-muted-foreground">Shipping</span><span>Free</span></div>
        <Button disabled={placing||noCheckoutItems||!addressList.length} onClick={()=>void placeOrder()} className="mt-5 w-full">{placing?<><LoaderCircle size={16} className="animate-spin"/>Placing order…</>:`Place ${paymentMethod==='COD'?'COD':'Razorpay'} order`}</Button>
        <p className="mt-3 flex items-center justify-center gap-1 text-center text-[11px] text-muted-foreground"><ShieldCheck size={13}/>Totals and coupon eligibility are recalculated securely by the server.</p>
      </aside>
    </div>}
  </AccountPanel>;
}

export function PaymentPage(){
  const {orderId=''}=useParams();const location=useLocation();const navigate=useNavigate();const [verify,{isLoading}]=useVerifyRazorpayPaymentMutation();const [cancel,{isLoading:canceling}]=useCancelOrderMutation();const [error,setError]=useState('');const launched=useRef(false);
  const statePayment=(location.state as {payment?:PaymentSession}|null)?.payment;
  const payment=useMemo<PaymentSession|undefined>(()=>{if(statePayment)return statePayment;try{const raw=sessionStorage.getItem(paymentStorageKey(orderId));if(raw)return JSON.parse(raw) as PaymentSession}catch{return undefined}return undefined},[orderId,statePayment]);
  const goFailure=(message:string)=>navigate(`/checkout/failure/${orderId}`,{replace:true,state:{message,payment}});
  const reportError=(message:string)=>{setError(message);toast.error(message)};
  const simulate=async(simulationResult:'success'|'failure')=>{try{const result=await verify({orderId,simulationResult}).unwrap();if(simulationResult==='success'&&result.data.order.paymentStatus==='paid'){sessionStorage.removeItem(paymentStorageKey(orderId));navigate(`/checkout/success/${orderId}`,{replace:true})}else goFailure('The simulated payment was declined. You can retry the test payment or cancel this order.')}catch(cause){reportError(apiErrorMessage(cause,'Could not complete the test payment.'))}};
  useEffect(()=>{if(!payment||payment.simulated||launched.current)return;launched.current=true;let disposed=false;let checkoutOpened=false;void loadRazorpay().then(ready=>{if(disposed)return;if(!ready||!window.Razorpay){reportError('Razorpay Checkout could not be loaded. Check the connection and retry.');launched.current=false;return}const instance=new window.Razorpay!({key:payment.keyId,amount:payment.amount,currency:payment.currency,name:'TrendFusion Marketplace',description:`Order ${orderId}`,order_id:payment.orderId,theme:{color:'#172033'},handler:async(response)=>{try{await verify({orderId,razorpayOrderId:response.razorpay_order_id,razorpayPaymentId:response.razorpay_payment_id,razorpaySignature:response.razorpay_signature}).unwrap();sessionStorage.removeItem(paymentStorageKey(orderId));navigate(`/checkout/success/${orderId}`,{replace:true})}catch(cause){goFailure(apiErrorMessage(cause,'Payment was received but confirmation failed. Retry confirmation or contact support.'))}},modal:{ondismiss:()=>goFailure('Payment was not completed. Retry payment or cancel this order.')}});instance.on('payment.failed',response=>goFailure(response.error?.description||response.error?.reason||'Payment failed. Retry or cancel this order.'));instance.open();checkoutOpened=true});return()=>{disposed=true;if(!checkoutOpened)launched.current=false}},[payment,orderId,navigate,verify]);
  const cancelOrder=async()=>{try{await cancel(orderId).unwrap();sessionStorage.removeItem(paymentStorageKey(orderId));toast.success('Unpaid order cancelled and stock released.');navigate(`/orders/${orderId}`)}catch(cause){reportError(apiErrorMessage(cause,'Could not cancel the order.'))}};
  if(!payment)return <AccountPanel title="Payment session unavailable"><AccountState error title="Payment details were not found" message="Return to your cart and start checkout again."/><Link to="/cart" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Return to cart</Link></AccountPanel>;
  return <AccountPanel title="Complete payment" eyebrow={`Order ${orderId}`}>
    {payment.simulated?<div className="mx-auto max-w-lg rounded-2xl border bg-secondary/20 p-6 text-center"><CreditCard size={30} className="mx-auto text-primary"/><h2 className="mt-3 text-lg font-semibold">Razorpay test adapter</h2><p className="mt-2 text-sm text-muted-foreground">No Razorpay credentials are configured. Choose a local test result; this control only works outside production.</p><div className="mt-5 grid gap-3 sm:grid-cols-2"><Button disabled={isLoading} onClick={()=>void simulate('success')}>Simulate success · {money(payment.amount,payment.currency)}</Button><button disabled={isLoading} onClick={()=>void simulate('failure')} className="min-h-11 rounded-full border px-4 text-sm font-semibold">Simulate failure</button></div></div>:<div className="mx-auto max-w-lg rounded-2xl border p-6 text-center"><CreditCard size={30} className="mx-auto text-primary"/><h2 className="mt-3 text-lg font-semibold">Opening secure Razorpay checkout</h2><p className="mt-2 text-sm text-muted-foreground">Pay {money(payment.amount,payment.currency)}. Keep this page open while payment is confirmed.</p>{!error&&<LoaderCircle size={20} className="mx-auto mt-5 animate-spin text-primary"/>}<Button disabled={isLoading} onClick={()=>{launched.current=false;setError('');window.location.reload()}} className="mt-5">{error?'Retry payment':'Reopen payment window'}</Button></div>}
    <div className="mt-5 text-center"><button disabled={canceling} onClick={()=>void cancelOrder()} className="min-h-10 px-3 text-xs font-semibold text-muted-foreground underline">{canceling?'Cancelling…':'Cancel unpaid order and release stock'}</button></div>
  </AccountPanel>;
}

export function PaymentFailurePage(){
  const {orderId=''}=useParams();const location=useLocation();const navigate=useNavigate();const [cancel,{isLoading:canceling}]=useCancelOrderMutation();const orderQuery=useGetOrderQuery(orderId);const state=location.state as {message?:string;payment?:PaymentSession}|null;
  let payment=state?.payment; if(!payment){try{const raw=sessionStorage.getItem(paymentStorageKey(orderId));if(raw)payment=JSON.parse(raw) as PaymentSession}catch{payment=undefined}}
  if(orderQuery.data?.data.order.paymentStatus==='paid')return <PaymentSuccessPage/>;
  const cancelOrder=async()=>{try{await cancel(orderId).unwrap();sessionStorage.removeItem(paymentStorageKey(orderId));navigate(`/orders/${orderId}`,{replace:true})}catch(cause){toast.error(apiErrorMessage(cause,'Could not cancel order.'))}};
  const order=orderQuery.data?.data.order;const orderIsOpen=!order||(order.status==='PENDING'&&order.paymentStatus!=='paid');
  return <AccountPanel title="Payment not completed" eyebrow={`Order ${orderId}`}><div className="mx-auto max-w-lg text-center"><XCircle size={42} className="mx-auto text-destructive"/><h2 className="mt-3 text-xl font-semibold">Your payment did not go through</h2><p className="mt-2 text-sm text-muted-foreground">{state?.message||'The order is still pending payment. You can safely retry with the same payment order.'}</p>{order?.paymentStatus==='paid'?null:<div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">{payment&&orderIsOpen&&<Button onClick={()=>navigate(`/checkout/payment/${orderId}`,{state:{payment}})} className="min-h-11">Retry payment</Button>}{orderIsOpen&&<button disabled={canceling} onClick={()=>void cancelOrder()} className="min-h-11 rounded-full border px-5 text-sm font-semibold">{canceling?'Cancelling…':'Cancel unpaid order'}</button>}</div>}<Link to="/orders" className="mt-5 inline-flex min-h-10 items-center text-sm font-semibold text-primary">View order history</Link></div></AccountPanel>;
}

export function PaymentSuccessPage(){
  const {orderId=''}=useParams();const {data,isLoading,isError,refetch}=useGetOrderQuery(orderId);
  if(isLoading)return <AccountSkeleton/>;
  if(isError||!data?.data.order)return <AccountState error title="Order confirmation unavailable" message="The order may have been placed, but confirmation could not be loaded." retry={refetch}/>;
  const order=data.data.order;const cod=order.paymentMethod==='COD';
  return <AccountPanel title={cod?'Order placed':'Payment successful'} eyebrow={`Order ${order.orderNumber}`}><div className="mx-auto max-w-xl text-center"><CheckCircle2 size={48} className="mx-auto text-success"/><h2 className="mt-4 text-2xl font-semibold">{cod?'Thank you for your order.':'Your payment is confirmed.'}</h2><p className="mt-2 text-sm text-muted-foreground">{cod?'Pay on delivery. We’ll send updates as your items move through fulfillment.':`We received ${money(order.grandTotalMinorUnits,order.currency)} for your order.`}</p><p className="mt-4 text-xs text-muted-foreground">{order.items.length} items · {order.status} · {order.paymentStatus}</p><div className="mt-6 flex flex-wrap justify-center gap-3"><Link to={`/orders/${order.id}`} className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Track order</Link><Link to="/products" className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold">Continue shopping</Link></div></div></AccountPanel>;
}
