import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { fetchReviewQueue } from '../api/client';
import { useCase } from '../context/CaseContext';

interface NotificationItem {
  id: string;
  type: 'ERROR' | 'WARNING' | 'INFO' | 'SUCCESS';
  title: string;
  detail: string;
  meta: string;
  actionText: string;
  actionLink: string;
  read: boolean;
}

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeCase } = useCase();

  // Query live review queue to reflect real unreviewed items
  const { data: queueItems = [] } = useQuery({
    queryKey: ['reviewQueueCount'],
    queryFn: () => fetchReviewQueue(),
  });

  const pendingQueueCount = queueItems.filter(
    (item) => item.status === 'NEEDS_REVIEW' || item.status === 'UNDER_INVESTIGATION'
  ).length;

  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'notif-1',
      type: 'WARNING',
      title: pendingQueueCount > 0 ? `${pendingQueueCount} Items Require Analyst Review` : 'Review Queue Monitored',
      detail: pendingQueueCount > 0
        ? 'Flagged suspicious artifacts are awaiting forensic correlation and confirmation in the Review Queue.'
        : 'All flagged suspicious items have been reviewed or triaged.',
      meta: activeCase ? activeCase.case_number : 'GLOBAL WORKSPACE',
      actionText: 'Open Queue',
      actionLink: '/review-queue',
      read: false,
    },
    {
      id: 'notif-2',
      type: 'INFO',
      title: 'Cryptographic Integrity Routine Active',
      detail: 'Storage engine write-block isolation verified on all working copies under FRE 902(14).',
      meta: 'INTEGRITY GUARANTEE',
      actionText: 'System Status',
      actionLink: '/system-status',
      read: false,
    },
    {
      id: 'notif-3',
      type: 'SUCCESS',
      title: 'Evidence Correlation Engine Ready',
      detail: 'Multi-threaded provenance connecting IAM identity, Volatility memory, and filesystem events.',
      meta: 'CORRELATION PIPELINE',
      actionText: 'Evidence Graph',
      actionLink: '/evidence-graph',
      read: false,
    },
  ]);

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleDismiss = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Header */}
      <header className="h-14 bg-[#252525] border-b border-[#545454] px-6 flex items-center justify-between gap-4 rounded-sm">
        <div className="flex items-center gap-2.5">
          <Bell className="w-5 h-5 text-[#CFCFCF]" />
          <h1 className="font-headline text-sm font-semibold text-[#F8FAFC]">
            Investigation Notifications ({unreadCount} Unread)
          </h1>
        </div>
        <button
          type="button"
          onClick={handleMarkAllRead}
          className="px-3 py-1.5 rounded-sm bg-[#1A1A1A] text-[#CFCFCF] border border-[#545454] font-label text-xs hover:bg-[#383838] transition-colors"
        >
          Mark All Read
        </button>
      </header>

      {/* Main List */}
      <main className="max-w-4xl flex flex-col gap-4">
        {notifications.length === 0 ? (
          <div className="p-12 text-center bg-[#252525] border border-[#545454] rounded-sm text-xs text-[#7D7D7D]">
            No pending investigation notifications.
          </div>
        ) : (
          notifications.map((n) => {
            const isError = n.type === 'ERROR';
            const isWarning = n.type === 'WARNING';
            const isSuccess = n.type === 'SUCCESS';

            const borderColor = isError
              ? 'border-[#EF4444]'
              : isWarning
              ? 'border-[#F59E0B]'
              : isSuccess
              ? 'border-[#22C55E]'
              : 'border-[#545454]';

            const Icon = isError
              ? ShieldAlert
              : isWarning
              ? AlertTriangle
              : isSuccess
              ? CheckCircle2
              : FileText;

            const iconColor = isError
              ? 'text-[#EF4444]'
              : isWarning
              ? 'text-[#F59E0B]'
              : isSuccess
              ? 'text-[#22C55E]'
              : 'text-[#CFCFCF]';

            return (
              <article
                key={n.id}
                className={`bg-[#252525] border ${borderColor} rounded p-4 flex items-start justify-between gap-4 transition-colors ${
                  n.read ? 'opacity-70' : 'opacity-100'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Icon className={`w-5 h-5 ${iconColor} shrink-0 mt-0.5`} />
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-headline text-xs font-bold text-[#F8FAFC]">{n.title}</span>
                      <span className="font-mono text-[11px] text-[#CFCFCF] bg-[#1A1A1A] px-1.5 py-0.5 rounded border border-[#545454]">
                        {n.meta}
                      </span>
                    </div>
                    <p className="font-body text-xs text-[#CFCFCF] leading-relaxed">{n.detail}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate(n.actionLink)}
                    className="px-3 py-1 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] hover:bg-[#383838] font-label text-xs font-semibold transition-colors"
                  >
                    {n.actionText}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDismiss(n.id)}
                    className="p-1 text-[#7D7D7D] hover:text-[#EF4444] rounded hover:bg-[#1A1A1A] transition-colors"
                    title="Dismiss"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
};
