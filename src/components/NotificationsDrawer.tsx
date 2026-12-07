import { Bell, Check, X } from 'lucide-react';
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { AppNotification } from '../types/store';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  onClose,
  notifications,
}) => {
  const { firebaseUser, apiFetch, refreshAccount } = useAuth();

  if (!open) return null;

  const markAsRead = async (id: number) => {
    if (!firebaseUser) return;
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      await refreshAccount();
    } catch {
      // Non-critical error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 dark:bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Store Notifications"
    >
      <div className="w-full max-w-md h-full bg-white dark:bg-[#121216] border-l border-zinc-200 dark:border-white/[0.1] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
              Notifications
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No notifications yet.
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-xl border transition-colors ${
                  item.isRead
                    ? 'bg-zinc-50 dark:bg-zinc-950/60 border-zinc-200 dark:border-white/[0.06]'
                    : 'bg-orange-50/60 dark:bg-zinc-900 border-orange-300 dark:border-orange-500/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.title}
                  </h3>
                  {!item.isRead && firebaseUser && item.userId !== null && (
                    <button
                      type="button"
                      onClick={() => markAsRead(item.id)}
                      className="text-xs text-orange-600 hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300 inline-flex items-center gap-1 shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Mark read</span>
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {item.message}
                </p>
                <p className="mt-2 text-[11px] text-zinc-500 font-mono tabular-nums">
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
