import { useEffect, useState, type FormEvent } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { Search, ShoppingBag, UserRound, Menu, X, Heart, Store } from 'lucide-react';
import { BrandName } from '@/components/brand-name';
import { useAppSelector } from '@/app/hooks';
import { useGetProductsQuery } from '@/features/catalog/catalog.api';
import type { Audience, Product } from '@/features/catalog/catalog.types';
import { useGetCartQuery, useGetWishlistQuery } from '@/features/account/account.api';
import { CloudinaryImage } from '@/components/cloudinary-image';
import { ChatWidget } from '@/components/chat-widget';

function SearchSuggestions({ query, products, isFetching, isError, onSelect }: {
  query: string;
  products: Product[];
  isFetching: boolean;
  isError: boolean;
  onSelect: () => void;
}) {
  if (!query.trim()) return null;
  return <div role="listbox" aria-label="Matching products" className="absolute left-0 top-full z-[70] mt-2 max-h-96 w-full overflow-y-auto rounded-2xl border bg-card p-2 text-foreground shadow-xl">
    {isError ? <p role="status" className="px-3 py-4 text-sm text-muted-foreground">Search is temporarily unavailable.</p>
      : products.length ? products.map((product) => <Link key={product.id} role="option" aria-selected="false" to={`/product/${encodeURIComponent(product.slug)}`} onClick={onSelect} className="flex items-center gap-3 rounded-xl p-2 hover:bg-secondary">
        <CloudinaryImage src={product.images[0]?.url} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-background object-contain"/>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{product.name}</span><span className="block truncate text-xs text-muted-foreground">{[product.brand, product.category?.name].filter(Boolean).join(' · ')}</span></span>
      </Link>)
        : <p role="status" className="px-3 py-4 text-sm text-muted-foreground">{isFetching ? 'Searching products…' : 'No matching products found.'}</p>}
  </div>;
}

const departments = [
  { label: 'Men', to: '/products?audience=MEN' },
  { label: 'Women', to: '/products?audience=WOMEN' },
  { label: 'Kids', to: '/products?audience=KIDS' },
  { label: 'New Arrivals', to: '/products?sort=latest' },
  { label: 'Offers', to: '/products?sort=price_asc' },
];

const navigationItems = [
  { label: 'Home', to: '/' },
  ...departments,
  { label: 'About Us', to: '/about' },
  { label: 'Contact Us', to: '/contact' },
];

const audienceKeywordPattern = /\b(?:men(?:['’]?s)?|(?:women|woman)(?:['’]?s)?|lad(?:y|ies)|kids?|children|child)\b/gi;
const audienceKeywords: Record<string, Audience> = {
  men: 'MEN',
  mens: 'MEN',
  women: 'WOMEN',
  womens: 'WOMEN',
  woman: 'WOMEN',
  womans: 'WOMEN',
  ladies: 'WOMEN',
  lady: 'WOMEN',
  kid: 'KIDS',
  kids: 'KIDS',
  child: 'KIDS',
  children: 'KIDS',
};

