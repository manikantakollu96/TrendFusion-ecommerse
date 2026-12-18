import { useState } from 'react';
import { Link } from 'react-router';
import { Bell, Circle } from 'lucide-react';
import { toast } from 'sonner';
import { useGetSellerNotificationsQuery, useMarkAllSellerNotificationsReadMutation, useMarkSellerNotificationReadMutation } from '@/features/seller/seller.api';
import type { Notification } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState, PaginationControls } from '@/components/account/account-ui';
import { Button } from '@/components/ui/storefront';

export function SellerNotificationsPage() {
  const [page, setPage] = useState(1);
  const { currentData: data, isLoading, isFetching, isError, refetch } = useGetSellerNotificationsQuery(
    { page, limit: 15 },
    { pollingInterval: 30000, refetchOnFocus: true, refetchOnReconnect: true, refetchOnMountOrArgChange: true },
  );
  const [read] = useMarkSellerNotificationReadMutation();
  const [readAll, { isLoading: allLoading }] = useMarkAllSellerNotificationsReadMutation();

  if (isLoading || (isFetching && !data)) return <AccountSkeleton/>;
  if (isError || !data) return <AccountState error title="Notifications unavailable" message="Could not load shop notifications." retry={refetch}/>;

  const mark = async (id: string) => {
    try { await read(id).unwrap(); }
    catch (error) { toast.error(apiErrorMessage(error)); }
  };
  const all = async () => {
    try { await readAll().unwrap(); toast.success('Notifications marked as read.'); }
    catch (error) { toast.error(apiErrorMessage(error)); }
  };

  return <AccountPanel title="Notifications" eyebrow={`${data.data.unreadCount} unread`}>
    <div className="mb-4 flex justify-end"><Button onClick={all} disabled={allLoading || !data.data.unreadCount} className="min-h-10 px-4 text-xs">Mark all read</Button></div>
    {!data.data.items.length ? <><AccountState title="No notifications yet" message="Seller approval and product/order updates will appear here."/>{page > 1 && <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>}</> : <>
      <div className="divide-y">{data.data.items.map((item: Notification) => {
        const content = <><div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><Bell size={17}/>{!item.readAt && <Circle size={8} fill="currentColor" className="absolute -right-1 -top-1"/>}</div>
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold">{item.title}</h2>{!item.readAt && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">NEW</span>}</div><p className="mt-1 text-sm text-muted-foreground">{item.message}</p><time className="mt-2 block text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</time></div></>;
        return item.link?.startsWith('/') ? <Link key={item.id} to={item.link} onClick={() => { if (!item.readAt) void mark(item.id); }} className="flex items-start gap-3 py-4 hover:bg-secondary/30">{content}</Link>
          : <article key={item.id} className="flex items-start gap-3 py-4">{content}{!item.readAt && <button onClick={() => void mark(item.id)} className="min-h-10 shrink-0 text-xs font-semibold text-primary">Mark read</button>}</article>;
      })}</div>
      <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>
    </>}
  </AccountPanel>;
}
