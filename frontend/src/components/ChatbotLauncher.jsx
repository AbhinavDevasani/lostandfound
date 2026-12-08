import React, { lazy, Suspense, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';

const ChatbotWidget = lazy(() => import('./ChatbotWidget'));

export default function ChatbotLauncher() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const toggleOpen = () => {
    if (!isOpen) setHasOpened(true);
    setIsOpen((open) => !open);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {hasOpened && (
        <Suspense
          fallback={
            <div role="status" aria-live="polite" className="mb-3 rounded-xl bg-white p-4 text-sm text-[#64748B] shadow-lg">
              Loading assistant...
            </div>
          }
        >
          <ChatbotWidget isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </Suspense>
      )}
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={isOpen ? 'Close Lost & Found Assistant' : 'Open Lost & Found Assistant'}
        aria-expanded={isOpen}
        aria-controls="lost-found-assistant-panel"
        className="w-13 h-13 rounded-full bg-[#FF6500] hover:bg-[#EA580C] text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </button>
    </div>
  );
}
