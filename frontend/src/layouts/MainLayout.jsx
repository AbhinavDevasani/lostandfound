import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, SearchCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import ToastNotification from '../components/ToastNotification';
import ChatbotLauncher from '../components/ChatbotLauncher';

export default function MainLayout({ children }) {
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  if (isAuthPage) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F3F4F6] text-[#1F2937]">
        <header className="bg-white border-b border-[#E5E7EB] px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#FF6500] flex items-center justify-center">
              <SearchCheck className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-[#1F2937] text-base">Lost &amp; Found Detective</span>
          </Link>
          <Link
            to="/"
            className="text-sm font-semibold text-[#64748B] hover:text-[#1F2937] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </header>
        <main className="flex-1 flex items-center justify-center">{children}</main>
        <ToastNotification />
        <ChatbotLauncher />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F3F4F6] text-[#1F2937]">
      <Navbar />
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[#E5E7EB] py-4 px-6 text-center text-xs text-[#64748B] bg-white">
          Lost &amp; Found Detective — AI-Powered Autonomous Lost &amp; Found Platform
        </footer>
      </div>
      <ToastNotification />
      <ChatbotLauncher />
    </div>
  );
}
