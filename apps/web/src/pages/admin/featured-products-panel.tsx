import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useGetProductsQuery } from '@/features/catalog/catalog.api';
import { useSetFeaturedProductMutation } from '@/features/admin/featured-products.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountState } from '@/components/account/account-ui';
import { CloudinaryImage } from '@/components/cloudinary-image';

export function FeaturedProductsPanel() {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const { data, isLoading, isError, refetch } = useGetProductsQuery({
    page: 1,
    limit: 20,
    sort: 'latest',
    q: search || undefined,
  });
  const [setFeatured, { isLoading: isSaving }] = useSetFeaturedProductMutation();

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(query.trim());
  };
  const toggleFeatured = async (productId: string, isFeatured: boolean) => {
    try {
      await setFeatured({ productId, isFeatured: !isFeatured }).unwrap();
      toast.success(isFeatured ? 'Removed from featured products.' : 'Added to featured products.');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not update featured products.'));
    }
  };

  return <section className="mt-6 rounded-2xl border bg-card p-5">
    <div>
      <h2 className="text-lg font-semibold">Featured products</h2>
      <p className="mt-1 text-sm text-muted-foreground">Choose approved products to feature on the homepage.</p>
    </div>
    <form onSubmit={submitSearch} className="mt-4 flex gap-2">
      <label className="sr-only" htmlFor="featured-product-search">Search approved products</label>
      <input id="featured-product-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search approved products" className="min-h-10 flex-1 rounded-xl border bg-background px-3 text-sm"/>
      <button className="rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground">Search</button>
    </form>
    {isLoading ? <p className="py-6 text-sm text-muted-foreground">Loading approved products…</p>
      : isError ? <AccountState error title="Featured products unavailable" message="Could not load approved products." retry={refetch}/>
        : !data?.items.length ? <p className="py-6 text-sm text-muted-foreground">No approved products match this search.</p>
          : <ul className="mt-4 divide-y">
            {data.items.map((product) => <li key={product.id} className="flex flex-wrap items-center gap-3 py-3">
              <CloudinaryImage src={product.images[0]?.url} alt="" className="h-14 w-14 rounded-lg bg-background object-contain"/>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{product.name}</p>
                <p className="truncate text-xs text-muted-foreground">{product.brand || 'Unbranded'} · {product.category?.name}</p>
              </div>
              <button type="button" disabled={isSaving} aria-pressed={Boolean(product.isFeatured)} onClick={() => void toggleFeatured(product.id, Boolean(product.isFeatured))} className={`min-h-9 rounded-full border px-4 text-xs font-semibold disabled:opacity-50 ${product.isFeatured ? 'border-primary bg-primary text-primary-foreground' : 'bg-background'}`}>
                {product.isFeatured ? 'Featured' : 'Feature product'}
              </button>
            </li>)}
          </ul>}
  </section>;
}
