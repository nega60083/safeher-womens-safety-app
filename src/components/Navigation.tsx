import React from 'react';
import {
  Home,
  ShieldAlert,
  Clock,
  MapPin,
  Users,
  MessageSquareHeart,
  UserCircle2,
  ShieldCheck,
} from 'lucide-react';
import { ScreenId } from '../types/safety';

interface NavigationProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  sosActive: boolean;
  checkInActive: boolean;
  userName: string;
}

interface NavItem {
  id: ScreenId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'sos', label: 'Smart SOS', shortLabel: 'SOS', icon: ShieldAlert },
  { id: 'checkin', label: 'Smart Check-In', shortLabel: 'Check-In', icon: Clock },
  { id: 'safezone', label: 'SafeZone', shortLabel: 'SafeZone', icon: MapPin },
  { id: 'guardians', label: 'Guardian Circle', shortLabel: 'Circle', icon: Users },
  { id: 'assistant', label: 'AI Assistant', shortLabel: 'Assistant', icon: MessageSquareHeart },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: UserCircle2 },
];

const MOBILE_BOTTOM_IDS: ScreenId[] = ['home', 'sos', 'checkin', 'safezone', 'guardians'];

export const Navigation: React.FC<NavigationProps> = ({
  activeScreen,
  onNavigate,
  sosActive,
  checkInActive,
  userName,
}) => {
  const mobileBottomItems = ALL_NAV_ITEMS.filter((item) => MOBILE_BOTTOM_IDS.includes(item.id));
  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'SH';

  return (
    <>
      {/* Mobile Compact Top Bar (<= 52px) */}
      <header className="md:hidden sticky top-0 z-40 h-13 px-4 flex items-center justify-between bg-[#090C1D]/90 backdrop-blur-md border-b border-purple-500/15">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2 min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 rounded-lg"
        >
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-pink-500 via-purple-600 to-indigo-600 flex items-center justify-center shadow-sm shadow-pink-500/30">
            <ShieldCheck className="w-4 h-4 text-white" />
          </span>
          <span className="font-display font-bold text-lg tracking-tight text-white whitespace-nowrap shrink-0">
            SafeHer
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            aria-label="Open AI Safety Assistant"
            className={`min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeScreen === 'assistant'
                ? 'bg-purple-500/25 text-purple-200 border border-purple-400/40'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <MessageSquareHeart className="w-4 h-4 text-pink-400" />
            <span>AI Guide</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Open Profile"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
              activeScreen === 'profile'
                ? 'bg-pink-500/20 ring-1 ring-pink-400/60'
                : 'hover:bg-white/5'
            }`}
          >
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white text-xs font-semibold flex items-center justify-center">
              {initials}
            </span>
          </button>
        </div>
      </header>

      {/* Desktop / Tablet Sidebar Navigation Rail */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 md:shrink-0 md:sticky md:top-0 md:h-screen bg-[#0B0E22] border-r border-purple-500/15 px-4 py-6 justify-between">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 px-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 rounded-xl"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-500 via-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-pink-500/25 shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </span>
            <div>
              <div className="font-display font-bold text-xl tracking-tight text-white leading-none">
                SafeHer
              </div>
              <div className="text-[11px] text-purple-300/75 mt-1">
                Journey · Safety · Confidence
              </div>
            </div>
          </button>

          <nav className="space-y-1.5" aria-label="Primary Navigation">
            {ALL_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeScreen === item.id;
              const isSosItem = item.id === 'sos';
              const isCheckInItem = item.id === 'checkin';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                    isActive
                      ? isSosItem
                        ? 'bg-gradient-to-r from-rose-500/25 to-pink-500/15 text-rose-100 border border-rose-500/40'
                        : 'bg-gradient-to-r from-purple-500/25 to-pink-500/10 text-white border border-purple-400/35'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-4.5 h-4.5 shrink-0 ${
                        isSosItem
                          ? sosActive || isActive
                            ? 'text-rose-400'
                            : 'text-rose-400/80'
                          : isActive
                            ? 'text-pink-400'
                            : 'text-purple-300/70'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>

                  {isSosItem && sosActive && (
                    <span className="text-[11px] font-semibold text-rose-300">Active</span>
                  )}
                  {isCheckInItem && checkInActive && (
                    <span className="text-[11px] font-semibold text-purple-300">Live</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-purple-500/15">
          <button
            type="button"
            onClick={() => onNavigate('sos')}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-900/40 active:scale-[0.98] transition-all"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>{sosActive ? 'View Active SOS' : 'Emergency SOS'}</span>
          </button>

          <p className="text-[11px] leading-relaxed text-slate-400 px-1">
            Interactive safety prototype. SMS, calls, and escalations are simulated locally for demonstration.
          </p>
        </div>
      </aside>

      {/* Mobile Bottom Thumb-Zone Tab Bar (60px) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#090C1D]/95 backdrop-blur-lg border-t border-purple-500/20 pb-safe"
      >
        <div className="grid grid-cols-5 h-15 items-center px-1">
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            const isSos = item.id === 'sos';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                  isActive
                    ? isSos
                      ? 'text-rose-400'
                      : 'text-pink-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                  {isSos && sosActive && (
                    <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-rose-500" />
                  )}
                  {item.id === 'checkin' && checkInActive && (
                    <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-purple-400" />
                  )}
                </div>
                <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
