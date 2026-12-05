import React, { useEffect, useMemo, useState } from 'react';
import {
  PhoneCall,
  Play,
  FastForward,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ShieldCheck,
  MapPin,
  Ban,
} from 'lucide-react';
import { resolveEscalationGuardians } from '../utils/guardianCalling';
import { GuardianContact } from '../types/safety';

type TestScenarioId =
  | 'primary_missed_secondary_answered'
  | 'primary_missed_secondary_missed'
  | 'primary_failed_secondary_answered';

type TestPhase =
  | 'idle'
  | 'countdown'
  | 'calling_primary'
  | 'calling_secondary'
  | 'completed';

type SimulatedCallState =
  | 'standby'
  | 'calling'
  | 'answered'
  | 'missed'
  | 'failed'
  | 'stopped';

interface SimulatedLogItem {
  id: string;
  time: string;
  text: string;
  badge: string;
}

interface EmergencyCallTestPanelProps {
  guardians: GuardianContact[];
  callTimeoutSeconds: number;
}

const TEST_SCENARIOS: {
  id: TestScenarioId;
  label: string;
  summary: string;
}[] = [
  {
    id: 'primary_missed_secondary_answered',
    label: 'Missed → Secondary Answered',
    summary: 'Primary misses after timeout → Secondary answers (SIMULATED)',
  },
  {
    id: 'primary_missed_secondary_missed',
    label: 'Both Missed',
    summary: 'Primary misses → Secondary also misses (SIMULATED)',
  },
  {
    id: 'primary_failed_secondary_answered',
    label: 'Primary Failed → Answered',
    summary: 'Primary call fails → Secondary answers (SIMULATED)',
  },
];

