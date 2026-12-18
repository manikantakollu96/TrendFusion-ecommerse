import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useLoginAnyMutation } from '@/features/auth/auth.api';
import { sessionEstablished } from '@/features/auth/auth.slice';
import { useAppDispatch } from '@/app/hooks';
import { useAddWishlistProductMutation } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { Button } from '@/components/ui/storefront';
import { toast } from 'sonner';
import type { UserRole } from '@/types/auth';

type LoginNavigationState = {
  from?: { pathname?: string; search?: string; hash?: string };
  notice?: string;
  wishlistProductId?: string;
};

const roleDestinations: Record<UserRole, string> = {
  USER: '/account',
  SELLER: '/seller/dashboard',
  ADMIN: '/admin/dashboard',
};

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationState = location.state as LoginNavigationState | null;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [login, { isLoading: isLoggingIn }] = useLoginAnyMutation();
  const [addWishlistProduct, { isLoading: savingWishlist }] = useAddWishlistProductMutation();
  const dispatch = useAppDispatch();
  const isLoading = isLoggingIn || savingWishlist;

  useEffect(() => {
    if (navigationState?.notice) toast.success(navigationState.notice);
  }, [navigationState?.notice]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const credentials = { email: email.trim().toLowerCase(), password };

    try {
      const user = (await login(credentials).unwrap()).data.user;
      dispatch(sessionEstablished(user));
      if (user.role === 'USER' && navigationState?.wishlistProductId) {
        try {
          await addWishlistProduct(navigationState.wishlistProductId).unwrap();
          toast.success('Added to your wishlist.');
        } catch (error) {
          toast.error(apiErrorMessage(error, 'Could not add this product to your wishlist.'));
        }
      }
      const returnTo = navigationState?.from?.pathname
        ? `${navigationState.from.pathname}${navigationState.from.search || ''}${navigationState.from.hash || ''}`
        : roleDestinations[user.role];
      navigate(returnTo, { replace: true });
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Unable to sign in. Check your details and try again.'));
    }
  };

  return <section className="mx-auto w-full max-w-xl rounded-3xl border bg-card px-5 py-8 shadow-lg sm:px-10 sm:py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-primary"><LockKeyhole/></div>
        <p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Your style, your account</p>
        <h2 className="mt-2 text-3xl font-semibold">Sign in</h2>
        <p className="mt-2 text-sm text-muted-foreground">Good to have you back.</p>
        <form onSubmit={submit} className="mt-7 space-y-5">
          <label className="block text-sm font-medium">Email address
            <input required type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border bg-background px-4" placeholder="you@example.com"/>
          </label>
          <label className="block text-sm font-medium">Password
            <span className="mt-2 flex min-h-12 items-center rounded-xl border bg-background pr-3 focus-within:ring-2 focus-within:ring-ring">
              <input required type={showPassword ? 'text' : 'password'} autoComplete="current-password" maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="login-password-control min-w-0 flex-1 appearance-none bg-transparent px-4" placeholder="Your password"/>
              <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} className="p-2 text-muted-foreground">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
            </span>
          </label>
          <div className="flex justify-end"><Link to="/forgot-password" className="text-sm font-semibold text-primary hover:underline">Forgot password?</Link></div>
          <Button disabled={isLoading} className="w-full">{isLoading ? 'Signing in...' : 'Sign in'} <ArrowRight size={16}/></Button>
        </form>
        <p className="mt-6 text-center text-sm text-muted-foreground">New to TrendFusion? <Link to="/register" className="font-semibold text-primary">Create an account</Link></p>
        <p className="mt-3 text-center text-sm text-muted-foreground">Want to sell with us? <Link to="/seller/register" className="font-semibold text-primary">Apply to become a seller</Link></p>
      </div>
  </section>;
}
