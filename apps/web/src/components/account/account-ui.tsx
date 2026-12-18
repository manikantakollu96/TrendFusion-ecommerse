import { useEffect, type PropsWithChildren } from 'react';
import { Link } from 'react-router';
import { AlertCircle, ArrowRight, PackageOpen, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/storefront';

export function AccountPanel({ title, eyebrow, children }: PropsWithChildren<{ title: string; eyebrow?: string }>) {
  return <section className="rounded-xl border border-border bg-card p-5 sm:p-7"><div className="mb-6">{eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-primary">{eyebrow}</p>}<h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1></div>{children}</section>;
}
export function AccountSkeleton() { return <div className="animate-pulse space-y-4 rounded-xl border bg-card p-7"><div className="h-6 w-1/3 rounded bg-secondary"/><div className="h-12 rounded bg-secondary"/><div className="h-12 rounded bg-secondary"/></div>; }
export function AccountState({ error = false, retry, title, message }: { error?: boolean; retry?: () => void; title: string; message: string }) {
  const Icon = error ? AlertCircle : PackageOpen;
  return <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center"><Icon className="mb-3 text-primary"/><h2 className="font-semibold">{title}</h2><p className="mt-2 max-w-sm text-sm text-muted-foreground">{message}</p>{retry && <Button onClick={retry} className="mt-4"><RefreshCw size={15}/> Retry</Button>}</div>;
}
export function PaginationControls({ page, totalPages, onChange, disabled = false }: { page: number; totalPages: number; onChange: (next: number) => void; disabled?: boolean }) {
  const pageCount = Math.max(1, Math.trunc(totalPages) || 1);
  const currentPage = Math.min(pageCount, Math.max(1, Math.trunc(page) || 1));
  useEffect(() => {
    if (page !== currentPage) onChange(currentPage);
  }, [currentPage, onChange, page]);

  const pages: Array<number | 'ellipsis'> = [];
  if (pageCount <= 7) {
    pages.push(...Array.from({ length: pageCount }, (_, index) => index + 1));
  } else {
    pages.push(1);
    const firstVisible = Math.max(2, currentPage - 1);
    const lastVisible = Math.min(pageCount - 1, currentPage + 1);
    if (firstVisible > 2) pages.push('ellipsis');
    for (let visiblePage = firstVisible; visiblePage <= lastVisible; visiblePage += 1) pages.push(visiblePage);
    if (lastVisible < pageCount - 1) pages.push('ellipsis');
    pages.push(pageCount);
  }

  return <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-center gap-2 border-t pt-4">
    <button disabled={disabled || currentPage <= 1} onClick={() => onChange(currentPage - 1)} className="min-h-10 rounded-full border px-3 text-xs disabled:opacity-40 sm:px-4 sm:text-sm">Previous</button>
    <div className="flex items-center gap-1">
      {pages.map((item, index) => item === 'ellipsis'
        ? <span key={`ellipsis-${index}`} aria-hidden="true" className="px-1 text-sm text-muted-foreground">…</span>
        : <button key={item} type="button" disabled={disabled} aria-current={item === currentPage ? 'page' : undefined} aria-label={`Go to page ${item}`} onClick={() => onChange(item)} className={`grid min-h-10 min-w-9 place-items-center rounded-full border px-2 text-xs disabled:opacity-40 sm:text-sm ${item === currentPage ? 'border-primary bg-primary font-semibold text-primary-foreground' : ''}`}>{item}</button>)}
    </div>
    <button disabled={disabled || currentPage >= pageCount} onClick={() => onChange(currentPage + 1)} className="min-h-10 rounded-full border px-3 text-xs disabled:opacity-40 sm:px-4 sm:text-sm">Next</button>
  </nav>;
}
export function AccountLink({ to, children }: PropsWithChildren<{ to: string }>) { return <Link to={to} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">{children}<ArrowRight size={15}/></Link>; }
