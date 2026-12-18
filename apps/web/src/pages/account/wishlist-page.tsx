import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAddCartItemMutation, useGetWishlistQuery, useRemoveWishlistProductMutation } from '@/features/account/account.api';
import type { WishlistProduct } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState, PaginationControls } from '@/components/account/account-ui';
import { CloudinaryImage } from '@/components/cloudinary-image';
import { Button } from '@/components/ui/storefront';

const price = (minor: number, currency = 'INR') => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency,
  maximumFractionDigits: 0,
}).format(minor / 100);

export function WishlistPage() {
  const [page, setPage] = useState(1);
  const { currentData: data, isLoading, isFetching, isError, refetch } = useGetWishlistQuery({ page, limit: 12 });
  const [removeProduct] = useRemoveWishlistProductMutation();
  const [addToCart] = useAddCartItemMutation();
  const [moving, setMoving] = useState('');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  if (isLoading || (isFetching && !data)) return <AccountSkeleton/>;
  if (isError || !data) return <AccountState error title="Wishlist unavailable" message="We couldn’t load your saved pieces." retry={refetch}/>;

  const move = async (product: WishlistProduct) => {
    const variant = product.variants.find((item) => item.id === selectedVariants[product.id]);
    if (!variant || !variant.available || variant.stock < 1) {
      toast.error('Choose an in-stock size and color first.');
      return;
    }
    setMoving(product.id);
    try {
      await addToCart({ productId: product.id, variantId: variant.id, quantity: 1 }).unwrap();
      await removeProduct(product.id).unwrap();
      toast.success('Moved to your bag.');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not move this product to your bag.'));
    } finally {
      setMoving('');
    }
  };

  const remove = async (id: string) => {
    try {
      await removeProduct(id).unwrap();
      toast.success('Removed from wishlist.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  const items = data.data.items;
  return <AccountPanel title="Your wishlist" eyebrow={`${data.data.pagination.total} saved pieces`}>
    {!items.length
      ? <><AccountState title="Your wishlist is ready" message="Save pieces you love while browsing. They’ll be waiting here."/>{page > 1 && <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>}</>
      : <>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 sm:gap-4">
          {items.map((product) => {
            const variant = product.variants.find((item) => item.id === selectedVariants[product.id]);
            const lowestPrice = [...product.variants].sort((a, b) => (a.discountPriceMinorUnits ?? a.priceMinorUnits) - (b.discountPriceMinorUnits ?? b.priceMinorUnits))[0];
            const amount = variant?.discountPriceMinorUnits ?? variant?.priceMinorUnits ?? lowestPrice?.discountPriceMinorUnits ?? lowestPrice?.priceMinorUnits ?? 0;
            const inStockVariants = product.variants.filter((item) => item.available && item.stock > 0);

            return <article key={product.id} className="group overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary/25">
              <Link to={`/product/${encodeURIComponent(product.slug)}`} className="block">
                <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#f6f6f5]">
                  <CloudinaryImage src={product.images?.[0]?.url} alt={product.images?.[0]?.altText || product.name} className="h-full w-full object-contain object-center" loading="lazy"/>
                </div>
                <div className="px-3 pb-3 pt-3 sm:px-4">
                  <p className="mb-1 truncate text-[9px] font-bold uppercase tracking-[.12em] text-muted-foreground sm:text-[10px]">{product.brand}</p>
                  <h2 className="line-clamp-2 min-h-10 text-xs font-semibold leading-5 text-foreground sm:text-sm">{product.name}</h2>
                  <p className="mt-2 text-sm font-bold text-foreground sm:text-base">{price(amount, product.currency)}</p>
                  <p className={`mt-1 text-[10px] font-medium ${variant || inStockVariants.length ? 'text-success' : 'text-muted-foreground'}`}>{variant ? `${variant.color} · ${variant.size} · In stock` : inStockVariants.length ? 'Choose an available variant' : 'Out of stock'}</p>
                </div>
              </Link>
              <div className="space-y-2 border-t border-border p-3">
                <label className="block text-xs font-medium text-foreground">Size and color
                  <select disabled={!inStockVariants.length} value={selectedVariants[product.id] || ''} onChange={(event) => setSelectedVariants((current) => ({ ...current, [product.id]: event.target.value }))} className="mt-1 min-h-10 w-full rounded-xl border bg-background px-3 text-xs">
                    <option value="">Select a variant</option>
                    {inStockVariants.map((item) => <option key={item.id} value={item.id}>{item.size} · {item.color} · {item.stock} left</option>)}
                  </select>
                </label>
                <div className="flex gap-2">
                  <Button disabled={!variant?.available || moving === product.id} onClick={() => void move(product)} className="min-h-10 flex-1 px-3 text-xs">
                    <ShoppingBag size={15}/>{moving === product.id ? 'Moving…' : 'Move to bag'}
                  </Button>
                  <button aria-label={`Remove ${product.name} from wishlist`} onClick={() => void remove(product.id)} className="grid min-h-10 min-w-10 place-items-center rounded-full border text-muted-foreground hover:text-destructive">
                    <Trash2 size={16}/>
                  </button>
                </div>
              </div>
            </article>;
          })}
        </div>
        <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>
      </>}
    <Link to="/products" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">Keep browsing <ArrowRight size={16}/><Heart size={16}/></Link>
  </AccountPanel>;
}
