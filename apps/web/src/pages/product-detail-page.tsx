import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Check, Heart, ShoppingBag, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useGetProductQuery, useGetProductReviewsQuery, useGetProductsQuery } from '@/features/catalog/catalog.api';
import { getSizeOptions } from '@/features/catalog/size-options';
import type { Product } from '@/features/catalog/catalog.types';
import { ProductCard } from '@/components/product-card';
import { CloudinaryImage } from '@/components/cloudinary-image';
import { getSampleRating } from '@/features/catalog/sample-rating';
import { createDemoReviews } from '@/features/catalog/demo-reviews';
import { useAppSelector } from '@/app/hooks';
import { useAddCartItemMutation, useAddWishlistProductMutation, useGetWishlistQuery, useRemoveWishlistProductMutation } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { Button, SectionHeading, StatePanel } from '@/components/ui/storefront';

const money = (minor: number, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(minor / 100);

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAppSelector((state) => state.auth);
  const isAuthenticated = auth.status === 'authenticated' && auth.user?.role === 'USER';
  const [addCartItem, { isLoading: addingToCart }] = useAddCartItemMutation();
  const [addWishlistProduct, { isLoading: addingToWishlist }] = useAddWishlistProductMutation();
  const [removeWishlistProduct, { isLoading: removingFromWishlist }] = useRemoveWishlistProductMutation();
  const { data: product, isLoading, isError, refetch } = useGetProductQuery(slug);
  const [imageIndex, setImageIndex] = useState(0);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'details' | 'reviews'>('details');
  const { data: reviews } = useGetProductReviewsQuery({ productId: product?.id || '', page: 1, limit: 8 }, { skip: !product?.id });
  const { data: wishlistData } = useGetWishlistQuery({ page: 1, limit: 100 }, { skip: !isAuthenticated });
  const inWishlist = wishlistData?.data.items.some((item) => item.id === product?.id) ?? false;
  const related = useGetProductsQuery({ page: 1, limit: 4, audience: product?.audience, category: product?.category?.id, sort: 'popular' }, { skip: !product?.audience });
  const availableVariants = product?.variants.filter((variant) => variant.isActive) || [];
  const selected = size && color ? availableVariants.find((variant) => variant.size === size && variant.color === color) : undefined;
  const priceVariant = selected || [...availableVariants].sort((a, b) => (a.discountPriceMinorUnits ?? a.priceMinorUnits) - (b.discountPriceMinorUnits ?? b.priceMinorUnits))[0];
  const selectedPrice = priceVariant?.discountPriceMinorUnits ?? priceVariant?.priceMinorUnits ?? 0;
  const sizeOrder = getSizeOptions(product?.audience);
  const sizes = [...new Set(availableVariants.map((variant) => variant.size))].sort((left, right) => {
    const leftIndex = sizeOrder.indexOf(left);
    const rightIndex = sizeOrder.indexOf(right);
    return (leftIndex < 0 ? sizeOrder.length : leftIndex) - (rightIndex < 0 ? sizeOrder.length : rightIndex);
  });
  const colors = [...new Map(availableVariants.map((variant) => [variant.color, variant])).values()];
  const handleAddToBag = async () => {
    if (!isAuthenticated) { navigate('/login'); return; }
    if (!product || !selected?.available) return;
    try {
      await addCartItem({ productId: product.id, variantId: selected.id, quantity }).unwrap();
      toast.success('Added to your bag.');
    } catch {
      toast.error('Could not add this piece to your bag. Please try again.');
    }
  };
  const handleAddToWishlist = async () => {
    if (auth.status !== 'authenticated') {
      if (!product) return;
      navigate('/login', {
        state: {
          from: { pathname: location.pathname, search: location.search, hash: location.hash },
          loginRole: 'USER',
          wishlistProductId: product.id,
        },
      });
      return;
    }
    if (auth.user?.role !== 'USER') { toast.error('Wishlist is available to customer accounts.'); return; }
    if (!product) return;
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

  if (isLoading) return <div className="grid gap-4 py-4 md:grid-cols-2"><div className="aspect-square max-w-[68vh] animate-pulse rounded-lg bg-secondary"/><div className="space-y-4"><div className="h-6 w-1/3 animate-pulse rounded bg-secondary"/><div className="h-12 w-3/4 animate-pulse rounded bg-secondary"/><div className="h-24 animate-pulse rounded bg-secondary"/></div></div>;
  if (isError || !product) return <div className="py-12"><StatePanel kind="error" title="Product unavailable" message="This product could not be found or loaded." retry={refetch}/><Link className="mt-4 block text-center text-sm font-semibold text-primary" to="/products">Return to the collection</Link></div>;
  const productImages = product.images?.length ? product.images : [{ url: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1000&q=80' }];
  const hasMultipleImages = productImages.length > 1;
  const relatedItems = (related.data?.items || []).filter((item: Product) => item.id !== product.id);
  const ratingCount = reviews?.ratingCount ?? product.ratingCount;
  const demoReviews = reviews && reviews.items.length === 0 && reviews.ratingCount === 0 && product.ratingCount === 0
    ? createDemoReviews(product)
    : [];
  const displayedReviews = reviews?.items.length
    ? reviews.items.map((review) => ({ ...review, demo: false }))
    : demoReviews;
  const displayedReviewCount = demoReviews.length || ratingCount;
  const sampleRating = ratingCount === 0;
  const ratingValue = sampleRating ? getSampleRating(product.id) : (reviews?.ratingAverage ?? product.ratingAverage);
  const discountPrice = priceVariant?.discountPriceMinorUnits;
  const discountPercent = discountPrice != null && discountPrice < priceVariant.priceMinorUnits
    ? Math.round((1 - discountPrice / priceVariant.priceMinorUnits) * 100)
    : null;

  return <div className="pb-5 pt-3 sm:pb-8 sm:pt-4">
    <p className="mb-3 text-xs text-muted-foreground"><Link to="/products" className="hover:text-primary">Marketplace</Link> / {product.category?.name} / {product.name}</p>
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-4">
      <div className={`grid gap-3 ${hasMultipleImages ? 'sm:grid-cols-[64px_1fr]' : ''}`}>
        {hasMultipleImages && <div className="order-2 flex gap-2 overflow-auto sm:order-1 sm:flex-col">{productImages.map((image, i) => <button key={image.url} onClick={() => setImageIndex(i)} aria-label={`Show product image ${i + 1}`} className={`h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-secondary sm:h-24 sm:w-full ${i === imageIndex ? 'border-primary' : 'border-transparent'}`}><CloudinaryImage src={image.url} alt="" className="h-full w-full object-contain"/></button>)}</div>}
        <div className={`order-1 flex aspect-square w-full max-w-[68vh] items-center justify-center justify-self-center overflow-hidden bg-transparent ${hasMultipleImages ? 'sm:order-2' : ''}`}><CloudinaryImage src={productImages[imageIndex]?.url || productImages[0].url} alt={productImages[imageIndex]?.altText || product.name} className="h-full w-full object-contain object-center"/></div>
      </div>
      <div className="lg:sticky lg:top-20 lg:h-fit"><div className="flex items-baseline gap-2"><p className="text-sm font-bold uppercase tracking-[.12em]">{product.brand}</p><p className="text-xs text-muted-foreground">{product.subcategory?.name}</p></div><h1 className="mt-2 max-w-2xl text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{product.name}</h1><div className="mt-2 flex items-center gap-3"><span aria-label={`${Number(ratingValue).toFixed(1)} out of 5 stars. ${sampleRating ? 'Sample/demo rating; not based on customer reviews.' : `${ratingCount} customer reviews.`}`} title={sampleRating ? 'Sample/demo rating; not based on customer reviews.' : undefined} className="inline-flex items-center gap-1 text-sm"><Star size={16} fill="currentColor" className="text-accent"/>{Number(ratingValue).toFixed(1)}</span>{!sampleRating && <button onClick={() => { setActiveTab('reviews'); document.getElementById('product-content')?.scrollIntoView({ behavior: 'smooth' }); }} className="text-sm text-muted-foreground underline">{ratingCount} reviews</button>}</div>
        <div className="mt-3 border-b pb-3"><div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="text-2xl font-semibold">{money(selectedPrice, product.currency)}</span>{discountPercent != null && <><span className="text-sm text-muted-foreground line-through">{money(priceVariant.priceMinorUnits, product.currency)}</span><span className="text-sm font-semibold text-accent">{discountPercent}% OFF</span></>}</div><p className="mt-1 text-xs text-muted-foreground">Inclusive of applicable taxes</p></div>
        <div className="mt-3"><div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">Color {color && <span className="font-normal text-muted-foreground">/ {color}</span>}</h2></div><div className="flex flex-wrap gap-2">{colors.map((item) => <button key={item.color} onClick={() => setColor(color === item.color ? '' : item.color)} aria-label={`Select ${item.color}`} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm ${color === item.color ? 'border-primary bg-accent text-accent-foreground' : ''}`}>{item.color}</button>)}</div></div>
        <div className="mt-3"><div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">Select size</h2><span className="text-xs text-muted-foreground">Size guide</span></div><div className="flex flex-wrap gap-2">{sizes.map((item) => <button key={item} onClick={() => setSize(size === item ? '' : item)} className={`min-h-11 min-w-12 rounded-xl border px-3 text-sm ${size === item ? 'border-primary bg-accent text-accent-foreground' : ''}`}>{item}</button>)}</div></div>
        {selected && <p className={`mt-2 flex items-center gap-2 text-sm ${selected.available ? 'text-success' : 'text-destructive'}`}>{selected.available ? <><Check size={16}/> In stock · {selected.stock} available</> : 'Currently out of stock'}</p>}
        <div className="mt-4 flex gap-3"><select aria-label="Quantity" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="min-h-12 rounded-full border bg-card px-4" >{Array.from({ length: Math.min(selected?.stock || 1, 5) }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select><Button className="min-h-14 flex-1 text-base font-bold uppercase tracking-wide shadow-md hover:shadow-lg" disabled={!selected || !selected.available || addingToCart} onClick={() => void handleAddToBag()}><ShoppingBag size={19}/> Add to bag</Button><button type="button" disabled={auth.status === 'unknown' || auth.status === 'error' || addingToWishlist || removingFromWishlist} onClick={() => void handleAddToWishlist()} aria-label={inWishlist ? 'Remove from wishlist' : isAuthenticated ? 'Add to wishlist' : 'Sign in to save this product'} aria-pressed={inWishlist} className="grid min-h-12 min-w-12 place-items-center rounded-full border hover:text-primary"><Heart size={19} fill={inWishlist ? 'currentColor' : 'none'}/></button></div>
        <p className="mt-2 text-xs leading-4 text-muted-foreground">{isAuthenticated ? 'Stock is checked securely at checkout.' : 'Sign in to add this product to your bag. Stock is checked securely at checkout.'}</p>
        {product.seller && <p className="mt-3 border-t pt-3 text-sm">Sold by <span className="font-semibold">{product.seller.shopName}</span></p>}
      </div>
    </div>
    <section id="product-content" className="mt-14 border-t pt-8"><div className="mb-7 flex gap-6 border-b"><button onClick={() => setActiveTab('details')} className={`pb-3 text-sm font-semibold ${activeTab === 'details' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`}>Description</button><button onClick={() => setActiveTab('reviews')} className={`pb-3 text-sm font-semibold ${activeTab === 'reviews' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`}>Reviews ({displayedReviewCount})</button></div>
      {activeTab === 'details' ? <p className="max-w-3xl whitespace-pre-line text-sm leading-7 text-muted-foreground">{product.description}</p> : <div className="max-w-3xl">{displayedReviews.length ? <div className="divide-y">{displayedReviews.map((review) => <article key={review.id} className="py-5"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{review.user?.name || 'Verified customer'}</p><span className="inline-flex items-center gap-1 text-sm">{review.rating}<Star size={13} fill="currentColor" className="text-accent"/></span></div>{review.title && <h3 className="mt-2 text-sm font-semibold">{review.title}</h3>}<p className="mt-1 text-sm leading-6 text-muted-foreground">{review.body}</p>{!review.demo && 'createdAt' in review && <time className="mt-2 block text-xs text-muted-foreground">{new Date(review.createdAt).toLocaleDateString()}</time>}</article>)}</div> : <StatePanel kind="empty" title="No reviews yet" message="Be the first to share how this piece works for you."/>}</div>}</section>
    {relatedItems.length > 0 && <section className="py-12"><SectionHeading title="You may also like" eyebrow="Keep exploring"/><div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{relatedItems.map((item) => <ProductCard key={item.id} product={item}/>)}</div></section>}
  </div>;
}
