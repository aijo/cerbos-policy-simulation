import * as React from 'react';
import * as ToastPrimitive from '@radix-ui/react-toast';
import { cn } from '@/lib/utils';
import { useToast } from './use-toast';
import { X } from 'lucide-react';

const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitive.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Viewport
    ref={ref}
    className={cn(
      'fixed bottom-0 right-0 z-50 flex max-h-screen w-full flex-col-reverse p-4 sm:max-w-sm',
      className
    )}
    {...props}
  />
));
ToastViewport.displayName = ToastPrimitive.Viewport.displayName;

const ToastList: React.FC = () => {
  const { toasts, dismiss } = useToast();

  return (
    <>
      {toasts.map((toast) => (
        <ToastPrimitive.Root
          key={toast.id}
          className={cn(
            'relative mb-3 flex w-full items-start gap-2 rounded-md border bg-background p-3 text-sm shadow-lg',
            toast.variant === 'destructive' && 'border-red-300 bg-red-50 text-red-800'
          )}
          onOpenChange={(open) => {
            if (!open) dismiss(toast.id);
          }}
          open
        >
          <div className="flex-1">
            {toast.title && <div className="font-medium">{toast.title}</div>}
            {toast.description && <div className="mt-0.5 text-xs opacity-90">{toast.description}</div>}
          </div>
          <button
            type="button"
            className="ml-2 rounded-full p-1 text-muted-foreground hover:bg-muted"
            onClick={() => dismiss(toast.id)}
          >
            <X className="h-3 w-3" />
          </button>
        </ToastPrimitive.Root>
      ))}
    </>
  );
};

export const Toaster: React.FC = () => {
  return (
    <ToastPrimitive.Provider>
      <ToastViewport />
      <ToastList />
    </ToastPrimitive.Provider>
  );
};

