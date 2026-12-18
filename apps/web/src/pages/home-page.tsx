import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BadgePercent, ChevronLeft, ChevronRight, Headphones, HeartHandshake, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router';
import { useGetProductsQuery } from '@/features/catalog/catalog.api';
import type { Product } from '@/features/catalog/catalog.types';
import { ProductCard } from '@/components/product-card';
import { CloudinaryImage } from '@/components/cloudinary-image';
import { SectionHeading, SkeletonCards, StatePanel } from '@/components/ui/storefront';

type FashionBanner = {
  title: string;
  label: string;
  image: string;
  to: string;
};

const fashionBanners: FashionBanner[] = [
  {
    title: 'Fashion Sale',
    label: 'Fashion sale',
    image: '/images/modernbanner.png',
    to: '/products?sort=deals',
  },
  {
    title: 'Unstitched Suits',
    label: 'Women',
    image: '/images/banner2-wide.png',
    to: '/products?audience=WOMEN',
  },
  {
    title: 'Women’s Edit',
    label: 'Women',
    image: '/images/banner4.jpg',
    to: '/products?audience=WOMEN',
  },
];

function LatestArrivalsSection({ products, isLoading, isError, refetch }: {
  products: Product[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}) {
  return <section className="py-8 sm:py-10">
    <SectionHeading title="Latest arrivals" eyebrow="New to the marketplace" action={{ label: 'View all', to: '/products?sort=latest' }}/>
    {isLoading ? <SkeletonCards count={4}/> : isError ? <StatePanel kind="error" title="Could not load this edit" message="Please try again in a moment." retry={refetch}/> : products.length
      ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">{products.map((product) => <ProductCard key={product.id} product={product}/>)}</div>
      : <StatePanel kind="empty" title="A fresh edit is on its way" message="Check back soon for new pieces."/>}
  </section>;
}

function ProductRailSkeleton() {
  return <div role="status" aria-label="Loading deals" className="flex gap-4 overflow-hidden pb-2">
    {Array.from({ length: 4 }, (_, index) => <div key={index} className="w-[76%] min-w-[220px] max-w-[300px] shrink-0 rounded-2xl border bg-card p-3 sm:w-[40%] lg:w-[24%]">
      <div className="aspect-square animate-pulse rounded-lg bg-secondary"/>
      <div className="mt-4 h-3 w-1/3 animate-pulse rounded bg-secondary"/>
      <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-secondary"/>
      <div className="mt-5 h-9 animate-pulse rounded-md bg-secondary"/>
    </div>)}
  </div>;
}

function TopDealsSection({ products, isLoading, isError, refetch }: {
  products: Product[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const scrollRail = (direction: -1 | 1) => {
    if (railRef.current) railRef.current.scrollBy({ left: direction * railRef.current.clientWidth * 0.8, behavior: 'smooth' });
  };
  return <section className="py-8 sm:py-10">
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent/10 text-accent"><BadgePercent size={22} aria-hidden="true"/></span>
        <div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-primary">Limited-time picks</p><h2 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">Top deals</h2></div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link to="/products?sort=deals" className="hidden text-xs font-bold text-primary hover:underline sm:inline-flex sm:text-sm">View all <ArrowRight size={15} className="ml-1"/></Link>
        <button type="button" aria-label="Scroll deals left" onClick={() => scrollRail(-1)} className="grid h-9 w-9 place-items-center rounded-full border bg-card text-foreground transition hover:bg-secondary"><ChevronLeft size={18}/></button>
        <button type="button" aria-label="Scroll deals right" onClick={() => scrollRail(1)} className="grid h-9 w-9 place-items-center rounded-full border bg-card text-foreground transition hover:bg-secondary"><ChevronRight size={18}/></button>
      </div>
    </div>
    {isLoading ? <ProductRailSkeleton/> : isError ? <StatePanel kind="error" title="Could not load this edit" message="Please try again in a moment." retry={refetch}/> : products.length
      ? <div ref={railRef} aria-label="Top deal products" className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-4 sm:gap-4">
        {products.map((product) => <div key={product.id} className="w-[76%] min-w-[220px] max-w-[300px] shrink-0 snap-start sm:w-[40%] lg:w-[24%]"><ProductCard product={product}/></div>)}
      </div>
      : <StatePanel kind="empty" title="A fresh edit is on its way" message="Check back soon for new pieces."/>}
    <Link to="/products?sort=deals" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline sm:hidden">View all deals <ArrowRight size={14}/></Link>
  </section>;
}

function TrendingProductsSection({ products, isLoading, isError, refetch }: {
  products: Product[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeProduct = products.length ? products[activeIndex % products.length] : undefined;
  const move = (direction: -1 | 1) => {
    setActiveIndex((index) => products.length ? (index + direction + products.length) % products.length : 0);
  };
  return <section className="my-6 overflow-hidden rounded-xl border border-border bg-card p-3 text-foreground sm:my-8 sm:p-4">
    <div className="grid w-full items-start gap-3 sm:grid-cols-[minmax(0,1fr)_210px] sm:gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <div className="mb-3">
          <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-muted-foreground">Popular with the community</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <h2 className="text-2xl font-semibold sm:text-3xl">Trending products</h2>
            <Link to="/products?sort=popular" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline sm:text-sm">View all <ArrowRight size={15}/></Link>
          </div>
        </div>
        {isLoading ? <div className="flex flex-col justify-start"><div className="h-3 w-28 animate-pulse rounded bg-secondary"/><div className="mt-2 h-8 w-3/4 animate-pulse rounded bg-secondary"/><div className="mt-2 h-4 w-1/2 animate-pulse rounded bg-secondary"/></div>
          : isError ? <StatePanel kind="error" title="Could not load this edit" message="Please try again in a moment." retry={refetch}/>
            : activeProduct ? <div>
              <p className="text-sm font-medium text-muted-foreground">Trending pick <span className="ml-2 font-semibold text-primary">{String(activeIndex % products.length + 1).padStart(2, '0')} / {String(products.length).padStart(2, '0')}</span></p>
              <h3 className="mt-2 max-w-xl text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{activeProduct.name}</h3>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">A popular find from across the marketplace. Explore the details or browse more community favorites.</p>
              <div className="mt-3 flex items-center gap-2">
                <button type="button" aria-label="Show previous trending product" onClick={() => move(-1)} disabled={products.length < 2} className="grid h-9 w-9 place-items-center rounded-full border border-border text-foreground transition hover:bg-secondary disabled:opacity-40"><ChevronLeft size={18}/></button>
                <button type="button" aria-label="Show next trending product" onClick={() => move(1)} disabled={products.length < 2} className="grid h-9 w-9 place-items-center rounded-full border border-border text-foreground transition hover:bg-secondary disabled:opacity-40"><ChevronRight size={18}/></button>
              </div>
            </div>
              : <div className="rounded-lg border border-dashed px-5 py-8 text-center text-sm text-muted-foreground">A fresh edit is on its way. Check back soon for new pieces.</div>}
      </div>
      {isLoading ? <div className="aspect-square w-full max-w-[360px] justify-self-center animate-pulse rounded-xl bg-secondary sm:max-w-[210px] lg:mr-[4%] lg:aspect-[1.15/1] lg:max-w-none lg:justify-self-stretch"/>
        : activeProduct && !isError ? <div className="w-full max-w-[360px] justify-self-center sm:max-w-[210px] lg:mr-[4%] lg:aspect-[1.15/1] lg:max-w-none lg:justify-self-stretch"><ProductCard product={activeProduct} layout="wide"/></div> : null}
    </div>
  </section>;
}

const benefits = [
  { icon: Truck, title: 'Free delivery', copy: 'On qualifying orders' },
  { icon: ShieldCheck, title: 'Secure payments', copy: 'Safe and protected' },
  { icon: RotateCcw, title: 'Easy returns', copy: 'Hassle-free support' },
  { icon: Headphones, title: 'Here to help', copy: 'Friendly customer care' },
  { icon: BadgePercent, title: 'Fresh offers', copy: 'Find your next deal' },
];

export function HomePage() {
  const [bannerIndex, setBannerIndex] = useState(0);
  const [autoplayResetToken, setAutoplayResetToken] = useState(0);
  const bannerTouchStartX = useRef<number | null>(null);
  const latestQuery = useGetProductsQuery({ page: 1, limit: 20, sort: 'latest' });
  const dealsQuery = useGetProductsQuery({ page: 1, limit: 20, sort: 'deals' });
  const trendingQuery = useGetProductsQuery({ page: 1, limit: 20, sort: 'popular' });
  const shownProductIds = new Set<string>();
  const selectUnique = (products: Product[] | undefined, limit = 5) => {
    const selected: Product[] = [];
    for (const product of products || []) {
      if (shownProductIds.has(product.id)) continue;
      shownProductIds.add(product.id);
      selected.push(product);
      if (selected.length === limit) break;
    }
    return selected;
  };
  const latestProducts = selectUnique(latestQuery.data?.items, 4);
  const dealProducts = selectUnique(dealsQuery.data?.items);
  const trendingProducts = selectUnique(trendingQuery.data?.items);
  const showBanner = (index: number, manual = false) => {
    setBannerIndex((index + fashionBanners.length) % fashionBanners.length);
    if (manual) setAutoplayResetToken((current) => current + 1);
  };
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBannerIndex((current) => (current + 1) % fashionBanners.length);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [bannerIndex, autoplayResetToken]);
  return <div>
    <section
      aria-label="Featured fashion collections"
      onTouchStart={(event) => { bannerTouchStartX.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => {
        if (bannerTouchStartX.current === null) return;
        const distance = bannerTouchStartX.current - event.changedTouches[0].clientX;
        bannerTouchStartX.current = null;
        if (Math.abs(distance) >= 40) showBanner(bannerIndex + (distance > 0 ? 1 : -1), true);
      }}
      className="relative isolate -mx-4 -mt-4 aspect-[1920/820] w-[calc(100%+2rem)] max-w-[1920px] touch-pan-y overflow-hidden bg-[#f4f2ef] sm:-mx-6 sm:-mt-6 sm:w-[calc(100%+3rem)] lg:-mx-8 lg:w-[calc(100%+4rem)]"
    >
      {fashionBanners.map((banner, index) => <Link
        key={banner.image}
        to={banner.to}
        aria-label={`Shop ${banner.label}`}
        aria-hidden={index !== bannerIndex}
        tabIndex={index === bannerIndex ? 0 : -1}
        className={`absolute inset-0 transition-opacity duration-[800ms] ease-in-out motion-reduce:transition-none ${index === bannerIndex ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      >
          <CloudinaryImage
            src={banner.image}
            alt={banner.title}
            loading={index === 0 ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={index === 0 ? 'high' : 'auto'}
            className="absolute inset-0 h-full w-full object-cover object-center"
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
          />
        </Link>)}
      <div className="absolute bottom-7 left-1/2 flex -translate-x-1/2 gap-2 sm:bottom-10">
        {fashionBanners.map((banner, index) => (
          <button key={banner.image} type="button" aria-label={`Show ${banner.label} banner`} onClick={() => showBanner(index, true)} className={`h-1.5 rounded-full transition-all ${index === bannerIndex ? 'w-8 bg-accent' : 'w-1.5 bg-primary/40 hover:bg-primary/70'}`} />
        ))}
      </div>
    </section>

    <section aria-label="Marketplace benefits" className="-mx-4 grid grid-cols-2 gap-y-4 border-b bg-card px-4 py-5 sm:-mx-6 sm:grid-cols-3 sm:px-6 lg:-mx-8 lg:grid-cols-5 lg:px-8">{benefits.map(({ icon: Icon, title, copy }) => <div key={title} className="flex items-center gap-3 px-2 sm:justify-center"><Icon size={26} strokeWidth={2} className="shrink-0 text-primary"/><div><p className="text-xs font-bold text-foreground sm:text-sm">{title}</p><p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">{copy}</p></div></div>)}</section>

    <section className="py-8 sm:py-10">
      <div className="mb-5 flex items-end justify-between">
        <div><p className="mb-1 text-[11px] font-bold uppercase tracking-[.18em] text-primary">Shop by category</p><h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">Find your fit</h2></div>
        <Link className="text-xs font-bold text-primary sm:text-sm" to="/products">Explore all <ArrowRight className="ml-1 inline" size={15}/></Link>
      </div>
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { title: 'Men', audience: 'MEN', image: '/images/men-cat.jpg', note: 'Everyday essentials' },
          { title: 'Women', audience: 'WOMEN', image: '/images/women-cat.jpg', note: 'New season, new mood' },
          { title: 'Kids', audience: 'KIDS', image: '/images/kidsfind.jpg', note: 'Made for play' },
        ].map((item) => <Link to={`/products?audience=${item.audience}`} key={item.audience} className="group relative isolate flex aspect-[4/5] items-end overflow-hidden rounded-xl bg-secondary p-3 text-white sm:rounded-2xl sm:p-5 sm:aspect-[4/5]">
          <img loading="lazy" decoding="async" src={item.image} alt="" className={`absolute inset-0 -z-20 h-full w-full object-cover transition duration-700 group-hover:scale-105 ${item.audience === 'KIDS' ? 'object-center' : 'object-bottom'}`}/>
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/15 to-transparent"/>
          <div><p className="hidden text-[10px] uppercase tracking-[.16em] text-white/75 sm:block">{item.note}</p><h3 className="text-base font-bold sm:mt-1 sm:text-2xl">{item.title}</h3></div>
          <ArrowRight size={17} className="ml-auto"/>
        </Link>)}
      </div>
    </section>

    <LatestArrivalsSection products={latestProducts} isLoading={latestQuery.isLoading} isError={latestQuery.isError} refetch={latestQuery.refetch}/>

    <section className="my-5 overflow-hidden rounded-xl border border-border bg-card px-5 py-8 sm:px-10 sm:py-10"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-muted-foreground">A little something extra</p><h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Good finds. Better prices.</h2><p className="mt-2 max-w-xl text-sm text-muted-foreground">Explore fresh styles and offers from the TrendFusion marketplace.</p></div><Link to="/products?sort=deals" className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground sm:self-center">Shop the offers <ArrowRight size={16}/></Link></div></section>

    <TopDealsSection products={dealProducts} isLoading={dealsQuery.isLoading} isError={dealsQuery.isError} refetch={dealsQuery.refetch}/>
    <TrendingProductsSection products={trendingProducts} isLoading={trendingQuery.isLoading} isError={trendingQuery.isError} refetch={trendingQuery.refetch}/>
    <section className="mb-8 rounded-2xl border bg-card px-5 py-7 sm:px-10"><div className="mx-auto max-w-2xl text-center"><HeartHandshake className="mx-auto text-primary" size={28}/><h2 className="mt-3 text-xl font-bold text-foreground">Independent style, all in one place.</h2><p className="mt-2 text-sm text-muted-foreground">Discover thoughtful pieces from marketplace sellers and find something that feels like you.</p><Link to="/products" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary">Explore TrendFusion <ArrowRight size={16}/></Link></div></section>
  </div>;
}
