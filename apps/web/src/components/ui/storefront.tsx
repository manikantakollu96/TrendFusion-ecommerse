import type { ButtonHTMLAttributes, PropsWithChildren } from 'react';
import { Link } from 'react-router';
import { AlertCircle, PackageSearch, RefreshCw, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Button({ className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50', className)} {...props}>{children}</button>;
}

export function SectionHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: { label: string; to: string } }) {
  return <div className="mb-6 flex items-end justify-between gap-4"><div>{eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-primary">{eyebrow}</p>}<h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>{description && <p className="mt-2 max-w-xl text-sm text-muted-foreground">{description}</p>}</div>{action && <Link className="hidden shrink-0 text-sm font-semibold text-primary hover:underline sm:block" to={action.to}>{action.label} <span aria-hidden>→</span></Link>}</div>;
}

export function Rating({ value, count, sample = false }: { value: number; count: number; sample?: boolean }) {
  const rating = Number(value || 0).toFixed(1);
  const disclosure = sample ? 'Sample/demo rating; not based on customer reviews.' : `${count || 0} customer ratings.`;
  return <span aria-label={`${rating} out of 5 stars. ${disclosure}`} title={sample ? disclosure : undefined} className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Star size={14} fill="currentColor" className="text-accent"/><b className="text-foreground">{rating}</b>{!sample && <span>({count || 0})</span>}</span>;
}

export function StatePanel({ kind, title, message, retry }: { kind: 'empty' | 'error'; title: string; message: string; retry?: () => void }) {
  const Icon = kind === 'empty' ? PackageSearch : AlertCircle;
  return <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-10 text-center"><span className="mb-4 rounded-full bg-secondary p-4"><Icon className="text-primary"/></span><h3 className="font-semibold">{title}</h3><p className="mt-2 max-w-sm text-sm text-muted-foreground">{message}</p>{retry && <Button className="mt-5" onClick={retry}><RefreshCw size={15}/> Try again</Button>}</div>;
}

export function SkeletonCards({ count = 4 }: { count?: number }) {
  return <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{Array.from({ length: count }, (_, i) => <div key={i} className="overflow-hidden rounded-lg border border-border bg-card"><div className="aspect-square animate-pulse bg-secondary"/><div className="space-y-3 p-4"><div className="h-3 w-1/3 animate-pulse rounded bg-secondary"/><div className="h-4 w-4/5 animate-pulse rounded bg-secondary"/><div className="h-4 w-1/2 animate-pulse rounded bg-secondary"/></div></div>)}</div>;
}

export function Pill({ children }: PropsWithChildren) { return <span className="inline-flex items-center justify-center rounded-full bg-secondary px-3 py-1 text-center text-xs font-medium text-secondary-foreground">{children}</span>; }
