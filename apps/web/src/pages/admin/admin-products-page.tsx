import { useState } from 'react';
import { toast } from 'sonner';
import {
  useGetPendingProductsQuery,
  useRemoveAdminProductMutation,
  useReviewProductMutation,
} from '@/features/admin/admin.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState, PaginationControls } from '@/components/account/account-ui';
import { CloudinaryImage } from '@/components/cloudinary-image';
import { Button, Pill } from '@/components/ui/storefront';
import { FeaturedProductsPanel } from './featured-products-panel';

export function AdminProductsPage() {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState('');
  const { currentData: data, isLoading, isFetching, isError, refetch } = useGetPendingProductsQuery({
    page,
    limit: 15,
    q: search || undefined,
    sort: 'oldest',
  });
  const [review, { isLoading: reviewing }] = useReviewProductMutation();
  const [remove, { isLoading: removing }] = useRemoveAdminProductMutation();

  if (isLoading || (isFetching && !data)) return <AccountSkeleton/>;
  if (isError || !data) return <AccountState error title="Moderation queue unavailable" message="Could not load pending products." retry={refetch}/>;

  const decide = async (id: string, decision: 'approved' | 'rejected') => {
    const reason = decision === 'rejected' ? window.prompt('Reason for rejecting this product:') || '' : '';
    if (decision === 'rejected' && reason.trim().length < 1) return;
    try {
      await review({ id, decision, reason }).unwrap();
      toast.success(`Product ${decision}.`);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };
  const removeProduct = async (id: string) => {
    const reason = window.prompt('Reason for removing this product:') || '';
    if (reason.trim().length < 3) return;
    try {
      await remove({ id, reason }).unwrap();
      toast.success('Product removed.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  return <>
    <AccountPanel title="Product moderation" eyebrow={`${data.data.pagination.total} products awaiting review`}>
      <form onSubmit={(event) => { event.preventDefault(); setSearch(query.trim()); setPage(1); }} className="mb-5 flex gap-2">
        <label className="sr-only" htmlFor="pending-product-search">Search pending products</label>
        <input id="pending-product-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search pending products" className="min-h-11 flex-1 rounded-xl border bg-background px-3 text-sm"/>
        <button className="rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground">Search</button>
      </form>
      {!data.data.items.length ? <><AccountState title="Queue is clear" message="New seller submissions will appear here."/>{page > 1 && <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>}</> : <>
        <div className="space-y-3">
          {data.data.items.map((product) => <article key={product.id} className="rounded-2xl border p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{product.name}</h2>
                <p className="text-xs text-muted-foreground">{product.brand} · {product.seller?.shopName || product.seller?.storeName || 'Seller'} · {new Date(product.createdAt).toLocaleDateString()}</p>
              </div>
              <Pill>{product.approvalStatus}</Pill>
              <button type="button" onClick={() => setExpanded(expanded === product.id ? '' : product.id)} className="min-h-10 rounded-full border px-4 text-xs font-semibold">Review</button>
            </div>
            {expanded === product.id&&<div className="mt-4 rounded-xl bg-secondary/50 p-4">
              <p className="text-sm">{product.description}</p>
              <p className="mt-2 text-xs text-muted-foreground">{product.audience} · {product.category?.name} / {product.subcategory?.name} · Variants: {product.variants?.length || 0}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.images?.slice(0, 5).map((image, index) => <CloudinaryImage key={index} src={image.url} alt={image.altText || product.name} className="h-20 w-16 rounded-lg object-cover"/>)}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button disabled={reviewing} onClick={() => void decide(product.id, 'approved')} className="min-h-10 bg-primary px-4 text-xs">Approve</Button>
                <Button disabled={reviewing} onClick={() => void decide(product.id, 'rejected')} className="min-h-10 bg-destructive px-4 text-xs">Reject</Button>
                <button type="button" disabled={removing} onClick={() => void removeProduct(product.id)} className="min-h-10 rounded-full border px-4 text-xs font-semibold text-destructive">Remove</button>
              </div>
            </div>}
          </article>)}
        </div>
        <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>
      </>}
    </AccountPanel>
    <FeaturedProductsPanel/>
  </>;
}
