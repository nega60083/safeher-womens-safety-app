import React from 'react';
import { motion } from 'motion/react';
import {
  ShieldAlert,
  Clock,
  MapPin,
  Users,
  MessageSquareHeart,
  VolumeX,
  ArrowRight,
  Navigation as NavIcon,
} from 'lucide-react';
import { SafeHerLogo } from '../components/SafeHerLogo';
import { LocationPanel } from '../components/LocationPanel';
import {
  CheckInSession,
  GuardianContact,
  LocationState,
  ScreenId,
  SosState,
} from '../types/safety';

interface HomeScreenProps {
  userName: string;
  location: LocationState;
  guardians: GuardianContact[];
  sosState: SosState;
  checkIn: CheckInSession;
  onTriggerSos: (silent?: boolean) => void;
  onRefreshLocation: () => void;
  onNavigate: (screen: ScreenId) => void;
}

const HERO_PARTICLES = [
  { left: '8%', top: '24%', size: 4, tone: 'bg-[#E8C18A]', duration: 9, delay: 0 },
  { left: '16%', top: '68%', size: 3, tone: 'bg-[#D6A0A5]', duration: 11, delay: 1.2 },
  { left: '28%', top: '38%', size: 5, tone: 'bg-[#E8C18A]', duration: 13, delay: 0.6 },
  { left: '42%', top: '76%', size: 3.5, tone: 'bg-[#FFF4EF]', duration: 10, delay: 2.1 },
  { left: '54%', top: '20%', size: 4, tone: 'bg-[#D6A0A5]', duration: 12, delay: 1.5 },
  { left: '66%', top: '64%', size: 3, tone: 'bg-[#E8C18A]', duration: 9.5, delay: 0.4 },
  { left: '78%', top: '28%', size: 4.5, tone: 'bg-[#D6A0A5]', duration: 12.5, delay: 1.9 },
  { left: '88%', top: '72%', size: 3.5, tone: 'bg-[#E8C18A]', duration: 11.5, delay: 0.9 },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  userName,
  location,
  guardians,
  sosState,
  checkIn,
  onTriggerSos,
  onRefreshLocation,
  onNavigate,
}) => {
  const uid = React.useId().replace(/:/g, '');
  const firstName = userName.trim().split(' ')[0] || 'Friend';
  const hasRealGps = location.latitude !== null && location.longitude !== null;

  const formatShortTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const quickCards = [
    {
      id: 'checkin' as const,
      title: 'Smart Check-In',
      description: 'Journey arrival timers with missed check-in alerts.',
      Icon: Clock,
      iconTone: 'from-[#E8C18A]/20 to-[#51152E]/60 border-[#E8C18A]/35 text-[#E8C18A]',
    },
    {
      id: 'safezone' as const,
      title: 'SafeZone Map',
      description: 'Nearby police stations, hospitals, pharmacies, and safe places.',
      Icon: MapPin,
      iconTone: 'from-[#D6A0A5]/20 to-[#51152E]/60 border-[#D6A0A5]/35 text-[#D6A0A5]',
    },
    {
      id: 'guardians' as const,
      title: 'Guardian Circle',
      description: `${guardians.length} trusted contacts and acknowledgement status.`,
      Icon: Users,
      iconTone: 'from-[#E8C18A]/20 to-[#51152E]/60 border-[#D6A0A5]/35 text-[#E8C18A]',
    },
    {
      id: 'assistant' as const,
      title: 'AI Safety Assistant',
      description: 'Calm, situation-aware safety guidance anytime.',
      Icon: MessageSquareHeart,
      iconTone: 'from-[#D6A0A5]/20 to-[#51152E]/60 border-[#E8C18A]/35 text-[#D6A0A5]',
    },
  ];

  return (
    <div className="space-y-7">
      {/* Cinematic Royal Burgundy Hero Section with Floating Rose-Gold Particles & Flowing Light */}
      <section className="relative overflow-hidden rounded-3xl p-6 sm:p-10 bg-gradient-to-br from-[#4E122B]/90 via-[#2B0715]/95 to-[#1E040E]/98 backdrop-blur-2xl border border-[#D6A0A5]/25 shadow-[0_24px_64px_rgba(14,2,7,0.68)]">
        {/* Flowing Royal Burgundy & Rose-Gold Light Blooms */}
        <div
          aria-hidden="true"
          className="animate-aurora-one absolute -top-28 -left-20 w-88 h-88 rounded-full bg-gradient-to-tr from-[#7A1D3E]/45 via-[#D6A0A5]/18 to-[#E8C18A]/14 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="animate-aurora-two absolute -bottom-32 -right-20 w-96 h-96 rounded-full bg-gradient-to-tl from-[#51152E]/65 via-[#E8C18A]/16 to-[#D6A0A5]/12 blur-3xl pointer-events-none"
        />
        <motion.div
          aria-hidden="true"
          animate={{ x: ['-18%', '18%', '-18%'], opacity: [0.16, 0.34, 0.16] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-y-0 left-1/4 w-1/2 bg-gradient-to-r from-transparent via-[#E8C18A]/12 to-transparent blur-2xl pointer-events-none"
        />

        {/* Floating Rose-Gold Particles */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
          {HERO_PARTICLES.map((particle, idx) => (
            <motion.span
              key={idx}
              animate={{
                y: [0, -28, 0],
                x: [0, idx % 2 === 0 ? 10 : -10, 0],
                opacity: [0.18, 0.72, 0.18],
                scale: [0.85, 1.2, 0.85],
              }}
              transition={{
                duration: particle.duration,
                delay: particle.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              style={{
                left: particle.left,
                top: particle.top,
                width: particle.size,
                height: particle.size,
              }}
              className={`absolute rounded-full ${particle.tone} shadow-[0_0_12px_rgba(232,193,138,0.6)]`}
            />
          ))}
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Uploaded SafeHer Companion (Subtle Animations) + Standalone Rose-Gold SafeHer Logo + Welcome Heading */}
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-center sm:items-center gap-6 sm:gap-8 text-center sm:text-left">
            <div className="shrink-0 flex items-center justify-center">
              {/* Gentle breathing movement */}
              <motion.div
                animate={{
                  y: [0, -2, 0],
                  scaleY: [1, 1.014, 1],
                  scaleX: [1, 1.004, 1],
                }}
                transition={{
                  duration: 4.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                style={{ transformOrigin: 'center bottom' }}
                className="relative w-36 sm:w-40 aspect-[1205/1305] select-none pointer-events-none"
              >
                {/* Slight natural head & upper-posture movement */}
                <motion.div
                  animate={{ rotate: [-0.85, 1.0, -0.85] }}
                  transition={{
                    duration: 6.4,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  style={{ transformOrigin: '52% 68%' }}
                  className="relative w-full h-full drop-shadow-[0_14px_28px_rgba(14,2,7,0.65)]"
                >
                  {/* Seamless blazer-shoulder fill behind the thumb seam during wave rotation */}
                  <svg
                    viewBox="0 0 1205 1305"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <defs>
                      <linearGradient id={`shoulderFill-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#661829" />
                        <stop offset="26%" stopColor="#470919" />
                        <stop offset="65%" stopColor="#29030C" />
                        <stop offset="100%" stopColor="#170105" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M315 612 Q342 604 365 606 L365 812 L310 812 Z"
                      fill={`url(#shoulderFill-${uid})`}
                    />
                  </svg>

                  {/* Base character image (excluding waving hand above wrist cuff) */}
                  <img
                    src="/assets/aistudio/image_54883a68.png"
                    alt="SafeHer companion welcoming you"
                    draggable={false}
                    style={{
                      clipPath:
                        'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 60.4%, 18.4% 60.4%, 22.9% 62.5%, 27.9% 61.1%, 29.7% 46.7%, 29.5% 44.1%, 27% 42.1%, 27% 34%, 0% 34%)',
                    }}
                    className="w-full h-full object-contain bg-transparent select-none pointer-events-none"
                  />

                  {/* Slow, friendly hand-waving animation pivoting smoothly from wrist cuff */}
                  <motion.div
                    animate={{ rotate: [0, -4.8, 2.2, -4.8, 0] }}
                    transition={{
                      duration: 4.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{
                      transformOrigin: '22.9% 62.5%',
                      clipPath:
                        'polygon(10% 34%, 27% 34%, 27% 42.1%, 29.5% 44.1%, 29.7% 46.7%, 27.9% 61.1%, 22.9% 62.5%, 18.4% 60.4%, 10% 60.4%)',
                    }}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <img
                      src="/assets/aistudio/image_54883a68.png"
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="w-full h-full object-contain bg-transparent select-none pointer-events-none"
                    />
                  </motion.div>

                  {/* Occasional soft smile subtle expression & warm cheek bloom */}
                  <motion.div
                    aria-hidden="true"
                    animate={{
                      opacity: [0, 0, 0.92, 0.92, 0],
                      scaleX: [1, 1, 1.024, 1.024, 1],
                      y: [0, 0, -0.4, -0.4, 0],
                    }}
                    transition={{
                      duration: 7.8,
                      times: [0, 0.28, 0.45, 0.7, 1],
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{
                      WebkitMaskImage:
                        'radial-gradient(ellipse 6.5% 2.3% at 52.6% 28.1%, rgba(0,0,0,1) 45%, rgba(0,0,0,0) 95%)',
                      maskImage:
                        'radial-gradient(ellipse 6.5% 2.3% at 52.6% 28.1%, rgba(0,0,0,1) 45%, rgba(0,0,0,0) 95%)',
                      transformOrigin: '52.6% 28.1%',
                    }}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <img
                      src="/assets/aistudio/image_54883a68.png"
                      alt=""
                      draggable={false}
                      style={{
                        clipPath:
                          'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 60.4%, 18.4% 60.4%, 22.9% 62.5%, 27.9% 61.1%, 29.7% 46.7%, 29.5% 44.1%, 27% 42.1%, 27% 34%, 0% 34%)',
                      }}
                      className="w-full h-full object-contain bg-transparent select-none pointer-events-none"
                    />
                  </motion.div>
                  <motion.div
                    aria-hidden="true"
                    animate={{ opacity: [0, 0, 0.24, 0.24, 0] }}
                    transition={{
                      duration: 7.8,
                      times: [0, 0.28, 0.45, 0.7, 1],
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{ left: '39%', top: '22%', width: '28%', height: '8%' }}
                    className="absolute rounded-full bg-[radial-gradient(circle,rgba(232,193,138,0.42)_0%,rgba(214,160,165,0.22)_58%,transparent_100%)] blur-sm mix-blend-soft-light pointer-events-none"
                  />

                  {/* Natural blinking (pixel-locked to 1205x1305 eye coordinates) */}
                  <svg
                    viewBox="0 0 1205 1305"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <defs>
                      <linearGradient id={`lidLeft-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#D4977E" />
                        <stop offset="68%" stopColor="#BA765D" />
                        <stop offset="100%" stopColor="#8C4E3C" />
                      </linearGradient>
                      <linearGradient id={`lidRight-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#CE9178" />
                        <stop offset="68%" stopColor="#B47158" />
                        <stop offset="100%" stopColor="#884B39" />
                      </linearGradient>
                      <filter id={`lidFeather-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
                        <feGaussianBlur stdDeviation="2.5" />
                      </filter>
                      <clipPath id={`eyeClipLeft-${uid}`}>
                        <path d="M515 273 Q557 250 598 272 Q557 294 515 273 Z" />
                      </clipPath>
                      <clipPath id={`eyeClipRight-${uid}`}>
                        <path d="M668 263 Q708 240 749 262 Q708 284 668 263 Z" />
                      </clipPath>
                    </defs>

                    {/* Left Eye Blink */}
                    <g clipPath={`url(#eyeClipLeft-${uid})`}>
                      <motion.ellipse
                        cx="557"
                        cy="272"
                        rx="43"
                        ry="24"
                        fill={`url(#lidLeft-${uid})`}
                        filter={`url(#lidFeather-${uid})`}
                        initial={{ scaleY: 0, opacity: 0 }}
                        animate={{
                          scaleY: [0, 0, 1, 0, 0, 0, 1, 0, 0],
                          opacity: [0, 0, 0.98, 0, 0, 0, 0.98, 0, 0],
                        }}
                        transition={{
                          duration: 5.6,
                          times: [0, 0.42, 0.445, 0.47, 0.78, 0.8, 0.822, 0.845, 1],
                          repeat: Infinity,
                        }}
                        style={{ transformOrigin: '557px 252px' }}
                      />
                      <motion.path
                        d="M517 274 Q557 283 596 273"
                        stroke="#2B0F09"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        fill="none"
                        initial={{ opacity: 0 }}
                        animate={{
                          opacity: [0, 0, 0.9, 0, 0, 0, 0.9, 0, 0],
                        }}
                        transition={{
                          duration: 5.6,
                          times: [0, 0.42, 0.445, 0.47, 0.78, 0.8, 0.822, 0.845, 1],
                          repeat: Infinity,
                        }}
                      />
                    </g>

                    {/* Right Eye Blink */}
                    <g clipPath={`url(#eyeClipRight-${uid})`}>
                      <motion.ellipse
                        cx="708"
                        cy="262"
                        rx="43"
                        ry="24"
                        fill={`url(#lidRight-${uid})`}
                        filter={`url(#lidFeather-${uid})`}
                        initial={{ scaleY: 0, opacity: 0 }}
                        animate={{
                          scaleY: [0, 0, 1, 0, 0, 0, 1, 0, 0],
                          opacity: [0, 0, 0.98, 0, 0, 0, 0.98, 0, 0],
                        }}
                        transition={{
                          duration: 5.6,
                          times: [0, 0.42, 0.445, 0.47, 0.78, 0.8, 0.822, 0.845, 1],
                          repeat: Infinity,
                        }}
                        style={{ transformOrigin: '708px 242px' }}
                      />
                      <motion.path
                        d="M670 264 Q708 273 747 263"
                        stroke="#2B0F09"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        fill="none"
                        initial={{ opacity: 0 }}
                        animate={{
                          opacity: [0, 0, 0.9, 0, 0, 0, 0.9, 0, 0],
                        }}
                        transition={{
                          duration: 5.6,
                          times: [0, 0.42, 0.445, 0.47, 0.78, 0.8, 0.822, 0.845, 1],
                          repeat: Infinity,
                        }}
                      />
                    </g>
                  </svg>
                </motion.div>
              </motion.div>
            </div>

            <div className="flex flex-col items-center sm:items-start space-y-4">
              <SafeHerLogo size="lg" floating />

              <div className="space-y-2">
                <p className="text-xs font-medium tracking-widest uppercase text-[#E8C18A]">
                  Your Journey · Your Safety · Your Confidence
                </p>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight bg-gradient-to-r from-[#FFF4EF] via-[#FFF4EF] to-[#E8C18A] bg-clip-text text-transparent leading-tight">
                  Welcome back, {firstName}
                </h1>
              </div>

              {/* Essential Live GPS & Guardian Status */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-2 text-xs sm:text-sm text-[#D8BFC5]">
                <span className="inline-flex items-center gap-1.5">
                  <NavIcon className="w-4 h-4 text-[#E8C18A]" />
                  <span>
                    {hasRealGps
                      ? 'Live GPS Ready'
                      : location.permission === 'denied'
                        ? 'GPS Permission Denied'
                        : 'GPS Permission Not Granted'}
                  </span>
                </span>
                <span aria-hidden="true" className="text-[#D6A0A5]/50">·</span>
                <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                  <Users className="w-4 h-4 text-[#D6A0A5]" />
                  <span>{guardians.length} Guardians Ready</span>
                </span>
                {checkIn.active && (
                  <>
                    <span aria-hidden="true" className="text-[#D6A0A5]/50">·</span>
                    <span className="text-[#E8C18A] font-mono-tabular font-medium">
                      {checkIn.status === 'awaiting_response'
                        ? `Confirm Arrival ${formatShortTimer(checkIn.responseSecondsLeft)}`
                        : `Check-In ${formatShortTimer(checkIn.remainingSeconds)}`}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Large Central SOS Button with Refined Rose-Gold Glow */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center py-2">
            <div className="relative flex items-center justify-center">
              <span className="animate-sos-ripple absolute w-52 h-52 sm:w-56 sm:h-56 rounded-full bg-[#D6A0A5]/22 pointer-events-none" />
              <span className="animate-sos-ripple-delayed absolute w-52 h-52 sm:w-56 sm:h-56 rounded-full bg-[#E8C18A]/18 pointer-events-none" />
              <span
                aria-hidden="true"
                className="absolute w-48 h-48 sm:w-52 sm:h-52 rounded-full border border-[#D6A0A5]/35 pointer-events-none"
              />

              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.14 }}
                onClick={() => onTriggerSos(false)}
                className="animate-sos-breathe relative z-10 w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-gradient-to-br from-[#A61C40] via-[#7A1431] to-[#3D0B20] text-[#FFF4EF] flex flex-col items-center justify-center gap-2 border-2 border-[#E8C18A]/70 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#E8C18A]/60 cursor-pointer"
              >
                <ShieldAlert className="w-9 h-9 text-[#E8C18A] drop-shadow" />
                <span className="font-display text-3xl font-bold tracking-wider text-[#FFF4EF] leading-none">
                  SOS
                </span>
                <span className="text-[11px] font-medium tracking-wide text-[#D8BFC5]">
                  {sosState.status === 'idle' ||
                  sosState.status === 'resolved' ||
                  sosState.status === 'cancelled'
                    ? 'Tap for Help'
                    : 'View Active Alert'}
                </span>
              </motion.button>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onTriggerSos(true)}
                className="btn-burgundy-glass min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <VolumeX className="w-3.5 h-3.5 text-[#D6A0A5]" />
                <span>Silent SOS Demo</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigate('guardians')}
                className="btn-champagne min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Guardian Circle</span>
              </motion.button>
            </div>
          </div>
        </div>
      </section>

      {/* Real GPS Location & Street Address Panel */}
      <LocationPanel
        location={location}
        onRequestOrRefresh={onRefreshLocation}
        title="Your Current Location"
        compact
      />

      {/* Active Journey Quick Banner if Live */}
      {checkIn.active && (
        <section className="glass-card rounded-2xl border-[#E8C18A]/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#E8C18A]">
              {checkIn.status === 'awaiting_response'
                ? 'Arrival Check · Confirm Safety Within 30s'
                : `Active Smart Check-In · ${checkIn.transportMode}`}
            </p>
            <p className="text-sm sm:text-base font-semibold text-[#FFF4EF]">
              Heading to {checkIn.destination}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-tabular text-xl font-bold text-[#E8C18A]">
              {checkIn.status === 'awaiting_response'
                ? formatShortTimer(checkIn.responseSecondsLeft)
                : formatShortTimer(checkIn.remainingSeconds)}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('checkin')}
              className="btn-champagne min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              {checkIn.status === 'awaiting_response' ? 'Confirm Safe' : 'Manage Check-In'}
            </button>
          </div>
        </section>
      )}

      {/* 4 Core Workflow Glassmorphic Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {quickCards.map((card, index) => {
          const Icon = card.Icon;
          return (
            <motion.button
              key={card.id}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: index * 0.04, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => onNavigate(card.id)}
              className="glass-card-interactive group text-left rounded-2xl p-5 flex flex-col justify-between gap-4 min-h-[144px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C18A]"
            >
              <div className="flex items-start justify-between">
                <span
                  className={`w-10 h-10 rounded-xl bg-gradient-to-br border flex items-center justify-center ${card.iconTone}`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <ArrowRight className="w-4 h-4 text-[#D8BFC5] group-hover:text-[#E8C18A] group-hover:translate-x-1 transition-all" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-[#FFF4EF]">
                  {card.title}
                </h2>
                <p className="text-xs text-[#D8BFC5] mt-1 leading-relaxed">
                  {card.description}
                </p>
              </div>
            </motion.button>
          );
        })}
      </section>

      {/* Transparent Prototype Disclosure */}
      <footer className="pt-3 border-t border-[#D6A0A5]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#D8BFC5]/85">
        <span>
          SOS escalates to your Primary and Secondary Guardians with latest GPS. Automatic calling is supported only on the native Android platform.
        </span>
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="text-[#E8C18A] hover:text-[#FFF4EF] text-left sm:text-right whitespace-nowrap shrink-0 underline underline-offset-2 cursor-pointer"
        >
          Safety &amp; Privacy Settings
        </button>
      </footer>
    </div>
  );
};
