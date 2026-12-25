import React, { useState } from 'react';
import {
  Home,
  Store,
  PlusCircle,
  MessageSquare,
  User as UserIcon,
  Truck,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Package,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { AppRoute, UserRole } from '../types';
import { RawLoopLogo } from './RawLoopLogo';

interface NavbarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute, options?: { category?: 'all' | 'waste' | 'natural' | 'produce' }) => void;
  onOpenAuth: () => void;
  onOpenAddListing: () => void;
  onOpenRolePicker: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  route,
  onNavigate,
  onOpenAuth,
  onOpenAddListing,
  onOpenRolePicker,
}) => {
  const { user, profile, isAdmin, unreadNotifications, updateActiveRole, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems: { label: string; target: AppRoute; category?: 'all' | 'waste' | 'natural' | 'produce' }[] = [
    { label: 'Home', target: 'home' },
    { label: 'Waste', target: 'marketplace', category: 'waste' },
    { label: 'Produce', target: 'marketplace', category: 'produce' },
    { label: 'Transport', target: 'transport' },
    { label: 'How It Works', target: 'how-it-works' },
  ];

  const handleRoleSwitch = async (role: UserRole) => {
    await updateActiveRole(role);
    setMenuOpen(false);
    if (role === 'seller') onNavigate('seller');
    else if (role === 'driver') onNavigate('driver');
    else onNavigate('marketplace', { category: 'waste' });
  };

  return (
    <>
      {/* Strictly clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#FAF9F3]/95 backdrop-blur border-b border-[#D8E2D4]">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand Mark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174C32] rounded-lg cursor-pointer"
          >
            <RawLoopLogo size="md" />
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#20372A]/80">
            {navItems.map((item) => {
              const active = route === item.target && !item.category;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() =>
                    onNavigate(item.target, item.category ? { category: item.category } : undefined)
                  }
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#174C32] text-[#174C32] font-semibold'
                      : 'border-transparent hover:text-[#174C32] hover:border-[#35A853]/60'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0 relative">
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#174C32] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="max-w-[110px] truncate">
                    {profile?.fullName?.split(' ')[0] || 'Account'}
                  </span>
                  {unreadNotifications > 0 && (
                    <span className="inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full bg-[#C6A45B] text-[#064B2F] text-[10px] font-bold tabular-nums">
                      {unreadNotifications}
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                </button>

                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white border border-[#D8E2D4] shadow-lg py-2 z-50">
                      <div className="px-4 py-2 border-b border-[#E9F0E5]">
                        <p className="text-sm font-semibold text-[#174C32] truncate">
                          {profile?.fullName || user.displayName || 'RawLoop Member'}
                        </p>
                        <p className="text-xs text-[#20372A]/65 capitalize">
                          Active role: {profile?.activeRole || 'buyer'}
                        </p>
                      </div>

                      <div className="py-1 border-b border-[#E9F0E5]">
                        <button
                          type="button"
                          onClick={() => handleRoleSwitch('seller')}
                          className="w-full px-4 py-2 text-left text-sm text-[#20372A] hover:bg-[#E9F0E5]/70 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Package className="h-4 w-4 text-[#174C32]" />
                          Seller Dashboard
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRoleSwitch('buyer')}
                          className="w-full px-4 py-2 text-left text-sm text-[#20372A] hover:bg-[#E9F0E5]/70 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Store className="h-4 w-4 text-[#174C32]" />
                          Buyer Marketplace
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRoleSwitch('driver')}
                          className="w-full px-4 py-2 text-left text-sm text-[#20372A] hover:bg-[#E9F0E5]/70 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Truck className="h-4 w-4 text-[#174C32]" />
                          Driver Dashboard
                        </button>
                      </div>

                      <div className="py-1 border-b border-[#E9F0E5]">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onNavigate('messages');
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-[#20372A] hover:bg-[#E9F0E5]/70 flex items-center justify-between cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <MessageSquare className="h-4 w-4 text-[#174C32]" />
                            Messages
                          </span>
                          {unreadNotifications > 0 && (
                            <span className="text-xs font-semibold text-[#174C32] tabular-nums">
                              {unreadNotifications} new
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onNavigate('profile');
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-[#20372A] hover:bg-[#E9F0E5]/70 flex items-center gap-2.5 cursor-pointer"
                        >
                          <UserIcon className="h-4 w-4 text-[#174C32]" />
                          Profile Settings
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenRolePicker();
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-[#20372A] hover:bg-[#E9F0E5]/70 cursor-pointer"
                        >
                          Switch Role View
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onNavigate('admin');
                            }}
                            className="w-full px-4 py-2 text-left text-sm font-semibold text-[#064B2F] hover:bg-[#E9F0E5] flex items-center gap-2.5 cursor-pointer"
                          >
                            <ShieldCheck className="h-4 w-4 text-[#35A853]" />
                            Admin Console
                          </button>
                        )}
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            setMenuOpen(false);
                            await logout();
                            onNavigate('home');
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-red-700 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                        >
                          <LogOut className="h-4 w-4" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-lg bg-[#174C32] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login / Join
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-15 bg-white border-t border-[#D8E2D4] flex items-center justify-around px-1"
      >
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center justify-center min-w-[56px] py-1 text-[11px] font-medium cursor-pointer ${
            route === 'home' ? 'text-[#174C32] font-semibold' : 'text-[#20372A]/65'
          }`}
        >
          <Home className="h-5 w-5 mb-0.5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('marketplace', { category: 'waste' })}
          className={`flex flex-col items-center justify-center min-w-[56px] py-1 text-[11px] font-medium cursor-pointer ${
            route === 'marketplace' || route === 'product'
              ? 'text-[#174C32] font-semibold'
              : 'text-[#20372A]/65'
          }`}
        >
          <Store className="h-5 w-5 mb-0.5" />
          <span>Market</span>
        </button>

        <button
          type="button"
          onClick={() => (user ? onOpenAddListing() : onOpenAuth())}
          className="flex flex-col items-center justify-center min-w-[56px] py-1 text-[11px] font-semibold text-[#174C32] cursor-pointer"
        >
          <PlusCircle className="h-5 w-5 mb-0.5 text-[#35A853]" />
          <span>Add</span>
        </button>

        <button
          type="button"
          onClick={() => (user ? onNavigate('messages') : onOpenAuth())}
          className={`relative flex flex-col items-center justify-center min-w-[56px] py-1 text-[11px] font-medium cursor-pointer ${
            route === 'messages' ? 'text-[#174C32] font-semibold' : 'text-[#20372A]/65'
          }`}
        >
          <MessageSquare className="h-5 w-5 mb-0.5" />
          <span>Messages</span>
          {unreadNotifications > 0 && (
            <span className="absolute top-0.5 right-3 h-4 min-w-4 px-1 rounded-full bg-[#C6A45B] text-[#064B2F] text-[10px] font-bold flex items-center justify-center tabular-nums">
              {unreadNotifications}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => (user ? onNavigate('profile') : onOpenAuth())}
          className={`flex flex-col items-center justify-center min-w-[56px] py-1 text-[11px] font-medium cursor-pointer ${
            route === 'profile' || route === 'seller' || route === 'driver' || route === 'admin'
              ? 'text-[#174C32] font-semibold'
              : 'text-[#20372A]/65'
          }`}
        >
          <UserIcon className="h-5 w-5 mb-0.5" />
          <span>Profile</span>
        </button>
      </nav>
    </>
  );
};
