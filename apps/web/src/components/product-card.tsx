import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Heart, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import type { Product } from '@/features/catalog/catalog.types';
import { useAddCartItemMutation, useAddWishlistProductMutation, useGetWishlistQuery, useRemoveWishlistProductMutation } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { useAppSelector } from '@/app/hooks';
import { Rating } from './ui/storefront';
import { CloudinaryImage } from './cloudinary-image';
import { getSampleRating } from '@/features/catalog/sample-rating';

const money = (minor: number, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(minor / 100);

export function ProductCard({ product, layout = 'default' }: { product: Product; layout?: 'default' | 'wide' }) {
  const auth = useAppSelector((state) => state.auth);
  const location = useLocation();
  const navigate = useNavigate();
  const isCustomer = auth.status === 'authenticated' && auth.user?.role === 'USER';
  const [addToCart, { isLoading }] = useAddCartItemMutation();
  const [addWishlistProduct, { isLoading: addingToWishlist }] = useAddWishlistProductMutation();
  const [removeWishlistProduct, { isLoading: removingFromWishlist }] = useRemoveWishlistProductMutation();
  const { data: wishlistData } = useGetWishlistQuery({ page: 1, limit: 100 }, { skip: !isCustomer });
  const [adding, setAdding] = useState(false);
  const inWishlist = wishlistData?.data.items.some((item) => item.id === product.id) ?? false;
  const variant = product.variants.find((item) => item.available) ?? product.variants[0];
  const price = variant?.discountPriceMinorUnits ?? variant?.priceMinorUnits ?? 0;
  const original = variant?.discountPriceMinorUnits ? variant.priceMinorUnits : null;
  const image = product.images?.[0];
  const hasCustomerRatings = product.ratingCount > 0;
  const displayedRating = hasCustomerRatings ? product.ratingAverage : getSampleRating(product.id);
  const handleAdd = async () => {
    if (!variant?.available) return;
    setAdding(true);
    try {
      await addToCart({ productId: product.id, variantId: variant.id, quantity: 1 }).unwrap();
      toast.success('Added to your cart');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not add this item to your cart.'));
    } finally {
      setAdding(false);
    }
  };
  const handleWishlist = async () => {
    if (auth.status !== 'authenticated') {
      navigate('/login', {
        state: {
          from: { pathname: location.pathname, search: location.search, hash: location.hash },
          loginRole: 'USER',
          wishlistProductId: product.id,
        },
      });
      return;
    }
    if (!isCustomer) {
      toast.error('Wishlist is available to customer accounts.');
      return;
    }
    try {
      if (inWishlist) {
        await removeWishlistProduct(product.id).unwrap();
        toast.success('Removed from your wishlist.');
      } else {
        await addWishlistProduct(product.id).unwrap();
        toast.success('Added to your wishlist.');
      }
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not update your wishlist.'));
    }
  };

  const wideLayout = layout === 'wide';

  return <article className={`group relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary/25 ${wideLayout ? 'lg:grid lg:grid-cols-[55%_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto] lg:rounded-xl lg:shadow-sm lg:shadow-black/5' : ''}`}>
    <Link to={`/product/${encodeURIComponent(product.slug)}`} aria-label={`View ${product.name}`} className={`block ${wideLayout ? 'lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-full' : ''}`}>
      <div className={`relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#f6f6f5] ${wideLayout ? 'lg:aspect-auto lg:h-full' : ''}`}>{image?.url ? <CloudinaryImage src={image.url} alt={image.altText || product.name} loading="lazy" decoding="async" className="h-full w-full object-contain object-center"/> : <span role="img" aria-label={product.name} className="text-xs text-muted-foreground">Image unavailable</span>}</div>
    </Link>
    <div className={`min-w-0 flex-1 px-3 pb-1 pt-2 sm:px-4 ${wideLayout ? 'lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col lg:justify-center lg:px-5 lg:py-5' : ''}`}>
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="mb-0.5 truncate text-[9px] font-semibold uppercase tracking-[.12em] text-muted-foreground sm:text-[10px]">{product.brand}</p><Link to={`/product/${encodeURIComponent(product.slug)}`} className="line-clamp-2 min-h-10 text-xs font-semibold leading-5 text-foreground hover:text-primary sm:text-sm">{product.name}</Link></div>
        <button type="button" onClick={() => void handleWishlist()} disabled={auth.status === 'unknown' || auth.status === 'error' || addingToWishlist || removingFromWishlist} aria-label={inWishlist ? `Remove ${product.name} from wishlist` : 'Save product to wishlist'} aria-pressed={inWishlist} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border text-foreground transition hover:bg-secondary disabled:opacity-60"><Heart size={16} fill={inWishlist ? 'currentColor' : 'none'}/></button>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><span className="text-sm font-bold text-foreground sm:text-base">{money(price, product.currency)}</span>{original && <><span className="text-[10px] text-muted-foreground line-through sm:text-xs">{money(original, product.currency)}</span><span className="rounded-sm bg-secondary px-1.5 py-0.5 text-[9px] font-semibold text-accent">{Math.round((1 - price / original) * 100)}% OFF</span></>}</div>
      <div className="mt-0.5"><Rating value={displayedRating} count={product.ratingCount} sample={!hasCustomerRatings}/></div><p className={`mt-0.5 text-[10px] font-medium ${variant?.available ? 'text-success' : 'text-muted-foreground'}`}>{variant?.available ? `${variant.stock} in stock` : 'Out of stock'}</p>
    </div>
    <div className={`mt-auto px-3 pb-2 sm:px-4 sm:pb-3 ${wideLayout ? 'lg:col-start-2 lg:row-start-2 lg:mt-0 lg:px-5 lg:pb-5' : ''}`}><button type="button" onClick={() => void handleAdd()} disabled={!variant?.available || isLoading || adding} className="flex min-h-9 w-full items-center justify-center gap-2 rounded-md bg-primary px-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground sm:text-sm"><ShoppingCart size={15}/>{adding ? 'Adding…' : variant?.available ? 'Add to cart' : 'Unavailable'}</button></div>
  </article>;
}
