import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, MessageCircle, Send, Trash2, X } from 'lucide-react';
import { chatbotAPI } from '../services/api';

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content: "Hi! I'm your Lost & Found Assistant. How can I help you today?",
};

const QUICK_PROMPTS = [
  'How do I report a lost item?',
  'How does AI matching work?',
  'Why is verification required?',
  'How do I arrange item recovery?',
];

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, messages, loading]);

  const sendText = async (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setError('');
    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await chatbotAPI.sendMessage(trimmed, historyPayload);
      const replyText = res.data?.reply;
      if (!replyText) {
        throw new Error('Empty reply received');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: replyText,
        },
      ]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to reach the Lost & Found Assistant right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendText(input);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendText(input);
    }
  };

  const handleClearChat = () => {
    setMessages([WELCOME_MESSAGE]);
    setError('');
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="mb-3 w-[calc(100vw-2rem)] sm:w-96 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl flex flex-col overflow-hidden"
            style={{ height: 'min(520px, 76vh)' }}
            role="dialog"
            aria-label="Lost & Found Assistant Chat"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#FF6500] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#1F2937] leading-tight truncate">
                    Lost &amp; Found Assistant
                  </h2>
                  <p className="text-[11px] text-[#16A34A] font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                    Online • AI Help
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleClearChat}
                  title="Clear chat"
                  aria-label="Clear chat"
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1F2937] hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Close chat"
                  aria-label="Close chat"
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1F2937] hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F3F4F6]/50">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[84%] px-3.5 py-2.5 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-[#FF6500] text-white rounded-br-xs'
                          : 'bg-white text-[#1F2937] border border-[#E5E7EB] rounded-bl-xs shadow-2xs'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })}

              {/* Quick Starter Prompts */}
              {messages.length === 1 && !loading && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendText(q)}
                      className="text-left px-2.5 py-1.5 rounded-lg bg-white hover:bg-orange-50 border border-[#E5E7EB] hover:border-orange-300 text-[11px] font-medium text-[#1F2937] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {/* Typing Indicator */}
              {loading && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2.5 rounded-xl rounded-bl-xs bg-white border border-[#E5E7EB] flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#64748B] animate-bounce" />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#64748B] animate-bounce"
                      style={{ animationDelay: '0.15s' }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#64748B] animate-bounce"
                      style={{ animationDelay: '0.3s' }}
                    />
                    <span className="text-[11px] text-[#64748B] ml-1">Thinking...</span>
                  </div>
                </div>
              )}

              {/* Error Banner */}
              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-[11px] font-medium">
                  {error}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Footer */}
            <form
              onSubmit={handleSubmit}
              className="p-3 bg-white border-t border-[#E5E7EB] flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about reporting, matching, verification..."
                disabled={loading}
                maxLength={1000}
                className="flex-1 px-3 py-2 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] text-xs text-[#1F2937] placeholder:text-[#64748B] focus:outline-none focus:border-[#FF6500] focus:bg-white"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="p-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] disabled:opacity-50 text-white transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Close Lost & Found Assistant' : 'Open Lost & Found Assistant'}
        className="w-13 h-13 rounded-full bg-[#FF6500] hover:bg-[#EA580C] text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </button>
    </div>
  );
}
