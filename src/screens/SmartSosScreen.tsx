import React from 'react';
import {
  ShieldAlert,
  Volume2,
  VolumeX,
  MapPin,
  RefreshCw,
  CheckCircle2,
  PhoneCall,
  AlertTriangle,
  FastForward,
  ShieldOff,
} from 'lucide-react';
import { Mascot } from '../components/Mascot';
import { AlertLogEntry, GuardianContact, LocationState, SosState } from '../types/safety';

interface SmartSosScreenProps {
  sosState: SosState;
  location: LocationState;
  guardians: GuardianContact[];
  alertLogs: AlertLogEntry[];
  onStartSos: (silent?: boolean) => void;
  onConfirmImmediateSos: () => void;
  onCancelOrResolveSos: () => void;
  onToggleSilentMode: () => void;
  onToggleSiren: () => void;
  onSimulateGuardianAck: (guardianId: string) => void;
  onFastForwardEscalation: () => void;
  onRefreshLocation: () => void;
}

export const SmartSosScreen: React.FC<SmartSosScreenProps> = ({
  sosState,
  location,
  guardians,
  alertLogs,
  onStartSos,
  onConfirmImmediateSos,
  onCancelOrResolveSos,
  onToggleSilentMode,
  onToggleSiren,
  onSimulateGuardianAck,
  onFastForwardEscalation,
  onRefreshLocation,
}) => {
  const isArming = sosState.status === 'arming';
  const isActive = sosState.status === 'active';
  const isEscalated = sosState.status === 'escalated';
  const isLive = isArming || isActive || isEscalated;

  const mascotMood =
    sosState.status === 'resolved'
      ? 'happy'
      : isLive
        ? 'concerned'
        : 'waving';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-rose-300">
            Smart SOS · Simulated Emergency Response
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            One-Tap Emergency Protection
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Trigger an immediate alert, test Silent SOS, play the Web Audio siren, or preview 30-second guardian escalation.
          </p>
        </div>

        {isLive && (
          <button
            type="button"
            onClick={onCancelOrResolveSos}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm font-semibold text-white flex items-center gap-2 self-start sm:self-auto"
          >
            <ShieldOff className="w-4 h-4 text-emerald-400" />
            <span>{isArming ? 'Cancel Countdown' : "I'm Safe — End SOS Demo"}</span>
          </button>
        )}
      </div>

      {/* Simulation Banner */}
      <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-amber-100">
        <AlertTriangle className="w-4.5 h-4.5 text-amber-300 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Simulated Emergency Mode:</span> All SMS dispatches, escalation calls, and alerts shown here are interactive demonstrations only and are <span className="underline">not</span> sent to real phone numbers or emergency responders.
        </div>
      </div>

      {/* Main SOS Control Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Trigger / Countdown Panel */}
        <div
          className={`lg:col-span-7 rounded-3xl p-6 border transition-colors ${
            isEscalated
              ? 'bg-gradient-to-br from-rose-950/80 via-[#1D1029] to-[#12122B] border-rose-500/50'
              : isActive
                ? 'bg-gradient-to-br from-[#26112C] via-[#17122D] to-[#10132A] border-pink-500/45'
                : 'bg-[#10142A] border-purple-500/20'
          }`}
        >
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <Mascot mood={mascotMood} size="md" className="shrink-0" />

            <div className="flex-1 text-center sm:text-left space-y-3">
              {sosState.status === 'idle' || sosState.status === 'resolved' ? (
                <>
                  <h2 className="font-display text-xl font-bold text-white">
                    {sosState.status === 'resolved'
                      ? 'SOS Demo Ended Safely'
                      : 'Ready for Instant Activation'}
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Tap the trigger below to begin a 3-second pre-dispatch countdown, or choose Silent SOS for discreet demonstration.
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                    <button
                      type="button"
                      onClick={() => onStartSos(false)}
                      className="min-h-[48px] px-6 py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-rose-900/40 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <ShieldAlert className="w-5 h-5" />
                      <span>Activate Smart SOS</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartSos(true)}
                      className="min-h-[48px] px-5 py-3 rounded-2xl bg-purple-600/25 hover:bg-purple-600/35 border border-purple-400/35 text-purple-100 font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <VolumeX className="w-4 h-4 text-pink-300" />
                      <span>Silent SOS Demo</span>
                    </button>
                  </div>
                </>
              ) : isArming ? (
                <>
                  <p className="text-xs font-semibold text-rose-300">
                    Arming Emergency Dispatch
                  </p>
                  <div className="flex items-baseline justify-center sm:justify-start gap-3">
                    <span className="font-mono-tabular text-5xl font-bold text-rose-400">
                      0{sosState.armingSecondsLeft}s
                    </span>
                    <span className="text-sm text-slate-300">before simulated alert broadcast</span>
                  </div>
                  <div className="pt-2 flex flex-wrap gap-3 justify-center sm:justify-start">
                    <button
                      type="button"
                      onClick={onConfirmImmediateSos}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold"
                    >
                      Dispatch Immediately
                    </button>
                    <button
                      type="button"
                      onClick={onCancelOrResolveSos}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-semibold">
                    <span className={isEscalated ? 'text-rose-300' : 'text-pink-300'}>
                      {isEscalated
                        ? 'ESCALATION TRIGGERED (SIMULATED)'
                        : sosState.silentMode
                          ? 'SILENT SOS ACTIVE (DISCREET DEMO)'
                          : 'SMART SOS ACTIVE (SIMULATED)'}
                    </span>
                    {sosState.activatedAt && (
                      <>
                        <span aria-hidden="true" className="text-slate-500">·</span>
                        <span className="text-slate-400 font-mono-tabular">
                          Started {sosState.activatedAt}
                        </span>
                      </>
                    )}
                  </div>

                  {sosState.acknowledgedBy ? (
                    <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/35 p-4 text-left space-y-1">
                      <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                        <CheckCircle2 className="w-4.5 h-4.5" />
                        <span>Guardian Acknowledged (Simulated)</span>
                      </div>
                      <p className="text-xs text-emerald-100/90">
                        {sosState.acknowledgedBy} confirmed receipt of your SOS packet. Escalation countdown paused.
                      </p>
                    </div>
                  ) : isEscalated ? (
                    <div className="rounded-2xl bg-rose-500/15 border border-rose-400/40 p-4 text-left space-y-1.5">
                      <div className="flex items-center gap-2 text-rose-200 font-semibold text-sm">
                        <PhoneCall className="w-4.5 h-4.5 text-rose-400" />
                        <span>30s Unacknowledged — Escalation Simulated</span>
                      </div>
                      <p className="text-xs text-rose-100/85 leading-relaxed">
                        No primary guardian acknowledged within 30s. SafeHer simulated automated escalation calls to secondary contacts and prepared a live coordinate packet for emergency services (112 / 911).
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-center sm:justify-start gap-3">
                        <span className="font-mono-tabular text-4xl font-bold text-white">
                          {String(sosState.ackSecondsLeft).padStart(2, '0')}s
                        </span>
                        <span className="text-xs sm:text-sm text-purple-200">
                          until simulated escalation if unacknowledged
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-pink-500 to-rose-500 transition-all duration-500"
                          style={{ width: `${(sosState.ackSecondsLeft / 30) * 100}%` }}
                        />
                      </div>
                      <div className="pt-1 flex flex-wrap gap-2 justify-center sm:justify-start">
                        <button
                          type="button"
                          onClick={onFastForwardEscalation}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-xs font-medium text-rose-200 flex items-center gap-1.5"
                        >
                          <FastForward className="w-3.5 h-3.5" />
                          <span>Demo: Fast-Forward 30s Escalation</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Demo Controls Bar: Siren & Silent Mode */}
          <div className="mt-6 pt-5 border-t border-purple-500/15 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onToggleSiren}
              className={`min-h-[48px] px-4 py-2.5 rounded-2xl border flex items-center justify-between text-sm font-medium transition-all cursor-pointer ${
                sosState.sirenActive
                  ? 'bg-rose-600 border-rose-400 text-white shadow-lg shadow-rose-900/40'
                  : 'bg-[#171B36] hover:bg-[#1D2245] border-purple-500/25 text-slate-200'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {sosState.sirenActive ? (
                  <Volume2 className="w-4.5 h-4.5 text-white" />
                ) : (
                  <VolumeX className="w-4.5 h-4.5 text-pink-300" />
                )}
                <span>Emergency Siren Demo</span>
              </span>
              <span className="text-xs font-semibold">
                {sosState.sirenActive ? 'Playing · Stop' : 'Play Tone'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSilentMode}
              className={`min-h-[48px] px-4 py-2.5 rounded-2xl border flex items-center justify-between text-sm font-medium transition-all cursor-pointer ${
                sosState.silentMode
                  ? 'bg-purple-600/30 border-purple-400/50 text-purple-100'
                  : 'bg-[#171B36] hover:bg-[#1D2245] border-purple-500/25 text-slate-200'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <VolumeX className="w-4.5 h-4.5 text-purple-300" />
                <span>Silent SOS Mode</span>
              </span>
              <span className="text-xs font-semibold">
                {sosState.silentMode ? 'Enabled' : 'Off'}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Location Telemetry & Guardian Escalation Status */}
        <div className="lg:col-span-5 space-y-5">
          {/* Location Card */}
          <div className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <MapPin className="w-4 h-4 text-pink-400" />
                <span>Location Coordinates</span>
              </div>
              <button
                type="button"
                onClick={onRefreshLocation}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-purple-200 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh GPS</span>
              </button>
            </div>

            <div className="font-mono-tabular text-sm text-purple-200">
              {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {location.label} · Permission: {location.permission}
              {location.accuracyMeters ? ` · ±${Math.round(location.accuracyMeters)}m` : ''}
            </p>
          </div>

          {/* Trusted Contact Escalation Status */}
          <div className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                Trusted Contact Escalation
              </h2>
              <span className="text-xs text-slate-400">{guardians.length} Contacts</span>
            </div>

            <div className="divide-y divide-purple-500/15">
              {guardians.map((g) => (
                <div key={g.id} className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{g.name}</p>
                    <p className="text-xs text-slate-400 truncate">
                      {g.tier} · {g.alertStatus}
                    </p>
                  </div>

                  {isActive && g.ackStatus !== 'acknowledged' && !sosState.acknowledgedBy ? (
                    <button
                      type="button"
                      onClick={() => onSimulateGuardianAck(g.id)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-medium text-emerald-200 whitespace-nowrap shrink-0"
                    >
                      Simulate Ack
                    </button>
                  ) : (
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        g.ackStatus === 'acknowledged'
                          ? 'text-emerald-300'
                          : g.ackStatus === 'escalated'
                            ? 'text-rose-300'
                            : g.ackStatus === 'alert_sent'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                      }`}
                    >
                      {g.ackStatus === 'acknowledged'
                        ? 'Acknowledged'
                        : g.ackStatus === 'escalated'
                          ? 'Escalated'
                          : g.ackStatus === 'alert_sent'
                            ? 'Sim. Sent'
                            : 'Standby'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Simulated Dispatch Log */}
      <section className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">
            Simulated Alert & Escalation Log
          </h2>
          <span className="text-xs text-slate-400">Local Demo Transcript</span>
        </div>

        {alertLogs.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            No alerts triggered yet. Activate Smart SOS or Silent SOS above to inspect simulated SMS and escalation dispatch logs.
          </p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {alertLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl bg-[#0A0D1E] border border-purple-500/15 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-purple-200 font-medium">
                    <span>{log.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span>To: {log.recipient}</span>
                  </div>
                  <p className="text-slate-300">{log.message}</p>
                </div>
                <span className="font-mono-tabular text-slate-400 shrink-0">{log.timestamp}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
