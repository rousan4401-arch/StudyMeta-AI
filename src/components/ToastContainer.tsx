import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types/study';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 w-80 max-w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const tone = toast.tone || 'success';
        const Icon =
          tone === 'error' ? AlertCircle : tone === 'info' ? Info : CheckCircle2;
        const iconColor =
          tone === 'error'
            ? 'text-[#DC2626]'
            : tone === 'info'
            ? 'text-[#8064E8]'
            : 'text-[#16A34A]';

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto animate-toast-in flex items-start gap-3 rounded-xl border border-[#E4E6F0] bg-white px-4 py-3 shadow-[0_10px_30px_rgba(23,21,45,0.12)]"
          >
            <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#17152D]">{toast.title}</div>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[#6A6C85] leading-snug">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-0.5 text-[#8C8FA8] hover:text-[#17152D] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
