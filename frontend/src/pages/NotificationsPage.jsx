import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { useMessages } from '../context/MessageContext';
import { StaggerGrid } from '../components/StaggerGrid';
import { formatDateTime } from '../utils/constants';
import { CONTEXT_MESSAGES } from '../utils/messages';

export default function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useSocket();
  const { notify } = useMessages();
  const [filter, setFilter] = useState('all');

  const handleMarkRead = async (id) => {
    await markAsRead(id);
    notify.info(CONTEXT_MESSAGES.notifications.markedRead, 'Notifications');
  };

  const handleMarkAllRead = async () => {
    await markAllAsRead();
    notify.success(CONTEXT_MESSAGES.notifications.markedAllRead, 'Notifications');
  };

  const displayed =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937] flex items-center gap-2">
            <Bell className="w-6 h-6 text-[#FF6500]" />
            Notifications
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Match alerts, verification challenges, and handover updates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-white p-1 rounded-lg border border-[#E5E7EB]">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                filter === 'all' ? 'bg-[#FF6500] text-white' : 'text-[#64748B]'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                filter === 'unread' ? 'bg-[#FF6500] text-white' : 'text-[#64748B]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-gray-50 border border-[#E5E7EB] text-xs font-semibold text-[#1F2937] flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 text-[#16A34A]" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {displayed.length === 0 ? (
        <div className="saas-card p-12 text-center text-[#64748B] text-sm">
          {filter === 'unread' ? 'No unread notifications.' : 'No notifications received yet.'}
        </div>
      ) : (
        <StaggerGrid className="space-y-3">
          {displayed.map((n) => (
            <div
              key={n._id}
              className={`saas-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                !n.read ? 'border-orange-300 bg-orange-50/30' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.read && <span className="w-2 h-2 rounded-full bg-[#FF6500] shrink-0" />}
                  <h3 className="font-bold text-[#1F2937] text-sm">{n.title}</h3>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#64748B] uppercase font-semibold">
                    {n.type?.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-[#64748B]">{n.message}</p>
                <p className="text-[11px] text-[#94A3B8]">{formatDateTime(n.createdAt)}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.relatedMatchId && (
                  <Link
                    to={`/matches/${n.relatedMatchId}`}
                    className="px-3.5 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold"
                  >
                    Inspect Match
                  </Link>
                )}
                {!n.read && (
                  <button
                    onClick={() => handleMarkRead(n._id)}
                    className="p-2 rounded-lg bg-[#F3F4F6] hover:bg-gray-200 text-[#1F2937] cursor-pointer"
                    title="Mark as read"
                  >
                    <Check className="w-4 h-4 text-[#16A34A]" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
