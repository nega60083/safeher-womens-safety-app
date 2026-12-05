import React from 'react';
import { motion } from 'motion/react';
import {
  Home,
  ShieldAlert,
  Clock,
  MapPin,
  Users,
  MessageSquareHeart,
  UserCircle2,
} from 'lucide-react';
import { SafeHerLogo } from './SafeHerLogo';
import { ScreenId } from '../types/safety';

interface NavigationProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  sosActive: boolean;
  checkInActive: boolean;
  userName: string;
  userPhotoUrl?: string | null;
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
  userPhotoUrl,
}) => {
  const mobileBottomItems = ALL_NAV_ITEMS.filter((item) => MOBILE_BOTTOM_IDS.includes(item.id));
  const initials =
    userName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'SH';

  return (
    <>
      {/* Mobile Compact Top Bar */}
      <header className="md:hidden sticky top-0 z-40 h-15 px-4 flex items-center justify-between bg-[#2B0715]/88 backdrop-blur-xl border-b border-[#D6A0A5]/25">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="SafeHer Home"
          className="flex items-center gap-2 min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C18A] cursor-pointer"
        >
          <SafeHerLogo size="sm" floating={false} />
          <span className="font-display font-bold text-lg tracking-tight text-[#FFF4EF] whitespace-nowrap shrink-0">
            SafeHer
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            aria-label="Open AI Safety Assistant"
            className={`min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeScreen === 'assistant'
                ? 'bg-[#51152E] text-[#FFF4EF] border border-[#E8C18A]/45 shadow-sm'
                : 'text-[#D8BFC5] hover:text-[#FFF4EF] hover:bg-[#51152E]/60'
            }`}
          >
            <MessageSquareHeart className="w-4 h-4 text-[#E8C18A]" />
            <span>AI Guide</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Open Profile"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-all cursor-pointer ${
              activeScreen === 'profile'
                ? 'bg-[#51152E] ring-1 ring-[#E8C18A]/70'
                : 'hover:bg-[#51152E]/60'
            }`}
          >
            {userPhotoUrl ? (
              <img
                src={userPhotoUrl}
                alt={userName || 'User profile'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#E8C18A]/70 shadow-md"
              />
            ) : (
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#E8C18A] to-[#D6A0A5] text-[#2B0715] text-xs font-bold flex items-center justify-center shadow-md">
                {initials}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Desktop / Tablet Royal Burgundy Glassmorphic Navigation Rail */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 md:shrink-0 md:sticky md:top-0 md:h-screen bg-[#3D0B20]/82 backdrop-blur-2xl border-r border-[#D6A0A5]/25 px-4 py-6 justify-between z-30">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="SafeHer Home"
            className="flex items-center gap-3 px-1.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C18A] cursor-pointer group"
          >
            <SafeHerLogo size="md" floating />
            <div>
              <div className="font-display font-bold text-xl tracking-tight text-[#FFF4EF] leading-none group-hover:text-[#E8C18A] transition-colors">
                SafeHer
              </div>
              <div className="text-[11px] text-[#D8BFC5] mt-1">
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
                  className={`relative w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C18A] ${
                    isActive
                      ? 'text-[#FFF4EF]'
                      : 'text-[#D8BFC5] hover:text-[#FFF4EF] hover:bg-[#51152E]/50'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-highlight"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className={`absolute inset-0 rounded-xl border ${
                        isSosItem
                          ? 'bg-gradient-to-r from-[#8D193A]/75 via-[#51152E]/85 to-[#3D0B20]/60 border-[#E8C18A]/50 shadow-[0_0_22px_rgba(214,160,165,0.22)]'
                          : 'bg-gradient-to-r from-[#51152E] via-[#51152E]/80 to-transparent border-[#D6A0A5]/35 shadow-[0_6px_20px_rgba(18,2,8,0.35)]'
                      }`}
                    />
                  )}

                  <span className="relative z-10 flex items-center gap-3">
                    <Icon
                      className={`w-4.5 h-4.5 shrink-0 ${
                        isSosItem
                          ? sosActive || isActive
                            ? 'text-[#E8C18A]'
                            : 'text-[#D6A0A5]'
                          : isActive
                            ? 'text-[#E8C18A]'
                            : 'text-[#D6A0A5]/80'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>

                  {isSosItem && sosActive && (
                    <span className="relative z-10 text-[11px] font-semibold text-[#E8C18A]">
                      Active
                    </span>
                  )}
                  {isCheckInItem && checkInActive && (
                    <span className="relative z-10 text-[11px] font-semibold text-[#E8C18A]">
                      Live
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-[#D6A0A5]/25">
          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onNavigate('sos')}
            className="animate-sos-breathe w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#9B1B3B] via-[#7A1632] to-[#51152E] hover:from-[#B02145] hover:to-[#651B3A] text-[#FFF4EF] font-semibold text-sm flex items-center justify-center gap-2 border border-[#E8C18A]/50 transition-all cursor-pointer whitespace-nowrap"
          >
            <ShieldAlert className="w-4 h-4 text-[#E8C18A] shrink-0" />
            <span>{sosActive ? 'View Active SOS' : 'Emergency SOS'}</span>
          </motion.button>

          <p className="text-[11px] leading-relaxed text-[#D8BFC5]/80 px-1">
            SOS escalates to your Primary &amp; Secondary Guardians with latest GPS. Auto-calling requires the native Android platform; browsers use manual dialler confirmation.
          </p>
        </div>
      </aside>

      {/* Mobile Bottom Thumb-Zone Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#2B0715]/94 backdrop-blur-xl border-t border-[#D6A0A5]/25 pb-safe"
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
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#E8C18A]'
                    : 'text-[#D8BFC5] hover:text-[#FFF4EF]'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                  {isSos && sosActive && (
                    <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#E8C18A]" />
                  )}
                  {item.id === 'checkin' && checkInActive && (
                    <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#D6A0A5]" />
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
