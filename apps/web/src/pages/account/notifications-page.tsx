import { useState } from 'react';
import { Link } from 'react-router';
import { CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useGetNotificationsQuery, useMarkAllNotificationsReadMutation, useMarkNotificationReadMutation, type Notification } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState, PaginationControls } from '@/components/account/account-ui';
import { Button } from '@/components/ui/storefront';

export function NotificationsPage() {
  const [page, setPage] = useState(1); const { currentData: data, isLoading, isFetching, isError, refetch } = useGetNotificationsQuery({ page, limit: 15, status: 'all' }); const [markRead] = useMarkNotificationReadMutation(); const [markAll, allState] = useMarkAllNotificationsReadMutation();
  if (isLoading || (isFetching && !data)) return <AccountSkeleton/>;
  if (isError || !data) return <AccountState error title="Notifications unavailable" message="We couldn’t load your updates." retry={refetch}/>;
  const markOne = async (id: string) => { try { await markRead(id).unwrap(); } catch (error) { toast.error(apiErrorMessage(error)); } };
  const readAll = async () => { try { await markAll().unwrap(); toast.success('All notifications marked as read.'); } catch (error) { toast.error(apiErrorMessage(error)); } };
  return <AccountPanel title="Notifications" eyebrow={`${data.data.unreadCount} unread updates`}><div className="mb-5 flex justify-end"><Button disabled={!data.data.unreadCount || allState.isLoading} onClick={readAll} className="min-h-10 px-4 text-xs"><CheckCheck size={15}/> Mark all as read</Button></div>{!data.data.items.length ? <><AccountState title="You’re all caught up" message="Order and marketplace updates will appear here."/>{page > 1 && <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/>}</> : <><div className="divide-y">{data.data.items.map((item: Notification) => { const content = <><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{item.title}</h2>{!item.readAt && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">NEW</span>}</div><p className="mt-1 text-sm leading-5 text-muted-foreground">{item.message}</p><time className="mt-2 block text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</time></div>{!item.readAt && <button onClick={() => markOne(item.id)} className="min-h-10 shrink-0 px-2 text-xs font-semibold text-primary">Mark read</button>}</>;
    return item.link?.startsWith('/orders/') ? <Link key={item.id} to={item.link} onClick={() => !item.readAt && void markOne(item.id)} className="flex items-start gap-4 py-5 hover:bg-secondary/30">{content}</Link> : <article key={item.id} className="flex items-start gap-4 py-5">{content}</article>;
  })}</div><PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage}/></>}</AccountPanel>;
}
