import { Link, Outlet } from 'react-router';
import { BrandName } from '@/components/brand-name';

export function AuthLayout() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6">
      <Link to="/" className="mb-6" aria-label="TrendFusion home"><BrandName size="lg"/></Link>
      <div className="w-full max-w-3xl rounded-xl border border-border bg-card p-5 sm:p-8">
        <Outlet />
      </div>
    </main>
  );
}
