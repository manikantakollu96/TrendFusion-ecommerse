import { useState } from 'react';
import { toast } from 'sonner';
import { useGetSellerOrdersQuery, useUpdateSellerOrderStatusMutation } from '@/features/seller/seller.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState, PaginationControls } from '@/components/account/account-ui';
import { Button, Pill } from '@/components/ui/storefront';
import { CloudinaryImage } from '@/components/cloudinary-image';

const steps = ['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
type FulfillmentStatus = typeof steps[number];
const statusLabel = (status: string) => status.replace(/_/g, ' ').toLowerCase();

export function SellerOrdersPage() {
  const [page, setPage] = useState(1);
  const [trackingNumbers, setTrackingNumbers] = useState<Record<string, string>>({});
  const { currentData: data, isLoading, isFetching, isError, refetch } = useGetSellerOrdersQuery({ page, limit: 15 });
  const [advance, { isLoading: updating }] = useUpdateSellerOrderStatusMutation();

  if (isLoading || (isFetching && !data)) return <AccountSkeleton />;
  if (isError || !data) {
    return <AccountState error title="Orders unavailable" message="Could not load seller orders." retry={refetch} />;
  }

  const next = async (
    orderId: string,
    itemId: string,
    status: Exclude<FulfillmentStatus, 'PENDING'>,
    trackingNumber?: string,
  ) => {
    try {
      const trimmedTrackingNumber = trackingNumber?.trim();
      await advance({
        orderId,
        itemId,
        status,
        ...(trimmedTrackingNumber ? { trackingNumber: trimmedTrackingNumber } : {}),
      }).unwrap();
      setTrackingNumbers((current) => {
        const nextValues = { ...current };
        delete nextValues[itemId];
        return nextValues;
      });
      toast.success(`Order item marked ${statusLabel(status)}.`);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Order status could not be advanced.'));
    }
  };

  return (
    <AccountPanel title="Seller orders" eyebrow="Fulfillment queue">
      {!data.data.items.length ? (
        <><AccountState title="No orders to fulfill" message="Eligible orders containing your products appear here." />{page > 1 && <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage} />}</>
      ) : (
        <>
          <div className="space-y-4">
            {data.data.items.map((order) => (
              <article key={order.id} className="rounded-2xl border p-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">{new Date(order.createdAt).toLocaleDateString()}</p>
                    <h2 className="font-semibold">{order.orderNumber}</h2>
                  </div>
                  <Pill>{statusLabel(order.status)}</Pill>
                </div>
                <div className="mt-3 divide-y">
                  {order.items.map((item) => {
                    const index = steps.findIndex((step) => step === item.fulfillmentStatus);
                    const nextStatus = steps[index + 1] as FulfillmentStatus | undefined;
                    const trackingNumber = trackingNumbers[item.id] ?? item.trackingNumber;

                    return (
                      <div key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                        <CloudinaryImage src={item.imageUrl} alt="" className="h-14 w-12 rounded-lg bg-secondary object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">{item.productName}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.color} · {item.size} · Qty {item.quantity} · SKU {item.sku}
                          </p>
                          <p className="mt-1 text-xs">
                            {statusLabel(item.fulfillmentStatus)}{item.trackingNumber ? ` · ${item.trackingNumber}` : ''}
                          </p>
                        </div>
                        {(nextStatus === 'SHIPPED' || item.fulfillmentStatus === 'SHIPPED') && (
                          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                            <input
                              aria-label={`Tracking number for ${item.productName}`}
                              maxLength={120}
                              value={trackingNumber}
                              onChange={(event) => setTrackingNumbers((current) => ({ ...current, [item.id]: event.target.value }))}
                              placeholder="Tracking number"
                              className="min-h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-xs sm:w-44 sm:flex-none"
                            />
                            {item.fulfillmentStatus === 'SHIPPED' && trackingNumber.trim() && trackingNumber.trim() !== item.trackingNumber && (
                              <Button
                                disabled={updating}
                                onClick={() => next(order.id, item.id, 'SHIPPED', trackingNumber)}
                                className="min-h-10 px-3 text-xs"
                              >
                                Update tracking
                              </Button>
                            )}
                          </div>
                        )}
                        {nextStatus && nextStatus !== 'PENDING' && (
                          <Button
                            disabled={updating}
                            onClick={() => next(order.id, item.id, nextStatus, nextStatus === 'SHIPPED' ? trackingNumber : undefined)}
                            className="min-h-10 px-3 text-xs"
                          >
                            Mark {statusLabel(nextStatus)}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
          <PaginationControls page={page} totalPages={data.data.pagination.totalPages} disabled={isFetching} onChange={setPage} />
        </>
      )}
    </AccountPanel>
  );
}
