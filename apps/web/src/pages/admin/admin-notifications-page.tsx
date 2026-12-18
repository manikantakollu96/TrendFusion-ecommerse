import { useState } from 'react';
import { Bell, CheckCheck, Circle } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { useGetAdminNotificationsQuery, useMarkAdminNotificationReadMutation, useMarkAllAdminNotificationsReadMutation } from '@/features/admin/admin.api';
import type { Notification } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState, PaginationControls } from '@/components/account/account-ui';
import { Button } from '@/components/ui/storefront';

export function AdminNotificationsPage() {
  const [page, setPage] = useState(1);
  const { currentData: data, isLoading, isFetching, isError, refetch } = useGetAdminNotificationsQuery(
    { page, limit: 15 },
    { pollingInterval: 30000, refetchOnFocus: true, refetchOnReconnect: true, refetchOnMountOrArgChange: true },
  );
  const [markRead, markReadState] = useMarkAdminNotificationReadMutation();
  const [markAll, markAllState] = useMarkAllAdminNotificationsReadMutation();

  if (isLoading || (isFetching && !data)) return <AccountSkeleton/>;
  if (isError || !data) return <AccountState error title="Notifications unavailable" message="Could not load admin updates." retry={refetch}/>;

  const markOne = async (id: string) => {
    try { await markRead(id).unwrap(); }
    catch (error) { toast.error(apiErrorMessage(error)); }
  };
  const readAll = async () => {
    try { await markAll().unwrap(); toast.success('All notifications marked as read.'); }
    catch (error) { toast.error(apiErrorMessage(error)); }
  };

  return <AccountPanel title="Admin notifications" eyebrow={`${data.data.unreadCount} unread updates`}>
    <div className="mb-5 flex justify-end"><Button disabled={!data.data.unreadCount || markAllState.isLoading} onClick={readAll} className="min-h-10 px-4 text-xs"><CheckCheck size={15}/> Mark all as read</Button></div>
    {!data.data.items.length ? <><AccountState title="No admin updates yet" message="System announcements and marketplace updates will appear here."/>{page > 1 && <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>}</> : <>
      <div className="divide-y">{data.data.items.map((item: Notification) => {
        const content = <><div className="relative"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-secondary text-primary"><Bell size={18}/></span>{!item.readAt && <Circle size={9} fill="currentColor" className="absolute -right-1 -top-1 text-primary"/>}</div>
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{item.title}</h2>{!item.readAt && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">NEW</span>}</div><p className="mt-1 text-sm leading-5 text-muted-foreground">{item.message}</p><time className="mt-2 block text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</time></div></>;
        return item.link?.startsWith('/') ? <Link key={item.id} to={item.link} onClick={() => { if (!item.readAt) void markOne(item.id); }} className="flex items-start gap-4 py-5 hover:bg-secondary/30">{content}</Link>
          : <article key={item.id} className="flex items-start gap-4 py-5">{content}{!item.readAt && <button disabled={markReadState.isLoading} onClick={() => void markOne(item.id)} className="min-h-10 shrink-0 px-2 text-xs font-semibold text-primary">Mark read</button>}</article>;
      })}</div>
      <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>
    </>}
  </AccountPanel>;
}
