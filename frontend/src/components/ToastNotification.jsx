import React from 'react';
import { Link } from 'react-router-dom';
import { BellRing, X } from 'lucide-react';
import { useSocket } from '../context/SocketContext';

export default function ToastNotification() {
  const { liveToast, dismissToast } = useSocket();

  return (
    <div className="fixed bottom-22 right-5 z-40 max-w-sm w-full pointer-events-none">
      {liveToast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto bg-white rounded-xl p-4 border border-[#E5E7EB] shadow-lg flex items-start gap-3"
          >
            <div className="p-2 rounded-lg bg-orange-50 text-[#FF6500] shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-[#1F2937]">{liveToast.title}</p>
              <p className="text-xs text-[#64748B] mt-0.5 line-clamp-3">{liveToast.message}</p>
              {liveToast.relatedMatchId && (
                <Link
                  to={`/matches/${liveToast.relatedMatchId}`}
                  onClick={dismissToast}
                  className="inline-block mt-1.5 text-xs font-semibold text-[#FF6500] hover:text-[#EA580C]"
                >
                  Inspect Match →
                </Link>
              )}
            </div>
            <button
              onClick={dismissToast}
              className="text-[#64748B] hover:text-[#1F2937] p-1"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
      )}
    </div>
  );
}
