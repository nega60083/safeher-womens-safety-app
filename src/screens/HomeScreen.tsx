import React, { useState } from 'react';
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
import { Mascot } from '../components/Mascot';
import {
  CheckInSession,
  GuardianContact,
  LocationState,
  MascotMood,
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
  onNavigate: (screen: ScreenId) => void;
}

const GREETING_QUOTES = [
  'Ready whenever you step out. Tap SOS anytime for instant simulated protection.',
  'Walk with confidence — your Guardian Circle and SafeZone map are one tap away.',
  'Starting a late commute? Set a Smart Check-In timer before you head out.',
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  userName,
  location,
  guardians,
  sosState,
  checkIn,
  onTriggerSos,
  onNavigate,
}) => {
  const [mascotMoodOverride, setMascotMoodOverride] = useState<MascotMood | null>(null);
  const [quoteIdx, setQuoteIdx] = useState(0);

  const firstName = userName.trim().split(' ')[0] || 'Friend';

  const defaultMood: MascotMood =
    sosState.status === 'active' || sosState.status === 'escalated' || checkIn.status === 'missed'
      ? 'concerned'
      : checkIn.active
        ? 'walking'
        : 'waving';

  const activeMood = mascotMoodOverride ?? defaultMood;

  const handleMascotTap = () => {
    const order: MascotMood[] = ['waving', 'happy', 'walking', 'concerned'];
    const nextIdx = (order.indexOf(activeMood) + 1) % order.length;
    setMascotMoodOverride(order[nextIdx]);
    setQuoteIdx((prev) => (prev + 1) % GREETING_QUOTES.length);
  };

  const formatShortTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Hero Section: Mascot + Welcome + Glowing SOS Focal Anchor */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#141938] via-[#121232] to-[#1D1234] border border-purple-400/20 p-5 sm:p-8">
        <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-pink-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-purple-600/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Mascot & Welcome Message */}
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            <div className="shrink-0 flex flex-col items-center">
              <Mascot mood={activeMood} size="lg" onTap={handleMascotTap} />
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-purple-200/75">
                <span>Aria · {activeMood}</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleMascotTap}
                  className="text-pink-300 hover:text-pink-200 underline underline-offset-2 focus:outline-none"
                >
                  Change mood
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <p className="text-xs font-medium tracking-wide text-pink-300">
                SafeHer · Your Journey. Your Safety. Your Confidence.
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
                Welcome back, {firstName}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                {GREETING_QUOTES[quoteIdx]}
              </p>

              {/* Unboxed status summary metadata */}
              <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs text-purple-200/80">
                <span className="inline-flex items-center gap-1.5">
                  <NavIcon className="w-3.5 h-3.5 text-pink-400" />
                  <span>{location.isSampleFallback ? 'Sample GPS District' : 'Live GPS Active'}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{guardians.length} Guardians Ready</span>
                {checkIn.active && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-pink-300 font-mono-tabular">
                      Check-In {formatShortTimer(checkIn.remainingSeconds)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Central Glowing Pulsing SOS Button */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center py-4">
            <div className="relative flex items-center justify-center">
              <span className="animate-sos-ripple absolute w-44 h-44 rounded-full bg-rose-500/25 pointer-events-none" />
              <span className="animate-sos-ripple-delayed absolute w-44 h-44 rounded-full bg-pink-500/20 pointer-events-none" />

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                whileHover={{ scale: 1.03 }}
                onClick={() => onTriggerSos(false)}
                className="relative z-10 w-38 h-38 sm:w-42 sm:h-42 rounded-full bg-gradient-to-br from-rose-500 via-pink-600 to-purple-700 text-white flex flex-col items-center justify-center gap-1.5 shadow-[0_0_45px_rgba(244,63,94,0.55)] border-2 border-pink-300/50 focus:outline-none focus-visible:ring-4 focus-visible:ring-pink-300 cursor-pointer"
              >
                <ShieldAlert className="w-9 h-9 text-white drop-shadow" />
                <span className="font-display text-2xl font-bold tracking-wider">SOS</span>
                <span className="text-[11px] font-medium text-pink-100/90">
                  {sosState.status === 'idle' || sosState.status === 'resolved'
                    ? 'Tap for Help'
                    : 'View Active Alert'}
                </span>
              </motion.button>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => onTriggerSos(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-purple-400/25 text-xs font-medium text-purple-100 flex items-center gap-2 transition-colors"
              >
                <VolumeX className="w-3.5 h-3.5 text-pink-300" />
                <span>Silent SOS Demo</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Active Journey or Alert Quick Banner if Live */}
      {checkIn.active && (
        <section className="rounded-2xl bg-[#131836] border border-purple-400/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-purple-300">
              Active Smart Check-In · {checkIn.transportMode}
            </p>
            <p className="text-sm sm:text-base font-semibold text-white">
              Heading to {checkIn.destination}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-tabular text-xl font-bold text-pink-300">
              {formatShortTimer(checkIn.remainingSeconds)}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('checkin')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Manage Check-In
            </button>
          </div>
        </section>
      )}

      {/* Feature Navigation Cards (4 core workflows) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('checkin')}
          className="group text-left rounded-2xl bg-[#10142A] hover:bg-[#151A38] border border-purple-500/20 hover:border-purple-400/45 p-5 transition-all flex flex-col justify-between gap-4 min-h-[140px]"
        >
          <div className="flex items-start justify-between">
            <span className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-300 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </span>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-pink-400 group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-white">Smart Check-In</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Set journey timers with automatic missed check-in escalation alerts.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('safezone')}
          className="group text-left rounded-2xl bg-[#10142A] hover:bg-[#151A38] border border-purple-500/20 hover:border-purple-400/45 p-5 transition-all flex flex-col justify-between gap-4 min-h-[140px]"
        >
          <div className="flex items-start justify-between">
            <span className="w-10 h-10 rounded-xl bg-pink-500/20 text-pink-300 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </span>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-pink-400 group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-white">SafeZone Map</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Explore sample nearby police booths, 24/7 hospitals, and pharmacies.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('guardians')}
          className="group text-left rounded-2xl bg-[#10142A] hover:bg-[#151A38] border border-purple-500/20 hover:border-purple-400/45 p-5 transition-all flex flex-col justify-between gap-4 min-h-[140px]"
        >
          <div className="flex items-start justify-between">
            <span className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </span>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-pink-400 group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-white">Guardian Circle</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Manage {guardians.length} trusted contacts and test live acknowledgement flows.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="group text-left rounded-2xl bg-[#10142A] hover:bg-[#151A38] border border-purple-500/20 hover:border-purple-400/45 p-5 transition-all flex flex-col justify-between gap-4 min-h-[140px]"
        >
          <div className="flex items-start justify-between">
            <span className="w-10 h-10 rounded-xl bg-fuchsia-500/20 text-fuchsia-300 flex items-center justify-center">
              <MessageSquareHeart className="w-5 h-5" />
            </span>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-pink-400 group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-white">AI Safety Assistant</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Get calm, situation-aware safety advice tailored to your surroundings.
            </p>
          </div>
        </button>
      </section>

      {/* Transparent Prototype Disclosure */}
      <footer className="pt-2 border-t border-purple-500/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          Prototype Demo Notice: Simulated SMS, calls, and emergency escalations stay local in your browser and are not transmitted to carriers or police.
        </span>
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="text-purple-300 hover:text-pink-300 text-left sm:text-right whitespace-nowrap shrink-0 underline underline-offset-2"
        >
          Location & Privacy Settings
        </button>
      </footer>
    </div>
  );
};
