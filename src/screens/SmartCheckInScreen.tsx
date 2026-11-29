import React, { useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Navigation,
  ShieldAlert,
  Play,
  FastForward,
} from 'lucide-react';
import { Mascot } from '../components/Mascot';
import { CheckInSession, GuardianContact, MascotMood } from '../types/safety';

interface SmartCheckInScreenProps {
  checkIn: CheckInSession;
  guardians: GuardianContact[];
  onStartCheckIn: (
    destination: string,
    mode: CheckInSession['transportMode'],
    minutes: number,
    guardianIds: string[]
  ) => void;
  onStartSecondsDemo: (
    destination: string,
    mode: CheckInSession['transportMode'],
    seconds: number,
    guardianIds: string[]
  ) => void;
  onMarkSafe: () => void;
  onSimulateMissed: () => void;
  onResetCheckIn: () => void;
  onEscalateToSos: () => void;
}

const DURATION_PRESETS = [
  { label: '15s Demo', seconds: 15 },
  { label: '5 min', seconds: 5 * 60 },
  { label: '15 min', seconds: 15 * 60 },
  { label: '30 min', seconds: 30 * 60 },
  { label: '45 min', seconds: 45 * 60 },
];

const TRANSPORT_MODES: CheckInSession['transportMode'][] = [
  'Walking',
  'Rideshare',
  'Public Transit',
  'Cab',
];