function getSearchFilters(value: string): { query: string; audience?: Audience } {
  let audience: Audience | undefined;
  const query = value.trim().replace(audienceKeywordPattern, (keyword) => {
    const normalizedKeyword = keyword.toLowerCase().replace(/['’]s$/, '');
    audience = audience || audienceKeywords[normalizedKeyword];
    return ' ';
  }).replace(/\s+/g, ' ').trim();
  return { query, audience };
}

export function PublicLayout() {
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const auth = useAppSelector((state) => state.auth);
  const authStatus = auth.status;
  const isCustomer = auth.status === 'authenticated' && auth.user?.role === 'USER';
  const { data: cartData } = useGetCartQuery(undefined, { skip: authStatus !== 'authenticated' });
  const { data: wishlistData } = useGetWishlistQuery({ page: 1, limit: 1 }, { skip: !isCustomer });
  const searchFilters = getSearchFilters(search);
  const { currentData: searchResults, isFetching: searching, isError: searchError } = useGetProductsQuery(
    { q: searchFilters.query || undefined, page: 1, limit: 5, ...(searchFilters.audience ? { audience: searchFilters.audience } : {}) },
    { skip: !search.trim() },
  );
  const cartCount = cartData?.data.itemCount ?? 0;
  const wishlistCount = wishlistData?.data.count ?? wishlistData?.data.pagination.total ?? 0;
  const isHomePage = location.pathname === '/';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname, location.search]);
  const closeSuggestions = () => setSuggestionsOpen(false);
  const navigate = useNavigate();
  const submitSearch = (event: FormEvent) => { event.preventDefault(); const params = new URLSearchParams(); const { query, audience } = getSearchFilters(search); if (query) params.set('q', query); if (audience) params.set('audience', audience); closeSuggestions(); navigate(`/products${params.size ? `?${params.toString()}` : ''}`); };
  return <div className="flex min-h-screen flex-col bg-background">
    <header className="sticky top-0 z-40 border-b border-border bg-primary text-primary-foreground shadow-sm">
      <div className={`relative mx-auto grid max-w-[1664px] grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-2 px-2 sm:gap-2 sm:px-4 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:px-6 2xl:px-0 ${isHomePage ? 'h-11 sm:h-[3.25rem] lg:h-[3.75rem]' : 'h-12 sm:h-14 lg:h-16'}`}>
        <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="main-navigation" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-primary-foreground transition hover:bg-white/10 lg:hidden">
          {menuOpen ? <X size={20}/> : <Menu size={20}/>}
        </button>
        <Link className="-ml-1 flex min-w-0 shrink-0 items-center sm:ml-0" to="/" aria-label="TrendFusion home">
          <BrandName inverse largeHeader/>
        </Link>
        <form autoComplete="off" onSubmit={submitSearch} className="relative flex h-9 min-w-0 w-full max-w-[560px] items-center rounded-full border border-border bg-background px-1.5 text-foreground transition focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/20 sm:px-3 lg:absolute lg:left-[calc(50%-24px)] lg:top-1/2 lg:h-10 lg:w-[clamp(320px,34vw,560px)] lg:-translate-x-1/2 lg:-translate-y-1/2">
          <label className="sr-only" htmlFor="store-search">Search the marketplace</label>
          <Search size={17} aria-hidden="true" className="mr-1.5 shrink-0 text-muted-foreground sm:mr-3 lg:h-5 lg:w-5"/>
          <input type="search" autoComplete="off" name="marketplace-search" id="store-search" value={search} onFocus={() => setSuggestionsOpen(true)} onKeyDown={(event) => { if (event.key === 'Escape') closeSuggestions(); }} onChange={(event) => setSearch(event.target.value)} placeholder="Search styles and brands" className="min-w-0 flex-1 border-0 bg-transparent px-1 text-xs text-foreground outline-none focus-visible:outline-none focus-visible:ring-0 placeholder:text-muted-foreground sm:text-sm lg:text-base"/>
          {suggestionsOpen&&<SearchSuggestions query={search} products={searchResults?.items || []} isFetching={searching} isError={searchError} onSelect={closeSuggestions}/>}
        </form>
        <div className="ml-auto flex shrink-0 items-center gap-0 sm:gap-1 lg:ml-0 lg:justify-self-end lg:gap-2">
          <Link to="/login" aria-label="Account" title="Account" className="flex h-9 w-8 items-center justify-center gap-1 rounded-full text-sm font-semibold text-primary-foreground transition hover:bg-white/10 sm:w-9 lg:h-10 lg:w-auto lg:px-1.5"><UserRound size={19} strokeWidth={1.8} className="lg:h-5 lg:w-5"/><span className="hidden lg:inline">Account</span></Link>
          <Link to="/seller/register" aria-label="Become a Seller" title="Become a Seller" className="flex h-9 w-8 items-center justify-center gap-1 rounded-full text-sm font-semibold text-primary-foreground transition hover:bg-white/10 sm:w-9 lg:h-10 lg:w-auto lg:px-1.5"><Store size={19} strokeWidth={1.8} className="lg:h-5 lg:w-5"/><span className="hidden lg:inline">Become a Seller</span></Link>
          <Link to="/wishlist" aria-label={`Wishlist${wishlistCount ? `, ${wishlistCount} saved items` : ''}`} title="Wishlist" className="flex h-9 w-8 items-center justify-center gap-1 rounded-full text-sm font-semibold text-primary-foreground transition hover:bg-white/10 sm:w-9 lg:h-10 lg:w-auto lg:px-1.5"><span className="relative inline-flex"><Heart size={19} strokeWidth={1.8} className="lg:h-5 lg:w-5"/>{wishlistCount > 0&&<span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-white px-1 text-center text-[10px] font-bold leading-4 text-primary">{wishlistCount > 99 ? '99+' : wishlistCount}</span>}</span><span className="hidden lg:inline">Wishlist</span></Link>
          <Link to="/cart" aria-label={`Shopping cart${cartCount ? `, ${cartCount} items` : ''}`} title="Cart" className="flex h-9 w-8 items-center justify-center gap-1 rounded-full text-sm font-semibold text-primary-foreground transition hover:bg-white/10 sm:w-9 lg:h-10 lg:w-auto lg:px-1.5"><span className="relative inline-flex"><ShoppingBag size={20} className="lg:h-5 lg:w-5"/>{cartCount > 0&&<span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-white px-1 text-center text-[10px] font-bold leading-4 text-primary">{cartCount > 99 ? '99+' : cartCount}</span>}</span><span className="hidden lg:inline">Cart</span></Link>
        </div>
      </div>
      <nav id="main-navigation" aria-label="Main navigation" className={`${menuOpen ? 'block' : 'hidden'} absolute inset-x-0 top-full z-40 border-t border-border bg-card shadow-lg lg:static lg:block lg:border-t-0 lg:shadow-none`}>
        <div className={`mx-auto flex max-w-[1664px] flex-col gap-1 px-4 py-3 sm:grid sm:grid-cols-2 sm:px-6 lg:flex lg:flex-row lg:flex-nowrap lg:items-center lg:justify-start lg:gap-2 lg:px-6 lg:py-0 2xl:px-0 ${isHomePage ? 'lg:h-11' : 'lg:h-12'}`}>
          {navigationItems.map((item) => <Link key={item.label} to={item.to} onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition hover:bg-secondary lg:rounded-full lg:px-2 lg:py-1 lg:text-sm 2xl:text-base">{item.label}</Link>)}
        </div>
      </nav>
    </header>
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-2 sm:px-6 sm:py-6 lg:px-8"><Outlet/></main>
    <footer className="mt-10 bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_.8fr_.8fr_1fr] lg:py-16">
        <div><Link className="inline-flex" to="/" aria-label="TrendFusion home"><BrandName inverse size="md"/></Link><p className="mt-4 max-w-xs text-sm leading-6 text-white/65">A place to find the pieces that feel like you, from independent sellers and brands worth knowing.</p><Link to="/about" className="mt-5 inline-block text-sm font-semibold text-accent">About us <span aria-hidden>→</span></Link></div>
        <div><h2 className="text-xs font-bold uppercase tracking-[.18em] text-white/55">Help & info</h2><div className="mt-4 grid gap-3 text-sm text-white/80"><Link to="/contact">Contact us</Link><Link to="/faq">FAQ</Link><Link to="/privacy-policy">Privacy policy</Link><Link to="/terms-and-conditions">Terms & conditions</Link></div></div>
        <div>
          <h2 className="text-xs font-bold uppercase tracking-[.18em] text-white/55">Follow along</h2>
          <div className="mt-4 flex items-center gap-3">
            <a href="https://www.facebook.com/" target="_blank" rel="noreferrer" aria-label="Facebook" className="grid h-9 w-9 place-items-center rounded-full text-primary-foreground transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <circle cx="12" cy="12" r="11" fill="currentColor"/>
                <path d="M13.3 20v-7h2.4l.4-2.8h-2.8V8.4c0-.8.3-1.4 1.4-1.4h1.5V4.5c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.1H8v2.8h2.3v7h3Z" fill="var(--primary)"/>
              </svg>
            </a>
            <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram" className="grid h-9 w-9 place-items-center rounded-full text-primary-foreground transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="2"/>
                <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2"/>
                <circle cx="17.5" cy="6.5" r="1.25" fill="currentColor"/>
              </svg>
            </a>
            <a href="https://x.com/" target="_blank" rel="noreferrer" aria-label="X" className="grid h-9 w-9 place-items-center rounded-full text-primary-foreground transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              <svg viewBox="0 0 24 24" width="21" height="21" fill="none" aria-hidden="true">
                <path d="M4 3.5 20 20.5M20 3.5 4 20.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>
              </svg>
            </a>
          </div>
        </div>
        <div><h2 className="text-xs font-bold uppercase tracking-[.18em] text-white/55">Get in touch</h2><p className="mt-4 text-sm leading-6 text-white/65">Questions about an item or order? Our marketplace support team is here to help.</p><a href="mailto:trendfusion.support@gmail.com" className="mt-4 inline-block break-all text-sm font-semibold text-accent">trendfusion.support@gmail.com</a></div>
      </div>
      <div className="border-t border-white/10 px-5 py-4 text-center text-xs text-white/45">© {new Date().getFullYear()} TrendFusion Marketplace. All rights reserved.</div>
    </footer>
    <ChatWidget/>
  </div>;
}
