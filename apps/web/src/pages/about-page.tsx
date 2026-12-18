import { ArrowRight, Baby, Check, Shirt, Sparkles } from 'lucide-react';
import { Link } from 'react-router';

const familyImageUrl = 'https://media.gettyimages.com/id/2300464162/photo/parents-are-shopping-online-with-their-baby-daughter-at-home.jpg?s=612x612&w=0&k=20&c=neafAMUgP_7VGXHLUvSLWAd33qUGmtfOINeR9w8iqZM=';

const offers = [
  {
    icon: Shirt,
    title: "Men's Collection",
    description: 'Explore versatile styles for everyday wear and special occasions.',
    to: '/products?audience=MEN',
  },
  {
    icon: Sparkles,
    title: "Women's Collection",
    description: 'Discover a range of looks from casual favorites to standout pieces.',
    to: '/products?audience=WOMEN',
  },
  {
    icon: Baby,
    title: "Kids' Collection",
    description: 'Find comfortable styles for little ones and growing wardrobes.',
    to: '/products?audience=KIDS',
  },
];

const reasons = [
  'Browse multiple sellers from one convenient place.',
  'Explore products across men’s, women’s, and kids’ categories.',
  'Use search and filters to narrow down styles and brands.',
  'Keep order details and updates together in your account.',
];

export function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-6xl py-2 sm:py-4">
      <header className="mb-7 text-center sm:mb-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Our marketplace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">About Us</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">Discover styles and independent sellers, all in one place.</p>
      </header>

      <section className="grid items-center gap-6 md:grid-cols-[.85fr_1.15fr] md:gap-9" aria-labelledby="welcome-heading">
        <img
          src="/images/about-fashion-rack.jpg"
          alt="A curated rack of contemporary clothing"
          className="aspect-[4/3] w-full rounded-2xl object-cover object-top md:aspect-[5/4]"
        />
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Welcome to TrendFusion</p>
          <h2 id="welcome-heading" className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            A fresh way to find your style.
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">
            TrendFusion brings independent fashion sellers and shoppers together in one online marketplace. Browse a range of products for different styles, occasions, and age groups without switching between stores.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            Our goal is to make discovery simple: explore products, compare options, and shop from sellers through one convenient experience.
          </p>
        </div>
      </section>

      <section className="mt-10 sm:mt-14" aria-labelledby="offer-heading">
        <div className="mb-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Discover TrendFusion</p>
          <h2 id="offer-heading" className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">What We Offer</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {offers.map(({ icon: Icon, title, description, to }) => (
            <Link key={title} to={to} className="rounded-2xl border bg-card p-5 text-center transition hover:border-primary/40 hover:shadow-sm sm:p-6">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-secondary text-primary">
                <Icon size={21} aria-hidden="true"/>
              </span>
              <h3 className="mt-3 text-base font-semibold text-foreground">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-10 grid items-center gap-6 sm:mt-14 md:grid-cols-2 md:gap-9" aria-labelledby="why-heading">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">A simpler shopping experience</p>
          <h2 id="why-heading" className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Why Choose TrendFusion?</h2>
          <ul className="mt-4 space-y-3">
            {reasons.map((reason) => (
              <li key={reason} className="flex items-start gap-3 text-sm leading-6 text-muted-foreground sm:text-base">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                  <Check size={13} aria-hidden="true"/>
                </span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>
          <Link to="/products" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
            Explore products <ArrowRight size={16} aria-hidden="true"/>
          </Link>
        </div>
        <img
          src={familyImageUrl}
          alt="Parents shopping online at home with their baby"
          loading="lazy"
          className="aspect-[4/3] w-full rounded-2xl object-cover"
        />
      </section>
    </div>
  );
}
