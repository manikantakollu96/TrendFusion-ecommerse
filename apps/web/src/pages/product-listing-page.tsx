import { useMemo, useState } from 'react';
import { ArrowDownUp, Filter, RotateCcw, X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useGetCategoriesQuery, useGetProductsQuery } from '@/features/catalog/catalog.api';
import { getSizeOptions } from '@/features/catalog/size-options';
import type { Audience } from '@/features/catalog/catalog.types';
import { ProductCard } from '@/components/product-card';
import { SkeletonCards, StatePanel } from '@/components/ui/storefront';
import { PaginationControls } from '@/components/account/account-ui';

const audiences: Audience[] = ['MEN', 'WOMEN', 'KIDS'];
const colors = ['Black', 'White', 'Blue', 'Green', 'Red', 'Beige'];
const minor = (value: string) => value ? Math.round(Number(value) * 100) : undefined;

export function ProductListingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobilePanel, setMobilePanel] = useState<'filter' | 'sort' | null>(null);
  const [minPrice, setMinPrice] = useState(searchParams.has('minPrice') ? String(Number(searchParams.get('minPrice')) / 100) : '');
  const [maxPrice, setMaxPrice] = useState(searchParams.has('maxPrice') ? String(Number(searchParams.get('maxPrice')) / 100) : '');
  const audience = searchParams.get('audience') as Audience | null;
  const sizes = getSizeOptions(audience);
  const category = searchParams.get('category') || '';
  const subcategory = searchParams.get('subcategory') || '';
  const size = searchParams.get('size') || '';
  const color = searchParams.get('color') || '';
  const rating = Number(searchParams.get('rating') || '0');
  const requestedPage = Number(searchParams.get('page') || '1');
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const sort = (searchParams.get('sort') || 'oldest') as 'oldest' | 'latest' | 'popular' | 'price_asc' | 'price_desc' | 'deals';
  const { data: categoriesData } = useGetCategoriesQuery(audience || undefined);
  const activeCategory = categoriesData?.categories.find((item) => item.id === category);
  const query = useMemo(() => ({ page, limit: 16, audience: audience || undefined, category: category || undefined, subcategory: subcategory || undefined, size: size || undefined, color: color || undefined, minPrice: searchParams.has('minPrice') ? Number(searchParams.get('minPrice')) : undefined, maxPrice: searchParams.has('maxPrice') ? Number(searchParams.get('maxPrice')) : undefined, q: searchParams.get('q') || undefined, featured: searchParams.get('featured') === 'true' ? true : undefined, rating: rating || undefined, sort }), [page, audience, category, subcategory, size, color, searchParams, rating, sort]);
  const { currentData: data, isLoading, isFetching, isError, refetch } = useGetProductsQuery(query);

  const setFilter = (key: string, value?: string) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'audience') next.delete('size');
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setSearchParams(next);
  };
  const setCategory = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('category', value); else next.delete('category');
    next.delete('subcategory');
    next.delete('page');
    setSearchParams(next);
  };
  const applyPriceRange = () => {
    const next = new URLSearchParams(searchParams);
    const low = minor(minPrice);
    const high = minor(maxPrice);
    low ? next.set('minPrice', String(low)) : next.delete('minPrice');
    high ? next.set('maxPrice', String(high)) : next.delete('maxPrice');
    next.delete('page');
    setSearchParams(next);
  };
  const clearFilters = () => {
    setMinPrice('');
    setMaxPrice('');
    setSearchParams({});
  };
  const visibleProducts = data?.items || [];
  const activeFilterCount = [audience, category, subcategory, searchParams.has('minPrice') || searchParams.has('maxPrice'), rating > 0, size, color].filter(Boolean).length;
  const renderFilterFields = (mobile: boolean) => {
    const prefix = mobile ? 'mobile-filter' : 'filter';
    const labelClass = mobile ? 'block text-xs font-semibold text-foreground' : 'sr-only';
    const selectClass = mobile
      ? 'h-11 w-full rounded-xl border bg-background px-3 text-sm font-medium'
      : 'h-9 max-w-full rounded-full border bg-background px-3 pr-7 text-xs font-medium';
    return <>
      <div className="space-y-1 sm:contents">
        <label className={labelClass} htmlFor={`${prefix}-audience`}>Department</label>
        <select id={`${prefix}-audience`} aria-label="Department filter" value={audience || ''} onChange={(event) => setFilter('audience', event.target.value)} className={selectClass}>
          <option value="">Department</option>
          {audiences.map((item) => <option key={item} value={item}>{item.charAt(0) + item.slice(1).toLowerCase()}</option>)}
        </select>
      </div>

      <div className="space-y-1 sm:contents">
        <label className={labelClass} htmlFor={`${prefix}-category`}>Category</label>
        <select id={`${prefix}-category`} aria-label="Category filter" value={category} onChange={(event) => setCategory(event.target.value)} className={selectClass}>
          <option value="">Category</option>
          {categoriesData?.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div>

      {activeCategory?.subcategories?.length ? <div className="space-y-1 sm:contents">
        <label className={labelClass} htmlFor={`${prefix}-subcategory`}>Subcategory</label>
        <select id={`${prefix}-subcategory`} aria-label="Subcategory filter" value={subcategory} onChange={(event) => setFilter('subcategory', event.target.value)} className={selectClass}>
          <option value="">Subcategory</option>
          {activeCategory.subcategories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div> : null}

      <div className={mobile ? 'space-y-2' : 'contents'}>
        {mobile && <label className={labelClass} htmlFor={`${prefix}-min-price`}>Price range</label>}
        <div role="group" aria-label="Price range" className={mobile ? 'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xl border bg-background p-3 focus-within:ring-2 focus-within:ring-primary/30' : 'flex h-9 items-center gap-1.5 rounded-full border bg-background px-2 focus-within:ring-2 focus-within:ring-primary/30'}>
          <input id={`${prefix}-min-price`} aria-label="Minimum price" inputMode="numeric" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="Min ₹" className={`${mobile ? 'h-10 min-w-0 w-full rounded-lg px-2' : 'w-16'} border-0 bg-transparent text-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-0`}/>
          <span aria-hidden="true" className="text-xs text-muted-foreground">–</span>
          <input id={`${prefix}-max-price`} aria-label="Maximum price" inputMode="numeric" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Max ₹" className={`${mobile ? 'h-10 min-w-0 w-full rounded-lg px-2' : 'w-16'} border-0 bg-transparent text-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-0`}/>
          <button type="button" onClick={applyPriceRange} className={`${mobile ? 'col-span-3 h-10 w-full rounded-lg text-xs' : 'whitespace-nowrap rounded-full px-2 py-1 text-[10px]'} bg-secondary font-semibold text-secondary-foreground`}>{mobile ? 'Apply price' : 'Apply'}</button>
        </div>
      </div>

      <div className="space-y-1 sm:contents">
        <label className={labelClass} htmlFor={`${prefix}-rating`}>Rating</label>
        <select id={`${prefix}-rating`} aria-label="Rating filter" value={rating || ''} onChange={(event) => setFilter('rating', event.target.value)} className={selectClass}>
          <option value="">Rating</option>
          {[4, 3, 2, 1].map((value) => <option key={value} value={value}>{value}+ stars</option>)}
        </select>
      </div>

      <div className="space-y-1 sm:contents">
        <label className={labelClass} htmlFor={`${prefix}-size`}>Size</label>
        <select id={`${prefix}-size`} aria-label="Size filter" value={size} onChange={(event) => setFilter('size', event.target.value)} className={selectClass}>
          <option value="">Size</option>
          {sizes.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>

      <div className="space-y-1 sm:contents">
        <label className={labelClass} htmlFor={`${prefix}-color`}>Color</label>
        <select id={`${prefix}-color`} aria-label="Color filter" value={color} onChange={(event) => setFilter('color', event.target.value)} className={selectClass}>
          <option value="">Color</option>
          {colors.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
    </>;
  };
  const sortOptions = [
    { value: 'oldest', label: 'Oldest' },
    { value: 'latest', label: 'Newest' },
    { value: 'popular', label: 'Popular' },
    { value: 'deals', label: 'Top deals' },
    { value: 'price_asc', label: 'Price: low to high' },
    { value: 'price_desc', label: 'Price: high to low' },
  ] as const;

  return <div className="py-4 sm:py-8">
    <div role="group" aria-label="Product filters" className="hidden flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 sm:flex sm:p-4">
      {renderFilterFields(false)}
      <button type="button" onClick={clearFilters} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"><RotateCcw size={13}/>Clear filters</button>

      <label className="sr-only" htmlFor="sort-products">Sort products</label>
      <select id="sort-products" aria-label="Sort products" value={sort} onChange={(event) => setFilter('sort', event.target.value)} className="ml-auto h-9 max-w-full rounded-full border bg-background px-3 pr-7 text-xs font-medium">
        <option value="oldest">Sort by: Oldest</option>
        <option value="latest">Sort by: Newest</option>
        <option value="popular">Sort by: Popular</option>
        <option value="deals">Sort by: Top deals</option>
        <option value="price_asc">Price: low to high</option>
        <option value="price_desc">Price: high to low</option>
      </select>
    </div>

    <div className="mb-5 grid grid-cols-2 gap-3 sm:hidden">
      <button type="button" onClick={() => setMobilePanel('filter')} className="inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-xl border bg-card px-3 text-sm font-semibold text-foreground shadow-sm">
        <Filter size={17}/><span>Filter</span>{activeFilterCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] text-primary-foreground">{activeFilterCount}</span>}
      </button>
      <button type="button" onClick={() => setMobilePanel('sort')} className="inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-xl border bg-card px-3 text-sm font-semibold text-foreground shadow-sm"><ArrowDownUp size={17}/><span>Sort</span></button>
    </div>

    {mobilePanel && <div className="fixed inset-0 z-50 sm:hidden">
      <button type="button" aria-label="Close panel" onClick={() => setMobilePanel(null)} className="absolute inset-0 h-full w-full bg-black/45"/>
      <section role="dialog" aria-modal="true" aria-labelledby="mobile-catalog-panel-title" className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col overflow-hidden rounded-t-3xl border border-border bg-background shadow-2xl">
        <header className="flex shrink-0 items-center justify-between border-b px-5 py-4">
          <div><h2 id="mobile-catalog-panel-title" className="text-lg font-semibold">{mobilePanel === 'filter' ? 'Filters' : 'Sort products'}</h2><p className="mt-0.5 text-xs text-muted-foreground">{mobilePanel === 'filter' ? 'Refine your collection' : 'Choose how products are ordered'}</p></div>
          <button type="button" aria-label="Close" onClick={() => setMobilePanel(null)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border bg-card text-foreground"><X size={18}/></button>
        </header>
        {mobilePanel === 'filter' ? <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            <div className="grid gap-4">{renderFilterFields(true)}</div>
          </div>
          <footer className="flex shrink-0 gap-3 border-t bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={clearFilters} className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold text-foreground"><RotateCcw size={15}/>Clear All</button>
            <button type="button" onClick={() => setMobilePanel(null)} className="h-12 min-w-0 flex-1 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">Apply Filters</button>
          </footer>
        </> : <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            <div className="grid gap-2">{sortOptions.map((option) => <button key={option.value} type="button" onClick={() => { setFilter('sort', option.value); setMobilePanel(null); }} className={`min-h-12 rounded-xl border px-4 text-left text-sm font-medium transition ${sort === option.value ? 'border-primary bg-primary/5 text-primary' : 'bg-card text-foreground hover:bg-secondary'}`} aria-pressed={sort === option.value}>{option.label}</button>)}</div>
          </div>
          <footer className="shrink-0 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"><button type="button" onClick={() => setMobilePanel(null)} className="h-12 w-full rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">Close</button></footer>
        </>}
      </section>
    </div>}

    <section className="mt-7">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <p className="text-sm text-muted-foreground">{data?.pagination.total ?? '—'} pieces {audience ? `for ${audience.toLowerCase()}` : ''}</p>
      </div>
      {isLoading || (isFetching && !data) ? <SkeletonCards count={16}/> : isError ? <StatePanel kind="error" title="We couldn’t load the collection" message="Check your connection and try again." retry={refetch}/> : !visibleProducts.length ? <><StatePanel kind="empty" title="No pieces found" message="Try another search or remove a filter to see more of the collection."/>{page > 1 && <PaginationControls page={page} totalPages={data?.pagination.totalPages ?? 0} disabled={isFetching} onChange={(nextPage) => setFilter('page', nextPage === 1 ? undefined : String(nextPage))}/>}</> : <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{visibleProducts.map((product) => <ProductCard key={product.id} product={product}/>)}</div>
        <PaginationControls page={page} totalPages={data?.pagination.totalPages ?? 0} disabled={isFetching} onChange={(nextPage) => setFilter('page', nextPage === 1 ? undefined : String(nextPage))}/>
      </>}
    </section>
  </div>;
}
