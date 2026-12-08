import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  FileText,
  GitMerge,
  Headphones,
  Home,
  Info,
  LayoutGrid,
  LogOut,
  Menu,
  PackageCheck,
  PlusCircle,
  Search,
  SearchCheck,
 
  ShieldCheck,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { unreadCount } = useSocket();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileOpen(false);
  };

  const navItemClass = ({ isActive }) =>
    `px-3 py-2 rounded-lg text-[13px] font-medium transition-colors flex items-center justify-between ${
      isActive
        ? 'bg-[#F3F4F6] text-[#1F2937] font-semibold'
        : 'text-[#64748B] hover:text-[#1F2937] hover:bg-gray-50'
    }`;

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  const SidebarContent = () => (
    <div className="flex flex-col h-full w-full bg-white border-r border-[#E5E7EB] px-3.5 py-5 justify-between overflow-y-auto">
      <div className="space-y-5">
        {/* Top Logo */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 px-2"
        >
          <div className="w-8 h-8 rounded-full bg-[#FF6500] flex items-center justify-center shrink-0">
            <SearchCheck className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-[#1F2937] text-[15px] leading-tight">
            Lost &amp; Found Detective
          </span>
        </Link>

        {/* MAIN */}
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Main
          </p>
          <NavLink to="/" end className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Home className="w-4 h-4" />
              Home
            </span>
          </NavLink>
          <NavLink to="/dashboard" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <LayoutGrid className="w-4 h-4" />
              Dashboard
            </span>
          </NavLink>
        </div>

        {/* ITEM MANAGEMENT */}
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Item Management
          </p>
          <NavLink to="/report-lost" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <PlusCircle className="w-4 h-4" />
              Report Lost Item
            </span>
          </NavLink>
          <NavLink to="/report-found" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <PackageCheck className="w-4 h-4" />
              Report Found Item
            </span>
          </NavLink>
          <NavLink to="/explore" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Search className="w-4 h-4" />
              Browse Items
            </span>
          </NavLink>
          <NavLink to="/my-reports" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <FileText className="w-4 h-4" />
              My Reports
            </span>
          </NavLink>
        </div>

        {/* DISCOVERY */}
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Discovery
          </p>
          <NavLink to="/matches" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <GitMerge className="w-4 h-4" />
              Potential Matches
            </span>
          </NavLink>
          <NavLink to="/verifications" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <UserCheck className="w-4 h-4" />
              Verification Requests
            </span>
          </NavLink>
          <NavLink to="/notifications" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Bell className="w-4 h-4" />
              Notifications
            </span>
            {user && unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#FF6500] text-white text-[10px] font-bold">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </NavLink>
        </div>

        {/* ADMIN */}
        {user?.role === 'admin' && (
          <div className="space-y-1">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Administration
            </p>
            <NavLink to="/admin" className={navItemClass} onClick={() => setMobileOpen(false)}>
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#FF6500]" />
                Admin Dashboard
              </span>
            </NavLink>
            <NavLink to="/agent-activity" className={navItemClass} onClick={() => setMobileOpen(false)}>
              <span className="flex items-center gap-2.5">
                <Activity className="w-4 h-4 text-[#FF6500]" />
                AI Agent Activity
              </span>
            </NavLink>
          </div>
        )}

        {/* OTHER */}
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Other
          </p>
          <NavLink to="/help" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Headphones className="w-4 h-4" />
              Help Center
            </span>
          </NavLink>
          <NavLink to="/about" className={navItemClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Info className="w-4 h-4" />
              About Us
            </span>
          </NavLink>
        </div>
      </div>

      {/* Bottom User Section */}
      <div className="pt-4 mt-4 border-t border-[#E5E7EB]">
        {user ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#EC4899] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1F2937] truncate">{user.name}</p>
                  <p className="text-[11px] text-[#64748B] capitalize">{user.role}</p>
                </div>
              </div>
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1F2937] hover:bg-gray-100"
                title="Account & Settings"
                aria-label="Profile & Settings"
              >
                <UserRound className="w-4 h-4" />
              </Link>
            </div>
            <button
              onClick={handleLogout}
              className="w-full py-2 px-3 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-[#1F2937] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-[#64748B]" />
              Logout
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="block w-full py-2 px-4 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-center text-xs font-semibold transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="block w-full py-2 px-4 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-[#1F2937] text-center text-xs font-semibold transition-colors"
            >
              Sign Up
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-40 bg-white border-b border-[#E5E7EB] px-4 h-14 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#FF6500] flex items-center justify-center">
            <SearchCheck className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-[#1F2937] text-sm">Lost &amp; Found Detective</span>
        </Link>

        <div className="flex items-center gap-2">
          {user && (
            <Link to="/notifications" className="relative p-2 text-[#64748B]">
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF6500]" />
              )}
            </Link>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg text-[#1F2937] hover:bg-gray-100"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 max-w-[85vw] h-full shadow-xl">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-black/25" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </>
  );
}
