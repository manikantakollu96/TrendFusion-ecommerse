import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Store } from 'lucide-react';
import { toast } from 'sonner';
import { useSellerLoginMutation } from '@/features/seller/seller.api';
import { sessionEstablished } from '@/features/auth/auth.slice';
import { useAppDispatch } from '@/app/hooks';
import { apiErrorMessage } from '@/lib/api-error-message';
import { Button } from '@/components/ui/storefront';

export function SellerLoginPage(){
  const[email,setEmail]=useState('');const[password,setPassword]=useState('');const[login,{isLoading}]=useSellerLoginMutation();const dispatch=useAppDispatch();const navigate=useNavigate();const location=useLocation();const notice=(location.state as {notice?:string}|null)?.notice;
  useEffect(()=>{if(notice)toast.success(notice)},[notice]);
  const submit=async(event:FormEvent)=>{event.preventDefault();try{const result=await login({email:email.trim().toLowerCase(),password}).unwrap();dispatch(sessionEstablished(result.data.user));const from=(location.state as {from?:{pathname?:string}}|null)?.from?.pathname;navigate(from||'/seller/dashboard',{replace:true})}catch(cause){toast.error(apiErrorMessage(cause,'Sign in failed. Sellers can sign in after email verification and admin approval.'))}};
  return <div className="mx-auto max-w-lg rounded-3xl border bg-card p-6 shadow-sm sm:p-10"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-primary"><Store/></span><p className="mt-6 text-xs font-bold uppercase tracking-[.2em] text-primary">Seller portal</p><h1 className="mt-2 text-3xl font-semibold">Welcome back</h1><p className="mt-2 text-sm text-muted-foreground">Sign in after your email is verified and your shop is approved.</p><form onSubmit={submit} className="mt-7 space-y-5"><label className="block text-sm font-medium">Email<input required type="email" autoComplete="username" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border bg-background px-4"/></label><label className="block text-sm font-medium">Password<input required type="password" autoComplete="current-password" maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border bg-background px-4"/></label><Button disabled={isLoading} className="w-full">{isLoading?'Signing in…':'Sign in to seller portal'}</Button></form><p className="mt-6 text-center text-sm text-muted-foreground">New to selling? <Link to="/seller/register" className="font-semibold text-primary">Create a seller account</Link></p><p className="mt-3 text-center text-sm text-muted-foreground">Customer? <Link to="/login" className="font-semibold text-primary">Customer sign in</Link></p></div>;
}
