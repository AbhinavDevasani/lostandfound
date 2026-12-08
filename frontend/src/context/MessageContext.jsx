import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const MessageContext = createContext(null);

const TYPE_STYLES = {
  success: {
    container: 'bg-white border-green-200 text-[#1F2937]',
    iconWrap: 'bg-green-50 text-[#16A34A]',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-white border-red-200 text-[#1F2937]',
    iconWrap: 'bg-red-50 text-[#DC2626]',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-white border-amber-200 text-[#1F2937]',
    iconWrap: 'bg-amber-50 text-[#F59E0B]',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-white border-orange-200 text-[#1F2937]',
    iconWrap: 'bg-orange-50 text-[#FF6500]',
    Icon: Info,
  },
};

export function MessageProvider({ children }) {
  const [messages, setMessages] = useState([]);
  const recentKeysRef = useRef(new Map());

  const dismissMessage = useCallback((id) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const showMessage = useCallback(
    ({ type = 'info', title = '', text, key, duration = 5000 }) => {
      if (!text) return;
      const dedupeKey = key || `${type}:${text}`;
      const now = Date.now();
      const lastShown = recentKeysRef.current.get(dedupeKey);
      if (lastShown && now - lastShown < 3000) {
        return;
      }
      for (const [recentKey, shownAt] of recentKeysRef.current) {
        if (now - shownAt >= 3000) recentKeysRef.current.delete(recentKey);
      }
      recentKeysRef.current.set(dedupeKey, now);

      const id = `${now}-${Math.random().toString(36).slice(2, 7)}`;
      setMessages((prev) => [...prev.slice(-2), { id, type, title, text }]);

      if (duration > 0) {
        setTimeout(() => {
          dismissMessage(id);
        }, duration);
      }
    },
    [dismissMessage]
  );

  const notify = useMemo(
    () => ({
      success: (text, title = '', key) => showMessage({ type: 'success', title, text, key }),
      error: (text, title = '', key) => showMessage({ type: 'error', title, text, key }),
      warning: (text, title = '', key) => showMessage({ type: 'warning', title, text, key }),
      info: (text, title = '', key) => showMessage({ type: 'info', title, text, key }),
    }),
    [showMessage]
  );
  const contextValue = useMemo(
    () => ({ notify, showMessage, dismissMessage }),
    [notify, showMessage, dismissMessage]
  );

  return (
    <MessageContext.Provider value={contextValue}>
      {children}

      {/* Top-right clean non-overlapping toast stack */}
      <div className="fixed top-4 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] space-y-2 pointer-events-none">
        {messages.map((m) => {
          const cfg = TYPE_STYLES[m.type] || TYPE_STYLES.info;
          const Icon = cfg.Icon;
          return (
            <div
              key={m.id}
              role={m.type === 'error' ? 'alert' : 'status'}
              aria-live={m.type === 'error' ? 'assertive' : 'polite'}
              className={`pointer-events-auto rounded-xl border p-3.5 shadow-lg flex items-start gap-3 ${cfg.container}`}
            >
                <div className={`p-1.5 rounded-lg shrink-0 ${cfg.iconWrap}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  {m.title && <p className="text-xs font-bold text-[#1F2937]">{m.title}</p>}
                  <p className="text-xs text-[#64748B] leading-relaxed">{m.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissMessage(m.id)}
                  className="text-[#64748B] hover:text-[#1F2937] p-0.5"
                  aria-label="Dismiss message"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
            </div>
          );
        })}
      </div>
    </MessageContext.Provider>
  );
}

export function useMessages() {
  const ctx = useContext(MessageContext);
  if (!ctx) throw new Error('useMessages must be used inside MessageProvider');
  return ctx;
}