function nowStamp(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getSimulatedStatusMeta(state: SimulatedCallState): {
  label: string;
  classes: string;
} {
  switch (state) {
    case 'calling':
      return {
        label: 'Calling (SIMULATED)',
        classes: 'bg-[#E8C18A]/20 border-[#E8C18A]/60 text-[#E8C18A]',
      };
    case 'answered':
      return {
        label: 'Answered (SIMULATED)',
        classes: 'bg-emerald-500/18 border-emerald-400/50 text-emerald-200',
      };
    case 'missed':
      return {
        label: 'Missed / No Answer (SIMULATED)',
        classes: 'bg-[#A61C40]/35 border-[#E8C18A]/45 text-[#FFF4EF]',
      };
    case 'failed':
      return {
        label: 'Failed (SIMULATED)',
        classes: 'bg-rose-500/20 border-rose-400/55 text-rose-100',
      };
    case 'stopped':
      return {
        label: 'Stopped — Confirmed (SIMULATED)',
        classes: 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200',
      };
    default:
      return {
        label: 'Standby (SIMULATED)',
        classes: 'bg-[#2B0715]/70 border-[#D6A0A5]/30 text-[#D8BFC5]',
      };
  }
}

export const EmergencyCallTestPanel: React.FC<EmergencyCallTestPanelProps> = ({
  guardians,
  callTimeoutSeconds,
}) => {
  const { primary, secondary, excluded } = useMemo(
    () => resolveEscalationGuardians(guardians),
    [guardians]
  );

  const [scenario, setScenario] = useState<TestScenarioId>(
    'primary_missed_secondary_answered'
  );
  const [phase, setPhase] = useState<TestPhase>('idle');
  const [countdownLeft, setCountdownLeft] = useState<number>(30);
  const [ringStepLeft, setRingStepLeft] = useState<number>(0);
  const [primaryState, setPrimaryState] = useState<SimulatedCallState>('standby');
  const [secondaryState, setSecondaryState] = useState<SimulatedCallState>('standby');
  const [logs, setLogs] = useState<SimulatedLogItem[]>([]);

  const appendTestLog = (text: string, badge = 'SIMULATED') => {
    setLogs((prev) => [
      {
        id: `sim-log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: nowStamp(),
        text,
        badge,
      },
      ...prev,
    ]);
  };

  const resetTest = () => {
    setPhase('idle');
    setCountdownLeft(30);
    setRingStepLeft(0);
    setPrimaryState('standby');
    setSecondaryState('standby');
    setLogs([]);
  };

  const startTestFlow = () => {
    setPhase('countdown');
    setCountdownLeft(30);
    setRingStepLeft(0);
    setPrimaryState('standby');
    setSecondaryState('standby');
    setLogs([
      {
        id: `sim-start-${Date.now()}`,
        time: nowStamp(),
        badge: 'SIMULATED',
        text: `Started 30-second SOS countdown simulation (SIMULATED — no real calls or SMS placed).`,
      },
    ]);
  };

  const beginPrimarySimulatedCall = () => {
    setPhase('calling_primary');
    setCountdownLeft(0);
    setPrimaryState('calling');
    setSecondaryState('standby');
    setRingStepLeft(3);
    appendTestLog(
      `30s timeout reached. Calling Primary Guardian ${primary?.name ?? '(Primary)'} (SIMULATED — simulating ${callTimeoutSeconds}s answer timeout).`,
      'Calling · SIMULATED'
    );
  };

  const beginSecondarySimulatedCall = (
    primaryOutcome: 'missed' | 'failed',
    reasonText: string
  ) => {
    setPrimaryState(primaryOutcome);
    setPhase('calling_secondary');
    setSecondaryState('calling');
    setRingStepLeft(3);
    appendTestLog(reasonText, primaryOutcome === 'failed' ? 'Failed · SIMULATED' : 'Missed · SIMULATED');
    appendTestLog(
      `Proceeding to Secondary Guardian ${secondary?.name ?? '(Secondary)'} (SIMULATED — no real call placed).`,
      'Calling · SIMULATED'
    );
  };

  const finishSecondarySimulatedCall = (outcome: 'answered' | 'missed' | 'failed') => {
    setSecondaryState(outcome);
    setPhase('completed');
    setRingStepLeft(0);
    const label =
      outcome === 'answered'
        ? `Secondary Guardian ${secondary?.name ?? ''} answered (SIMULATED). Further calling stopped.`
        : outcome === 'missed'
          ? `Secondary Guardian ${secondary?.name ?? ''} missed / did not answer (SIMULATED).`
          : `Secondary Guardian ${secondary?.name ?? ''} call failed (SIMULATED).`;
    appendTestLog(
      label,
      outcome === 'answered'
        ? 'Answered · SIMULATED'
        : outcome === 'missed'
          ? 'Missed · SIMULATED'
          : 'Failed · SIMULATED'
    );
  };

  const handleManualPrimaryOutcome = (outcome: 'answered' | 'missed' | 'failed') => {
    if (phase !== 'calling_primary') return;
    if (outcome === 'answered') {
      setPrimaryState('answered');
      setSecondaryState('stopped');
      setPhase('completed');
      setRingStepLeft(0);
      appendTestLog(
        `Primary Guardian ${primary?.name ?? ''} answered (SIMULATED). Stopped further calling.`,
        'Answered · SIMULATED'
      );
      return;
    }

    const reasonText =
      outcome === 'failed'
        ? `Primary Guardian ${primary?.name ?? ''} call failed (SIMULATED).`
        : `Primary Guardian ${primary?.name ?? ''} did not answer within ${callTimeoutSeconds}s timeout (SIMULATED).`;
    beginSecondarySimulatedCall(outcome, reasonText);
  };

  const handleManualSecondaryOutcome = (outcome: 'answered' | 'missed' | 'failed') => {
    if (phase !== 'calling_secondary') return;
    finishSecondarySimulatedCall(outcome);
  };

  // Simulated 30s countdown tick
  useEffect(() => {
    if (phase !== 'countdown') return;

    const timer = window.setInterval(() => {
      setCountdownLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase]);

  // Transition from 30s countdown = 0 into Primary Guardian simulated call
  useEffect(() => {
    if (phase === 'countdown' && countdownLeft === 0) {
      beginPrimarySimulatedCall();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, countdownLeft]);

  // Simulated Primary / Secondary ring timer
  useEffect(() => {
    if (phase !== 'calling_primary' && phase !== 'calling_secondary') return;
    if (ringStepLeft <= 0) return;

    const timer = window.setInterval(() => {
      setRingStepLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, ringStepLeft]);

  // Auto-advance simulated call leg when ring window reaches 0
  useEffect(() => {
    if (ringStepLeft !== 0) return;
    if (phase === 'calling_primary') {
      if (scenario === 'primary_failed_secondary_answered') {
        beginSecondarySimulatedCall(
          'failed',
          `Primary Guardian ${primary?.name ?? ''} call failed (SIMULATED).`
        );
      } else {
        beginSecondarySimulatedCall(
          'missed',
          `Primary Guardian ${primary?.name ?? ''} did not answer within ${callTimeoutSeconds}s timeout (SIMULATED).`
        );
      }
    } else if (phase === 'calling_secondary') {
      if (scenario === 'primary_missed_secondary_missed') {
        finishSecondarySimulatedCall('missed');
      } else {
        finishSecondarySimulatedCall('answered');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, ringStepLeft]);

  const primaryMeta = getSimulatedStatusMeta(primaryState);
  const secondaryMeta = getSimulatedStatusMeta(secondaryState);

  return (
    <div className="pt-3 border-t border-[#D6A0A5]/20 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PhoneCall className="w-4 h-4 text-[#E8C18A] shrink-0" />
          <p className="text-sm font-semibold text-[#FFF4EF]">
            Test Emergency Flow
          </p>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-[#E8C18A]/18 border border-[#E8C18A]/45 text-[10px] font-bold tracking-wider uppercase text-[#E8C18A]">
          SIMULATED · NO REAL CALLS
        </span>
      </div>

      <p className="text-xs text-[#D8BFC5] leading-relaxed">
        Safely simulate the 30-second countdown, Primary Guardian call timeout ({callTimeoutSeconds}s), Secondary fallback, and call states without placing any real calls or notifying contacts.
      </p>

      {/* Test Scenario Presets */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-[#D8BFC5]">
          Simulated Outcome Scenario:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {TEST_SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={phase !== 'idle' && phase !== 'completed'}
              onClick={() => setScenario(item.id)}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] border transition-colors cursor-pointer disabled:opacity-60 ${
                scenario === item.id
                  ? 'bg-[#E8C18A]/22 border-[#E8C18A]/70 text-[#FFF4EF] font-semibold'
                  : 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5] hover:text-[#FFF4EF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Start / Fast-Forward / Reset Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {phase === 'idle' || phase === 'completed' ? (
          <button
            type="button"
            onClick={startTestFlow}
            className="btn-champagne min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              {phase === 'completed'
                ? 'Run Test Emergency Flow Again (SIMULATED)'
                : 'Test Emergency Flow (SIMULATED)'}
            </span>
          </button>
        ) : null}

        {phase === 'countdown' && (
          <button
            type="button"
            onClick={beginPrimarySimulatedCall}
            className="btn-burgundy-glass min-h-[38px] px-3.5 py-1.5 rounded-xl border-[#E8C18A]/50 text-xs font-semibold text-[#E8C18A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Skip to Timeout 0s (SIMULATED)</span>
          </button>
        )}

        {phase !== 'idle' && (
          <button
            type="button"
            onClick={resetTest}
            className="btn-burgundy-glass min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#D8BFC5] hover:text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{phase === 'completed' ? 'Clear Test' : 'Cancel Test'}</span>
          </button>
        )}
      </div>

      {/* Active / Completed Simulation Monitor */}
      {phase !== 'idle' && (
        <div className="rounded-2xl bg-[#2B0715]/85 border border-[#E8C18A]/45 p-3.5 space-y-3">
          {/* Simulated Countdown Bar */}
          {phase === 'countdown' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#E8C18A] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>30s SOS Countdown (SIMULATED)</span>
                </span>
                <span className="font-mono-tabular font-bold text-[#FFF4EF]">
                  {String(countdownLeft).padStart(2, '0')}s
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#3D0B20] overflow-hidden border border-[#D6A0A5]/25">
                <div
                  className="h-full bg-gradient-to-r from-[#D6A0A5] via-[#E8C18A] to-[#FFF4EF] transition-all duration-500"
                  style={{ width: `${(countdownLeft / 30) * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-[#D8BFC5]">
                No real alert active. At 00s, Primary Guardian calling will be simulated.
              </p>
            </div>
          )}

          {/* Simulated Guardian Call Cards (Primary -> Secondary ONLY) */}
          {phase !== 'countdown' && (
            <div className="space-y-2.5">
              {/* Primary Guardian Simulated Card */}
              <div className="rounded-xl bg-[#3D0B20]/80 border border-[#D6A0A5]/30 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#E8C18A]">
                      1. Primary Guardian (SIMULATED)
                    </p>
                    <p className="text-xs font-semibold text-[#FFF4EF] truncate">
                      {primary ? `${primary.name} · ${primary.phone}` : 'No Primary Guardian set'}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold ${primaryMeta.classes}`}
                  >
                    {primaryMeta.label}
                  </span>
                </div>

                {phase === 'calling_primary' && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-[#D8BFC5]">
                      Simulating {callTimeoutSeconds}s timeout ({ringStepLeft}s preview left) — or pick an outcome now:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleManualPrimaryOutcome('answered')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-semibold text-emerald-200 cursor-pointer"
                      >
                        Simulate Answered
                      </button>
                      <button
                        type="button"
                        onClick={() => handleManualPrimaryOutcome('missed')}
                        className="px-2.5 py-1 rounded-lg bg-[#A61C40]/35 border border-[#E8C18A]/45 text-[10px] font-semibold text-[#FFF4EF] cursor-pointer"
                      >
                        Simulate Missed
                      </button>
                      <button
                        type="button"
                        onClick={() => handleManualPrimaryOutcome('failed')}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-[10px] font-semibold text-rose-100 cursor-pointer"
                      >
                        Simulate Failed
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Secondary Guardian Simulated Card */}
              <div className="rounded-xl bg-[#3D0B20]/80 border border-[#D6A0A5]/30 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#D6A0A5]">
                      2. Secondary Guardian Fallback (SIMULATED)
                    </p>
                    <p className="text-xs font-semibold text-[#FFF4EF] truncate">
                      {secondary
                        ? `${secondary.name} · ${secondary.phone}`
                        : 'No Secondary Guardian set'}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold ${secondaryMeta.classes}`}
                  >
                    {secondaryMeta.label}
                  </span>
                </div>

                {phase === 'calling_secondary' && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-[#D8BFC5]">
                      Simulating fallback call ({ringStepLeft}s preview) — or pick a simulated state:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleManualSecondaryOutcome('answered')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-semibold text-emerald-200 cursor-pointer"
                      >
                        Simulate Answered
                      </button>
                      <button
                        type="button"
                        onClick={() => handleManualSecondaryOutcome('missed')}
                        className="px-2.5 py-1 rounded-lg bg-[#A61C40]/35 border border-[#E8C18A]/45 text-[10px] font-semibold text-[#FFF4EF] cursor-pointer"
                      >
                        Simulate Missed
                      </button>
                      <button
                        type="button"
                        onClick={() => handleManualSecondaryOutcome('failed')}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-[10px] font-semibold text-rose-100 cursor-pointer"
                      >
                        Simulate Failed
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* GPS Share & Excluded Notice (SIMULATED) */}
              <div className="rounded-xl bg-[#2B0715]/70 border border-[#D6A0A5]/25 px-3 py-2 text-[11px] text-[#D8BFC5] space-y-1">
                <div className="flex items-center gap-1.5 text-[#E8C18A] font-medium">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>Latest GPS shared with Primary &amp; Secondary only (SIMULATED)</span>
                </div>
                {excluded.length > 0 && (
                  <div className="flex items-center gap-1.5 text-[#D8BFC5]/80">
                    <Ban className="w-3.5 h-3.5 text-[#D6A0A5] shrink-0" />
                    <span>
                      Excluded from SOS &amp; test calls: {excluded.map((c) => c.name).join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Call States Supported Badge Strip */}
          <div className="pt-2 border-t border-[#D6A0A5]/20 space-y-1.5">
            <span className="block text-[10px] uppercase tracking-wider text-[#D8BFC5]/80 font-semibold">
              Simulated Call States Reference
            </span>
            <div className="flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border bg-emerald-500/15 border-emerald-400/40 text-emerald-200 text-[10px] font-semibold">
                <CheckCircle2 className="w-3 h-3" />
                <span>Answered (SIMULATED)</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border bg-[#A61C40]/30 border-[#E8C18A]/45 text-[#FFF4EF] text-[10px] font-semibold">
                <AlertTriangle className="w-3 h-3 text-[#E8C18A]" />
                <span>Missed (SIMULATED)</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border bg-rose-500/20 border-rose-400/50 text-rose-100 text-[10px] font-semibold">
                <XCircle className="w-3 h-3" />
                <span>Failed (SIMULATED)</span>
              </span>
            </div>
          </div>

          {/* Simulated Event Timeline */}
          {logs.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg bg-[#3D0B20]/70 border border-[#D6A0A5]/20 px-2.5 py-2 text-[11px] space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-semibold text-[#E8C18A]">{entry.badge}</span>
                    <span className="font-mono-tabular text-[#D8BFC5]/75">{entry.time}</span>
                  </div>
                  <p className="text-[#FFF4EF]/90">{entry.text}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5 text-[10px] text-emerald-200/90">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              All results above are SIMULATED. Real SOS escalations target only your Primary &amp; Secondary Guardians.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
