import { CheckCircle2, CircleAlert, Info, LoaderCircle, TriangleAlert, X } from 'lucide-react';
import { Toaster } from 'sonner';

export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      offset={{ top: 84, right: 20 }}
      mobileOffset={{ top: 72, right: 12 }}
      closeButton
      duration={4000}
      visibleToasts={4}
      icons={{
        success: <CheckCircle2 size={18} className="text-success" />,
        error: <CircleAlert size={18} className="text-destructive" />,
        warning: <TriangleAlert size={18} className="text-accent" />,
        info: <Info size={18} className="text-primary" />,
        loading: <LoaderCircle size={18} className="animate-spin" />,
        close: <X size={14} />,
      }}
      toastOptions={{
        classNames: {
          toast: '!w-[min(360px,calc(100vw-2rem))] !rounded-2xl !border !border-border !bg-card !p-3.5 !text-foreground !shadow-xl',
          title: '!text-sm !font-semibold !text-foreground',
          description: '!text-xs !leading-5 !text-muted-foreground',
          icon: '!mr-0 !mt-0.5 !h-5 !w-5',
          closeButton: '!rounded-full !border-border !bg-background !text-muted-foreground',
          success: '!border-l-4 !border-l-success',
          error: '!border-l-4 !border-l-destructive',
          warning: '!border-l-4 !border-l-accent',
          info: '!border-l-4 !border-l-primary',
        },
      }}
    />
  );
}