export const SmartCheckInScreen: React.FC<SmartCheckInScreenProps> = ({
  checkIn,
  guardians,
  onStartCheckIn,
  onStartSecondsDemo,
  onMarkSafe,
  onSimulateMissed,
  onResetCheckIn,
  onEscalateToSos,
}) => {
  const [destination, setDestination] = useState('Home — 12th Main Indiranagar');
  const [transportMode, setTransportMode] = useState<CheckInSession['transportMode']>('Walking');
  const [selectedSeconds, setSelectedSeconds] = useState<number>(15 * 60);
  const [customMinutes, setCustomMinutes] = useState('');
  const [selectedGuardians, setSelectedGuardians] = useState<string[]>(() =>
    guardians.slice(0, 2).map((g) => g.id)
  );

  const toggleGuardian = (id: string) => {
    setSelectedGuardians((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDest = destination.trim() || 'Destination';
    const notifyIds =
      selectedGuardians.length > 0 ? selectedGuardians : guardians.slice(0, 1).map((g) => g.id);

    const parsedCustom = Number(customMinutes);
    if (customMinutes.trim() && Number.isFinite(parsedCustom) && parsedCustom > 0) {
      onStartCheckIn(cleanDest, transportMode, Math.min(180, parsedCustom), notifyIds);
      return;
    }

    if (selectedSeconds < 60) {
      onStartSecondsDemo(cleanDest, transportMode, selectedSeconds, notifyIds);
    } else {
      onStartCheckIn(cleanDest, transportMode, selectedSeconds / 60, notifyIds);
    }
  };

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const mascotMood: MascotMood =
    checkIn.status === 'missed'
      ? 'concerned'
      : checkIn.status === 'safe'
        ? 'happy'
        : checkIn.active
          ? 'walking'
          : 'waving';

  const progressPercent =
    checkIn.totalSeconds > 0
      ? Math.max(0, Math.min(100, ((checkIn.totalSeconds - checkIn.remainingSeconds) / checkIn.totalSeconds) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-purple-300">
          Smart Check-In · Timed Journey Protection
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
          Journey Countdown & Safe Arrival
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Set your destination and expected arrival time. Confirm you&apos;re safe on arrival, or preview the missed check-in alert simulation.
        </p>
      </div>

      {/* Active / Safe / Missed State vs Setup Form */}
      {checkIn.status === 'idle' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleLaunch}
            className="lg:col-span-8 rounded-3xl bg-[#10142A] border border-purple-500/20 p-6 space-y-5"
          >
            <div className="space-y-2">
              <label htmlFor="checkin-dest" className="block text-sm font-medium text-purple-100">
                Destination
              </label>
              <input
                id="checkin-dest"
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Where are you heading?"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-purple-100">Travel Mode</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TRANSPORT_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTransportMode(mode)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                      transportMode === mode
                        ? 'bg-purple-600/35 border-pink-400/60 text-white'
                        : 'bg-[#080B1A] border-purple-500/20 text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-purple-100">
                Expected Arrival Timer
              </span>
              <div className="flex flex-wrap gap-2">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setSelectedSeconds(preset.seconds);
                      setCustomMinutes('');
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                      !customMinutes && selectedSeconds === preset.seconds
                        ? 'bg-pink-600/30 border-pink-400 text-white'
                        : 'bg-[#080B1A] border-purple-500/20 text-slate-300 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  placeholder="Custom min"
                  aria-label="Custom arrival minutes"
                  className="w-28 min-h-[44px] px-3 py-2 rounded-xl bg-[#080B1A] border border-purple-500/20 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-pink-400"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-purple-100">
                Notify if Check-In Missed (Simulated)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {guardians.map((g) => {
                  const checked = selectedGuardians.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGuardian(g.id)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between text-xs transition-colors ${
                        checked
                          ? 'bg-purple-500/20 border-purple-400/50 text-white'
                          : 'bg-[#080B1A] border-purple-500/15 text-slate-400'
                      }`}
                    >
                      <span className="truncate font-medium">{g.name}</span>
                      <span className="text-[11px] shrink-0 ml-2">
                        {checked ? 'Selected' : 'Tap to add'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] py-3 px-6 rounded-2xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-purple-900/40 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Start Smart Check-In Journey</span>
            </button>
          </form>

          <div className="lg:col-span-4 rounded-3xl bg-gradient-to-b from-[#151838] to-[#0E1126] border border-purple-500/20 p-6 flex flex-col items-center text-center space-y-3">
            <Mascot mood="walking" size="md" />
            <h2 className="font-display text-lg font-semibold text-white">
              Walk Companion Ready
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Tip: Select <span className="text-pink-300 font-medium">15s Demo</span> to quickly test an automated missed check-in alert, or use the manual trigger anytime during a journey.
            </p>
          </div>
        </div>
      ) : (
        <div
          className={`rounded-3xl p-6 sm:p-8 border ${
            checkIn.status === 'missed'
              ? 'bg-gradient-to-br from-rose-950/75 via-[#1C112B] to-[#10132A] border-rose-500/50'
              : checkIn.status === 'safe'
                ? 'bg-gradient-to-br from-emerald-950/50 via-[#121936] to-[#10132A] border-emerald-400/40'
                : 'bg-gradient-to-br from-[#16193B] via-[#121430] to-[#1B1233] border-purple-400/35'
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-4 flex flex-col items-center">
              <Mascot mood={mascotMood} size="lg" />
              <span className="mt-2 text-xs text-purple-200/80">
                {checkIn.status === 'missed'
                  ? 'Concerned · Check-in overdue'
                  : checkIn.status === 'safe'
                    ? 'Happy · Arrived safely'
                    : `Walking · ${checkIn.transportMode}`}
              </span>
            </div>

            <div className="lg:col-span-8 space-y-5 text-center lg:text-left">
              {checkIn.status === 'in_progress' && (
                <>
                  <div>
                    <p className="text-xs font-medium text-purple-300">
                      Journey Active · Started {checkIn.startedAt}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-white mt-1 flex items-center justify-center lg:justify-start gap-2">
                      <Navigation className="w-5 h-5 text-pink-400 shrink-0" />
                      <span>{checkIn.destination}</span>
                    </h2>
                  </div>

                  <div className="space-y-2">
                    <div className="font-mono-tabular text-5xl sm:text-6xl font-bold text-white tracking-tight">
                      {formatCountdown(checkIn.remainingSeconds)}
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onMarkSafe}
                      className="min-h-[48px] px-7 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-emerald-950/50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>I&apos;m Safe</span>
                    </button>

                    <button
                      type="button"
                      onClick={onSimulateMissed}
                      className="min-h-[48px] px-5 py-3 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 font-medium text-sm flex items-center gap-2 cursor-pointer"
                    >
                      <FastForward className="w-4 h-4 text-rose-300" />
                      <span>Demo: Simulate Missed Check-In</span>
                    </button>
                  </div>
                </>
              )}

              {checkIn.status === 'safe' && (
                <>
                  <div className="inline-flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Arrival Confirmed Safely</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Glad you reached {checkIn.destination} safely!
                  </h2>
                  <p className="text-sm text-slate-300">
                    Your simulated check-in timer has been closed and your Guardian Circle status returned to standby.
                  </p>
                  <button
                    type="button"
                    onClick={onResetCheckIn}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold"
                  >
                    Plan Another Journey
                  </button>
                </>
              )}

              {checkIn.status === 'missed' && (
                <>
                  <div className="inline-flex items-center gap-2 text-rose-300 text-sm font-semibold">
                    <AlertTriangle className="w-5 h-5" />
                    <span>MISSED CHECK-IN ALERT (SIMULATED)</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Timer expired before arrival confirmation
                  </h2>
                  <p className="text-sm text-rose-100/90 leading-relaxed">
                    SafeHer simulated an overdue check-in SMS and push notification with your last known coordinates to{' '}
                    {guardians
                      .filter((g) => checkIn.guardianIds.includes(g.id))
                      .map((g) => g.name)
                      .join(', ') || 'your Guardian Circle'}
                    . (Demonstration only — no real message was transmitted.)
                  </p>
                  <div className="flex flex-wrap gap-3 justify-center lg:justify-start pt-1">
                    <button
                      type="button"
                      onClick={onMarkSafe}
                      className="min-h-[48px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>I&apos;m Safe — Cancel Alert</span>
                    </button>
                    <button
                      type="button"
                      onClick={onEscalateToSos}
                      className="min-h-[48px] px-6 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center gap-2"
                    >
                      <ShieldAlert className="w-5 h-5" />
                      <span>Escalate to Smart SOS</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Helpful info row */}
      <div className="rounded-2xl bg-[#10142A] border border-purple-500/20 p-4 flex items-center gap-3 text-xs text-slate-300">
        <Clock className="w-4 h-4 text-purple-300 shrink-0" />
        <span>
          Missed check-in alerts automatically transition Aria to concerned mode and log simulated notifications in Smart SOS & Guardian Circle.
        </span>
      </div>
    </div>
  );
};
