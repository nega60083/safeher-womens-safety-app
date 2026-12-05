import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UserPlus,
  Pencil,
  Trash2,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  MapPin,
  RefreshCw,
  ArrowUpDown,
  Play,
  FastForward,
  RotateCcw,
  Send,
  X,
  Ban,
  Check,
  ExternalLink,
  Radio,
} from 'lucide-react';
import { buildGoogleMapsUrl } from '../components/LocationPanel';
import {
  getCallStatusMeta,
  resolveEscalationGuardians,
  sanitizeTelHref,
  validateGuardianPhone,
} from '../utils/guardianCalling';
import {
  EscalationCallSession,
  GuardianCallStatus,
  GuardianContact,
  LocationState,
  SosState,
} from '../types/safety';

interface GuardianCircleScreenProps {
  guardians: GuardianContact[];
  location: LocationState;
  shareCoordinatesEnabled: boolean;
  sosState: SosState;
  escalationCallSession: EscalationCallSession | null;
  callTimeoutSeconds: number;
  onAddGuardian: (
    contact: Omit<GuardianContact, 'id' | 'alertStatus' | 'ackStatus' | 'lastUpdated'>,
    assignSlot?: 'Primary' | 'Secondary' | 'Standby'
  ) => void;
  onUpdateGuardian: (
    id: string,
    updates: {
      name: string;
      relationship: string;
      phone: string;
      roleSlot: 'Primary' | 'Secondary' | 'Standby';
      available: boolean;
      smsConsent: boolean;
    }
  ) => void;
  onRemoveGuardian: (id: string) => void;
  onAssignRole: (id: string, role: 'Primary' | 'Secondary') => void;
  onToggleAvailability: (id: string) => void;
  onToggleSmsConsent: (id: string) => void;
  onSendSimulatedPing: (id: string) => void;
  onSimulateAck: (id: string) => void;
  onConfirmGuardianAnswered: (guardianId: string) => void;
  onRefreshLocation: () => void;
  onNavigateToSos: () => void;
}

type RoleSlot = 'Primary' | 'Secondary' | 'Standby';

type SimTestPhase =
  | 'idle'
  | 'countdown'
  | 'calling_primary'
  | 'calling_secondary'
  | 'stopped_acknowledged'
  | 'completed_unanswered';

type SimLegState =
  | 'standby'
  | 'call_initiated'
  | 'ringing'
  | 'answered'
  | 'missed'
  | 'failed'
  | 'acknowledged'
  | 'stopped';

type SimPreset =
  | 'primary_missed_secondary_answered'
  | 'primary_answered'
  | 'primary_failed_secondary_answered'
  | 'both_missed';

interface SimLogEntry {
  id: string;
  time: string;
  tag: string;
  message: string;
}

const RELATIONSHIP_PRESETS = [
  'Mother',
  'Father',
  'Sister',
  'Partner',
  'Friend',
  'Roommate',
];

function nowStamp(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getSimLegDisplay(state: SimLegState): {
  label: string;
  toneClass: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (state) {
    case 'call_initiated':
      return {
        label: 'Call initiated (SIMULATED)',
        toneClass: 'bg-[#E8C18A]/18 border-[#E8C18A]/55 text-[#E8C18A]',
        Icon: PhoneCall,
      };
    case 'ringing':
      return {
        label: 'Ringing (SIMULATED)',
        toneClass: 'bg-[#E8C18A]/22 border-[#E8C18A]/65 text-[#FFF4EF]',
        Icon: PhoneIncoming,
      };
    case 'answered':
      return {
        label: 'Answered (SIMULATED)',
        toneClass: 'bg-emerald-500/18 border-emerald-400/50 text-emerald-200',
        Icon: CheckCircle2,
      };
    case 'missed':
      return {
        label: 'Missed (SIMULATED)',
        toneClass: 'bg-[#A61C40]/32 border-[#D6A0A5]/50 text-[#FFF4EF]',
        Icon: PhoneMissed,
      };
    case 'failed':
      return {
        label: 'Failed (SIMULATED)',
        toneClass: 'bg-rose-500/20 border-rose-400/55 text-rose-100',
        Icon: PhoneOff,
      };
    case 'acknowledged':
      return {
        label: 'Emergency acknowledged (SIMULATED)',
        toneClass: 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200',
        Icon: ShieldCheck,
      };
    case 'stopped':
      return {
        label: 'Stopped · Emergency acknowledged (SIMULATED)',
        toneClass: 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200',
        Icon: ShieldCheck,
      };
    default:
      return {
        label: 'Standby (SIMULATED)',
        toneClass: 'bg-[#2B0715]/70 border-[#D6A0A5]/25 text-[#D8BFC5]',
        Icon: Clock,
      };
  }
}

export const GuardianCircleScreen: React.FC<GuardianCircleScreenProps> = ({
  guardians,
  location,
  shareCoordinatesEnabled,
  sosState,
  escalationCallSession,
  callTimeoutSeconds,
  onAddGuardian,
  onUpdateGuardian,
  onRemoveGuardian,
  onAssignRole,
  onToggleAvailability,
  onToggleSmsConsent,
  onSendSimulatedPing,
  onSimulateAck,
  onConfirmGuardianAnswered,
  onRefreshLocation,
  onNavigateToSos,
}) => {
  const { primary, secondary, excluded } = useMemo(
    () => resolveEscalationGuardians(guardians),
    [guardians]
  );

  // Add / Edit form state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('Mother');
  const [phone, setPhone] = useState('');
  const [roleSlot, setRoleSlot] = useState<RoleSlot>('Primary');
  const [available, setAvailable] = useState(true);
  const [smsConsent, setSmsConsent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Simulated Emergency Test state
  const [simPreset, setSimPreset] = useState<SimPreset>(
    'primary_missed_secondary_answered'
  );
  const [simPhase, setSimPhase] = useState<SimTestPhase>('idle');
  const [simCountdown, setSimCountdown] = useState(30);
  const [simPrimaryState, setSimPrimaryState] = useState<SimLegState>('standby');
  const [simSecondaryState, setSimSecondaryState] = useState<SimLegState>('standby');
  const [simGpsSnapshot, setSimGpsSnapshot] = useState<string | null>(null);
  const [simLogs, setSimLogs] = useState<SimLogEntry[]>([]);

  const phoneValidation = useMemo(() => validateGuardianPhone(phone), [phone]);

  const hasRealGps = location.latitude !== null && location.longitude !== null;
  const mapsUrl =
    shareCoordinatesEnabled && hasRealGps && location.latitude !== null && location.longitude !== null
      ? buildGoogleMapsUrl(location.latitude, location.longitude)
      : null;

  const currentGpsSummary = useMemo(() => {
    if (!shareCoordinatesEnabled) {
      return 'Coordinates withheld per Profile privacy setting';
    }
    if (!hasRealGps || location.latitude === null || location.longitude === null) {
      return 'Latest GPS unavailable (grant location permission to attach coordinates)';
    }
    const coords = `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`;
    return location.address ? `${location.address} (${coords})` : coords;
  }, [hasRealGps, location.address, location.latitude, location.longitude, shareCoordinatesEnabled]);

  const openAddForm = (defaultSlot: RoleSlot = !primary ? 'Primary' : !secondary ? 'Secondary' : 'Standby') => {
    setEditingId(null);
    setName('');
    setRelationship(defaultSlot === 'Primary' ? 'Mother' : 'Friend');
    setPhone('');
    setRoleSlot(defaultSlot);
    setAvailable(true);
    setSmsConsent(false);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditForm = (contact: GuardianContact) => {
    const slot: RoleSlot =
      contact.id === primary?.id
        ? 'Primary'
        : contact.id === secondary?.id
          ? 'Secondary'
          : 'Standby';
    setEditingId(contact.id);
    setName(contact.name);
    setRelationship(contact.relationship);
    setPhone(contact.phone.replace(/\s*\(Demo\)\s*$/i, '').trim());
    setRoleSlot(slot);
    setAvailable(contact.available !== false);
    setSmsConsent(Boolean(contact.smsConsent));
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanRel = relationship.trim() || 'Trusted Contact';
    if (!cleanName) {
      setFormError('Please enter the guardian’s full name.');
      return;
    }

    const check = validateGuardianPhone(phone);
    if (!check.valid) {
      setFormError(check.error || 'Enter a valid phone number.');
      return;
    }

    setFormError(null);
    if (editingId) {
      onUpdateGuardian(editingId, {
        name: cleanName,
        relationship: cleanRel,
        phone: check.normalized,
        roleSlot,
        available,
        smsConsent,
      });
    } else {
      onAddGuardian(
        {
          name: cleanName,
          relationship: cleanRel,
          phone: check.normalized,
          tier: roleSlot === 'Primary' ? 'Primary' : 'Secondary',
          available,
          smsConsent,
          isDemo: false,
        },
        roleSlot
      );
    }

    setEditorOpen(false);
    setEditingId(null);
    setName('');
    setPhone('');
  };

  // Simulated Emergency Test helpers
  const appendSimLog = (tag: string, message: string) => {
    setSimLogs((prev) => [
      {
        id: `gcircle-sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: nowStamp(),
        tag,
        message,
      },
      ...prev,
    ]);
  };

  const resetSimulatedTest = () => {
    setSimPhase('idle');
    setSimCountdown(30);
    setSimPrimaryState('standby');
    setSimSecondaryState('standby');
    setSimGpsSnapshot(null);
    setSimLogs([]);
  };

  const startSimulatedTest = () => {
    if (!primary && !secondary) return;
    setSimPhase('countdown');
    setSimCountdown(30);
    setSimPrimaryState('standby');
    setSimSecondaryState('standby');
    setSimGpsSnapshot(currentGpsSummary);
    setSimLogs([
      {
        id: `gcircle-sim-start-${Date.now()}`,
        time: nowStamp(),
        tag: 'SIMULATED',
        message:
          '30-second SOS countdown started (SIMULATED). No real calls or SMS will be placed.',
      },
    ]);
  };

  const beginSimPrimaryEscalation = () => {
    if (!primary && !secondary) return;
    setSimCountdown(0);
    setSimGpsSnapshot(currentGpsSummary);
    appendSimLog(
      'SIMULATED · GPS',
      `30s countdown expired. Shared latest GPS snapshot with Primary & Secondary only: ${currentGpsSummary}.`
    );

    if (!primary) {
      setSimPhase('calling_secondary');
      setSimSecondaryState('call_initiated');
      appendSimLog(
        'SIMULATED · Call initiated',
        `No Primary set — initiating fallback call to Secondary Guardian ${secondary?.name ?? ''}.`
      );
      return;
    }

    setSimPhase('calling_primary');
    setSimPrimaryState('call_initiated');
    setSimSecondaryState('standby');
    appendSimLog(
      'SIMULATED · Call initiated',
      `Call initiated to Primary Guardian ${primary.name} (${primary.phone}). Never calls 112 or other contacts.`
    );
  };

  const resolveSimPrimaryOutcome = (outcome: 'answered' | 'missed' | 'failed' | 'acknowledged') => {
    if (simPhase !== 'calling_primary') return;
    if (outcome === 'answered' || outcome === 'acknowledged') {
      setSimPrimaryState(outcome);
      setSimSecondaryState('stopped');
      setSimPhase('stopped_acknowledged');
      appendSimLog(
        outcome === 'answered' ? 'SIMULATED · Answered' : 'SIMULATED · Emergency acknowledged',
        `Primary Guardian ${primary?.name ?? ''} ${
          outcome === 'answered' ? 'answered' : 'acknowledged the emergency'
        }. Further calling stopped.`
      );
      return;
    }

    setSimPrimaryState(outcome);
    appendSimLog(
      outcome === 'missed' ? 'SIMULATED · Missed' : 'SIMULATED · Failed',
      `Primary Guardian ${primary?.name ?? ''} call ${
        outcome === 'missed' ? `missed (${callTimeoutSeconds}s timeout)` : 'failed'
      }. Escalating to Secondary Guardian.`
    );

    if (!secondary) {
      setSimPhase('completed_unanswered');
      appendSimLog(
        'SIMULATED · Complete',
        'No Secondary Guardian configured. No other contacts or 112 called.'
      );
      return;
    }

    setSimPhase('calling_secondary');
    setSimSecondaryState('call_initiated');
    appendSimLog(
      'SIMULATED · Call initiated',
      `Call initiated to Secondary Guardian ${secondary.name} (${secondary.phone}).`
    );
  };

  const resolveSimSecondaryOutcome = (
    outcome: 'answered' | 'missed' | 'failed' | 'acknowledged'
  ) => {
    if (simPhase !== 'calling_secondary') return;
    setSimSecondaryState(outcome);
    if (outcome === 'answered' || outcome === 'acknowledged') {
      setSimPhase('stopped_acknowledged');
      appendSimLog(
        outcome === 'answered' ? 'SIMULATED · Answered' : 'SIMULATED · Emergency acknowledged',
        `Secondary Guardian ${secondary?.name ?? ''} ${
          outcome === 'answered' ? 'answered' : 'acknowledged the emergency'
        }. Further escalation stopped.`
      );
    } else {
      setSimPhase('completed_unanswered');
      appendSimLog(
        outcome === 'missed' ? 'SIMULATED · Missed' : 'SIMULATED · Failed',
        `Secondary Guardian ${secondary?.name ?? ''} call ${outcome}. Never calls 112 or other contacts.`
      );
    }
  };

  // Simulated 30s countdown tick
  useEffect(() => {
    if (simPhase !== 'countdown') return;
    const timer = window.setInterval(() => {
      setSimCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [simPhase]);

  useEffect(() => {
    if (simPhase === 'countdown' && simCountdown === 0) {
      beginSimPrimaryEscalation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simPhase, simCountdown]);

  // Simulated Primary call state transitions (Call initiated -> Ringing -> preset outcome)
  useEffect(() => {
    if (simPhase !== 'calling_primary') return;

    if (simPrimaryState === 'call_initiated') {
      const t = window.setTimeout(() => {
        setSimPrimaryState('ringing');
        appendSimLog(
          'SIMULATED · Ringing',
          `Ringing Primary Guardian ${primary?.name ?? ''}...`
        );
      }, 1100);
      return () => window.clearTimeout(t);
    }

    if (simPrimaryState === 'ringing') {
      const t = window.setTimeout(() => {
        if (simPreset === 'primary_answered') {
          resolveSimPrimaryOutcome('answered');
        } else if (simPreset === 'primary_failed_secondary_answered') {
          resolveSimPrimaryOutcome('failed');
        } else {
          resolveSimPrimaryOutcome('missed');
        }
      }, 2600);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simPhase, simPrimaryState, simPreset]);

  // Simulated Secondary call state transitions (Call initiated -> Ringing -> preset outcome)
  useEffect(() => {
    if (simPhase !== 'calling_secondary') return;

    if (simSecondaryState === 'call_initiated') {
      const t = window.setTimeout(() => {
        setSimSecondaryState('ringing');
        appendSimLog(
          'SIMULATED · Ringing',
          `Ringing Secondary Guardian ${secondary?.name ?? ''}...`
        );
      }, 1100);
      return () => window.clearTimeout(t);
    }

    if (simSecondaryState === 'ringing') {
      const t = window.setTimeout(() => {
        if (simPreset === 'both_missed') {
          resolveSimSecondaryOutcome('missed');
        } else {
          resolveSimSecondaryOutcome('answered');
        }
      }, 2600);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simPhase, simSecondaryState, simPreset]);

  // Helper to resolve effective card status (Simulated Test > Live SOS > Standby)
  const getLiveOrSimStatus = (
    contact: GuardianContact,
    slot: 'Primary' | 'Secondary' | 'Standby'
  ): {
    badgeLabel: string;
    badgeTone: string;
    detailText: string;
    StatusIcon: React.ComponentType<{ className?: string }>;
  } => {
    // 1. Active or completed Simulated Emergency Test takes visibility priority in test section & cards
    if (simPhase !== 'idle' && (slot === 'Primary' || slot === 'Secondary')) {
      if (simPhase === 'countdown') {
        return {
          badgeLabel: `Countdown ${String(simCountdown).padStart(2, '0')}s (SIMULATED)`,
          badgeTone: 'bg-[#E8C18A]/18 border-[#E8C18A]/45 text-[#E8C18A]',
          detailText:
            slot === 'Primary'
              ? 'Primary will be called first at 00s (SIMULATED).'
              : 'Secondary fallback if Primary does not answer (SIMULATED).',
          StatusIcon: Clock,
        };
      }
      const legState = slot === 'Primary' ? simPrimaryState : simSecondaryState;
      const meta = getSimLegDisplay(legState);
      return {
        badgeLabel: meta.label,
        badgeTone: meta.toneClass,
        detailText:
          legState === 'acknowledged' || legState === 'answered'
            ? 'Further escalation stopped (SIMULATED).'
            : legState === 'stopped'
              ? 'Escalation stopped after confirmation (SIMULATED).'
              : legState === 'missed' || legState === 'failed'
                ? slot === 'Primary'
                  ? 'Proceeded to Secondary Guardian (SIMULATED).'
                  : 'Fallback attempt finished (SIMULATED).'
                : slot === 'Primary'
                  ? '1st escalation call target (SIMULATED).'
                  : '2nd fallback call target (SIMULATED).',
        StatusIcon: meta.Icon,
      };
    }

    // 2. Real Live SOS Escalation Session
    if (sosState.status === 'active' && (slot === 'Primary' || slot === 'Secondary')) {
      return {
        badgeLabel: `SOS Countdown ${String(sosState.ackSecondsLeft).padStart(2, '0')}s`,
        badgeTone: 'bg-[#E8C18A]/20 border-[#E8C18A]/55 text-[#E8C18A]',
        detailText:
          slot === 'Primary'
            ? 'Calls first at 00s unless cancelled.'
            : `Called if Primary does not answer within ${callTimeoutSeconds}s.`,
        StatusIcon: Clock,
      };
    }

    if (sosState.status === 'escalated' && (slot === 'Primary' || slot === 'Secondary')) {
      if (sosState.acknowledgedBy && contact.ackStatus === 'acknowledged') {
        return {
          badgeLabel: 'Emergency acknowledged',
          badgeTone: 'bg-emerald-500/18 border-emerald-400/50 text-emerald-200',
          detailText: 'Confirmed emergency — further escalation stopped.',
          StatusIcon: ShieldCheck,
        };
      }

      const leg =
        slot === 'Primary' ? escalationCallSession?.primary : escalationCallSession?.secondary;
      const callStatus: GuardianCallStatus = leg?.status ?? 'idle';
      const meta = getCallStatusMeta(callStatus);
      return {
        badgeLabel: meta.label,
        badgeTone: meta.classes,
        detailText: leg?.detail || contact.alertStatus,
        StatusIcon:
          callStatus === 'answered' || callStatus === 'stopped'
            ? CheckCircle2
            : callStatus === 'no_answer'
              ? PhoneMissed
              : callStatus === 'busy_or_failed'
                ? PhoneOff
                : callStatus === 'ringing'
                  ? PhoneIncoming
                  : PhoneCall,
      };
    }

    // 3. Individual Guardian Ack / Standby state
    if (contact.ackStatus === 'acknowledged') {
      return {
        badgeLabel: 'Emergency acknowledged (Simulated)',
        badgeTone: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200',
        detailText: contact.alertStatus,
        StatusIcon: ShieldCheck,
      };
    }

    if (contact.ackStatus === 'alert_sent') {
      return {
        badgeLabel: 'Test Ping Sent (Simulated)',
        badgeTone: 'bg-[#E8C18A]/16 border-[#E8C18A]/45 text-[#E8C18A]',
        detailText: contact.alertStatus,
        StatusIcon: Send,
      };
    }

    if (slot === 'Standby') {
      return {
        badgeLabel: 'Standby · Not Called in SOS',
        badgeTone: 'bg-[#2B0715]/65 border-[#D6A0A5]/25 text-[#D8BFC5]',
        detailText: 'Excluded from SOS calls & GPS escalation.',
        StatusIcon: Ban,
      };
    }

    return {
      badgeLabel:
        contact.available === false ? 'Standby · Unavailable' : 'Standby · Ready',
      badgeTone:
        contact.available === false
          ? 'bg-[#3D0B20]/85 border-[#E8C18A]/35 text-[#E8C18A]'
          : 'bg-[#51152E]/70 border-[#D6A0A5]/35 text-[#D8BFC5]',
      detailText:
        slot === 'Primary'
          ? 'Called first after 30s SOS countdown expires.'
          : `Called second if Primary misses (${callTimeoutSeconds}s timeout).`,
      StatusIcon: contact.available === false ? AlertTriangle : ShieldCheck,
    };
  };

  // Checklist of all 7 required statuses
  const statusChecklist = useMemo(() => {
    const anyAcked =
      simPrimaryState === 'acknowledged' ||
      simSecondaryState === 'acknowledged' ||
      simPhase === 'stopped_acknowledged' ||
      Boolean(sosState.acknowledgedBy) ||
      guardians.some((g) => g.ackStatus === 'acknowledged');

    const anyInitiated =
      simPrimaryState === 'call_initiated' ||
      simSecondaryState === 'call_initiated' ||
      simPhase === 'calling_primary' ||
      simPhase === 'calling_secondary' ||
      escalationCallSession?.primary?.status === 'dialing' ||
      escalationCallSession?.primary?.status === 'dialler_opened' ||
      escalationCallSession?.secondary?.status === 'dialing' ||
      escalationCallSession?.secondary?.status === 'dialler_opened';

    const anyRinging =
      simPrimaryState === 'ringing' ||
      simSecondaryState === 'ringing' ||
      escalationCallSession?.primary?.status === 'ringing' ||
      escalationCallSession?.secondary?.status === 'ringing';

    const anyAnswered =
      simPrimaryState === 'answered' ||
      simSecondaryState === 'answered' ||
      escalationCallSession?.primary?.status === 'answered' ||
      escalationCallSession?.secondary?.status === 'answered';

    const anyMissed =
      simPrimaryState === 'missed' ||
      simSecondaryState === 'missed' ||
      escalationCallSession?.primary?.status === 'no_answer' ||
      escalationCallSession?.secondary?.status === 'no_answer';

    const anyFailed =
      simPrimaryState === 'failed' ||
      simSecondaryState === 'failed' ||
      escalationCallSession?.primary?.status === 'busy_or_failed' ||
      escalationCallSession?.secondary?.status === 'busy_or_failed';

    return [
      {
        label: 'Guardian availability',
        detail: `${[primary, secondary].filter((g) => g && g.available !== false).length}/2 active guardians available`,
        active: Boolean(primary || secondary),
      },
      {
        label: 'Call initiated',
        detail: simPhase !== 'idle' ? 'SIMULATED' : 'Live / Standby',
        active: Boolean(anyInitiated),
      },
      {
        label: 'Ringing',
        detail: simPhase !== 'idle' ? 'SIMULATED' : 'Live / Standby',
        active: Boolean(anyRinging),
      },
      {
        label: 'Answered',
        detail: simPhase !== 'idle' ? 'SIMULATED' : 'Live / Standby',
        active: Boolean(anyAnswered),
      },
      {
        label: 'Missed',
        detail: simPhase !== 'idle' ? 'SIMULATED' : 'Live / Standby',
        active: Boolean(anyMissed),
      },
      {
        label: 'Failed',
        detail: simPhase !== 'idle' ? 'SIMULATED' : 'Live / Standby',
        active: Boolean(anyFailed),
      },
      {
        label: 'Emergency acknowledged',
        detail: simPhase !== 'idle' ? 'SIMULATED' : 'Stops escalation',
        active: Boolean(anyAcked),
      },
    ];
  }, [
    escalationCallSession,
    guardians,
    primary,
    secondary,
    simPhase,
    simPrimaryState,
    simSecondaryState,
    sosState.acknowledgedBy,
  ]);

  const renderSlotCard = (
    contact: GuardianContact | null,
    slot: 'Primary' | 'Secondary'
  ) => {
    const isPrimary = slot === 'Primary';

    if (!contact) {
      return (
        <div className="rounded-3xl glass-card p-6 flex flex-col justify-between gap-4 border border-dashed border-[#D6A0A5]/35 min-h-[240px]">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#E8C18A]">
              {isPrimary ? '1st Call · Primary Guardian' : '2nd Call · Secondary Guardian'}
            </p>
            <h2 className="font-display text-xl font-bold text-[#FFF4EF]">
              No {slot} Guardian Assigned
            </h2>
            <p className="text-xs sm:text-sm text-[#D8BFC5]">
              {isPrimary
                ? 'Add a Primary Guardian to be called first after the 30-second SOS countdown.'
                : 'Add a Secondary Guardian to call automatically if Primary does not answer.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAddForm(slot)}
            className="btn-champagne min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer self-start"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add {slot} Guardian</span>
          </button>
        </div>
      );
    }

    const isAvailable = contact.available !== false;
    const telHref = sanitizeTelHref(contact.phone);
    const liveStatus = getLiveOrSimStatus(contact, slot);
    const StatusIcon = liveStatus.StatusIcon;
    const isConfirmingDelete = confirmDeleteId === contact.id;

    return (
      <motion.article
        layout
        className={`rounded-3xl glass-card-interactive p-5 sm:p-6 flex flex-col justify-between gap-4 ${
          isPrimary ? 'border-[#E8C18A]/45' : 'border-[#D6A0A5]/30'
        }`}
      >
        <div className="space-y-4">
          {/* Card Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br from-[#D6A0A5]/30 via-[#51152E] to-[#2B0715] border flex items-center justify-center font-display text-sm font-bold text-[#FFF4EF] shrink-0 ${
                  isPrimary
                    ? 'border-[#E8C18A]/60 shadow-[0_0_22px_rgba(232,193,138,0.22)]'
                    : 'border-[#D6A0A5]/45 shadow-[0_0_18px_rgba(214,160,165,0.16)]'
                }`}
                aria-hidden="true"
              >
                {getInitials(contact.name)}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-semibold text-[#E8C18A]">
                    {isPrimary ? 'Primary Guardian · 1st Call' : 'Secondary Guardian · 2nd Call'}
                  </span>
                  <span aria-hidden="true" className="text-[#D6A0A5]/50">
                    ·
                  </span>
                  <span className="text-[#D8BFC5]">{contact.relationship}</span>
                  {contact.isDemo && (
                    <>
                      <span aria-hidden="true" className="text-[#D6A0A5]/50">
                        ·
                      </span>
                      <span className="text-[#D8BFC5]/75">Sample</span>
                    </>
                  )}
                </div>

                <h2 className="font-display text-xl font-bold text-[#FFF4EF] truncate mt-0.5">
                  {contact.name}
                </h2>
                <p className="font-mono-tabular text-xs sm:text-sm text-[#D8BFC5] mt-0.5">
                  {contact.phone}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => openEditForm(contact)}
                aria-label={`Edit ${contact.name}`}
                className="min-h-[44px] min-w-[44px] rounded-xl text-[#D8BFC5] hover:text-[#E8C18A] hover:bg-[#51152E] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfirmDeleteId((prev) => (prev === contact.id ? null : contact.id))
                }
                aria-label={`Delete ${contact.name}`}
                className="min-h-[44px] min-w-[44px] rounded-xl text-[#D8BFC5]/75 hover:text-rose-300 hover:bg-rose-500/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline Delete Confirmation (no browser confirm dialog) */}
          {isConfirmingDelete && (
            <div className="rounded-2xl bg-[#2B0715]/85 border border-rose-400/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#FFF4EF]">Remove {contact.name} from Guardian Circle?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#51152E] text-[#D8BFC5] hover:text-[#FFF4EF] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveGuardian(contact.id);
                    setConfirmDeleteId(null);
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-100 font-semibold cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          )}

          {/* Availability & Call Status Panel */}
          <div className="rounded-2xl glass-subpanel p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onToggleAvailability(contact.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isAvailable
                    ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/20'
                    : 'bg-[#2B0715]/80 border-[#E8C18A]/40 text-[#E8C18A] hover:bg-[#3D0B20]'
                }`}
              >
                {isAvailable ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{isAvailable ? 'Available' : 'Unavailable'}</span>
              </button>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${liveStatus.badgeTone}`}
              >
                <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{liveStatus.badgeLabel}</span>
              </span>
            </div>

            <p className="text-xs text-[#D8BFC5]">{liveStatus.detailText}</p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#D8BFC5]/85 border-t border-[#D6A0A5]/15">
              <button
                type="button"
                role="switch"
                aria-checked={contact.smsConsent}
                onClick={() => onToggleSmsConsent(contact.id)}
                className={`underline underline-offset-2 cursor-pointer ${
                  contact.smsConsent
                    ? 'text-emerald-300 hover:text-emerald-200'
                    : 'text-[#E8C18A] hover:text-[#FFF4EF]'
                }`}
              >
                {contact.smsConsent
                  ? 'SMS Consent Granted'
                  : 'SMS Consent Not Granted'}
              </button>
              <span className="font-mono-tabular">Updated · {contact.lastUpdated}</span>
            </div>
          </div>
        </div>

        {/* Actions Footer */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {telHref && (
            <a
              href={telHref}
              className="btn-champagne min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => onAssignRole(contact.id, isPrimary ? 'Secondary' : 'Primary')}
            className="btn-burgundy-glass min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-[#E8C18A]" />
            <span>{isPrimary ? 'Move to Secondary' : 'Make Primary'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSendSimulatedPing(contact.id)}
            className="btn-burgundy-glass min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 text-[#E8C18A]" />
            <span>Sim. Ping</span>
          </button>

          {sosState.status === 'escalated' && !sosState.acknowledgedBy ? (
            <button
              type="button"
              onClick={() => onConfirmGuardianAnswered(contact.id)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Confirm Answered</span>
            </button>
          ) : contact.ackStatus !== 'acknowledged' ? (
            <button
              type="button"
              onClick={() => onSimulateAck(contact.id)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-medium text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Sim. Ack</span>
            </button>
          ) : null}
        </div>
      </motion.article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#E8C18A]">
            Guardian Circle · Primary &amp; Secondary Escalation
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-[#FFF4EF] via-[#FFF4EF] to-[#E8C18A] bg-clip-text text-transparent mt-1">
            Trusted Guardians
          </h1>
          <p className="text-sm text-[#D8BFC5] mt-1">
            SOS escalates after 30s to Primary first, then Secondary with your latest GPS. Never calls 112 or other contacts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {(sosState.status === 'active' || sosState.status === 'escalated') && (
            <button
              type="button"
              onClick={onNavigateToSos}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#A61C40]/45 hover:bg-[#A61C40]/60 border border-[#E8C18A]/55 text-xs sm:text-sm font-semibold text-[#FFF4EF] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Radio className="w-4 h-4 text-[#E8C18A]" />
              <span>
                {sosState.status === 'active'
                  ? `Live SOS (${sosState.ackSecondsLeft}s)`
                  : 'Live SOS Escalation'}
              </span>
            </button>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => openAddForm()}
            className="btn-champagne min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Guardian</span>
          </motion.button>
        </div>
      </header>

      {/* Add / Edit Guardian Drawer Card */}
      <AnimatePresence initial={false}>
        {editorOpen && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            onSubmit={handleSaveForm}
            className="rounded-3xl glass-card p-5 sm:p-6 border-[#E8C18A]/45 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-base font-display font-semibold text-[#FFF4EF]">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D6A0A5]/25 to-[#E8C18A]/20 border border-[#D6A0A5]/30 flex items-center justify-center shrink-0">
                  {editingId ? (
                    <Pencil className="w-4 h-4 text-[#E8C18A]" />
                  ) : (
                    <UserPlus className="w-4 h-4 text-[#E8C18A]" />
                  )}
                </span>
                <span>{editingId ? 'Edit Guardian Details' : 'Add Trusted Guardian'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditorOpen(false);
                  setEditingId(null);
                  setFormError(null);
                }}
                aria-label="Close guardian form"
                className="min-h-[44px] min-w-[44px] rounded-xl text-[#D8BFC5] hover:text-[#FFF4EF] hover:bg-[#51152E] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <p className="text-xs text-rose-100 bg-rose-500/18 border border-rose-400/40 rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="gc-name" className="block text-xs font-medium text-[#D8BFC5]">
                  Full Name
                </label>
                <input
                  id="gc-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Rhea Menon"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel text-[#FFF4EF] text-sm placeholder:text-[#D8BFC5]/45 focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="gc-phone" className="block text-xs font-medium text-[#D8BFC5]">
                  Phone Number (10–15 digits)
                </label>
                <div className="relative">
                  <input
                    id="gc-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 11223"
                    className="w-full min-h-[44px] px-3.5 pr-9 py-2 rounded-xl glass-subpanel text-[#FFF4EF] font-mono-tabular text-sm placeholder:text-[#D8BFC5]/45 focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                  />
                  {phone.trim().length > 0 && phoneValidation.valid && (
                    <Check className="w-4 h-4 text-emerald-300 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  )}
                </div>
                {phone.trim().length > 0 && !phoneValidation.valid && (
                  <p className="text-[11px] text-[#E8C18A]">{phoneValidation.error}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="gc-rel" className="block text-xs font-medium text-[#D8BFC5]">
                  Relationship
                </label>
                <input
                  id="gc-rel"
                  type="text"
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="Mother, Sister, Friend..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel text-[#FFF4EF] text-sm placeholder:text-[#D8BFC5]/45 focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                />
              </div>
            </div>

            {/* Quick relationship presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {RELATIONSHIP_PRESETS.map((rel) => (
                <button
                  key={rel}
                  type="button"
                  onClick={() => setRelationship(rel)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs border transition-colors cursor-pointer ${
                    relationship === rel
                      ? 'bg-[#E8C18A]/20 border-[#E8C18A]/65 text-[#FFF4EF] font-medium'
                      : 'bg-[#2B0715]/55 border-[#D6A0A5]/20 text-[#D8BFC5] hover:text-[#FFF4EF]'
                  }`}
                >
                  {rel}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#D8BFC5]">
                  Escalation Role
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#2B0715]/75 border border-[#D6A0A5]/25">
                  {(['Primary', 'Secondary', 'Standby'] as const).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setRoleSlot(slot)}
                      className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        roleSlot === slot
                          ? 'bg-gradient-to-r from-[#E8C18A] to-[#D6A0A5] text-[#2B0715] font-semibold'
                          : 'text-[#D8BFC5] hover:text-[#FFF4EF]'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 flex flex-col justify-end">
                <button
                  type="button"
                  role="switch"
                  aria-checked={available}
                  onClick={() => setAvailable((v) => !v)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel flex items-center justify-between gap-3 text-xs text-[#FFF4EF] cursor-pointer"
                >
                  <span>Guardian Availability</span>
                  <span className={available ? 'font-semibold text-emerald-300' : 'font-semibold text-[#E8C18A]'}>
                    {available ? 'Available' : 'Unavailable'}
                  </span>
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl glass-subpanel px-3.5 py-2.5 text-xs text-[#D8BFC5] cursor-pointer">
              <input
                type="checkbox"
                checked={smsConsent}
                onChange={(e) => setSmsConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#E8C18A] shrink-0"
              />
              <span>
                Contact consented to receive automated SOS emergency SMS alerts.
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setEditorOpen(false);
                  setEditingId(null);
                  setFormError(null);
                }}
                className="btn-burgundy-glass min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <motion.button
                type="submit"
                whileTap={{ scale: 0.985 }}
                className="btn-champagne min-h-[44px] px-6 py-2 rounded-xl text-sm font-semibold cursor-pointer"
              >
                {editingId ? 'Save Changes' : 'Save Guardian'}
              </motion.button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Dedicated Primary & Secondary Guardian Cards */}
      <section aria-label="Primary and Secondary Guardians" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {renderSlotCard(primary, 'Primary')}
        {renderSlotCard(secondary, 'Secondary')}
      </section>

      {/* Additional Standby Contacts (Excluded from SOS Calls & Alerts) */}
      {excluded.length > 0 && (
        <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#FFF4EF]">
                Other Circle Contacts ({excluded.length})
              </h2>
              <p className="text-xs text-[#D8BFC5]">
                Standby only — never called or notified during SOS unless assigned as Primary or Secondary.
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#D6A0A5]/20">
            {excluded.map((contact) => {
              const isAvailable = contact.available !== false;
              const isConfirmingDelete = confirmDeleteId === contact.id;
              return (
                <div
                  key={contact.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl bg-[#51152E] border border-[#D6A0A5]/30 flex items-center justify-center font-display text-xs font-bold text-[#FFF4EF] shrink-0"
                      aria-hidden="true"
                    >
                      {getInitials(contact.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-semibold text-[#FFF4EF] truncate">
                          {contact.name}
                        </span>
                        <span aria-hidden="true" className="text-[#D6A0A5]/50">
                          ·
                        </span>
                        <span className="text-[#D8BFC5]">{contact.relationship}</span>
                        <span aria-hidden="true" className="text-[#D6A0A5]/50">
                          ·
                        </span>
                        <span className={isAvailable ? 'text-emerald-300' : 'text-[#E8C18A]'}>
                          {isAvailable ? 'Available' : 'Unavailable'}
                        </span>
                      </div>
                      <p className="font-mono-tabular text-xs text-[#D8BFC5] mt-0.5">
                        {contact.phone}
                      </p>
                    </div>
                  </div>

                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-2 shrink-0 text-xs">
                      <span className="text-[#D8BFC5]">Remove?</span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#51152E] text-[#D8BFC5] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveGuardian(contact.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-100 font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAssignRole(contact.id, 'Primary')}
                        className="btn-burgundy-glass min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium text-[#E8C18A] cursor-pointer whitespace-nowrap"
                      >
                        Set Primary
                      </button>
                      <button
                        type="button"
                        onClick={() => onAssignRole(contact.id, 'Secondary')}
                        className="btn-burgundy-glass min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
                      >
                        Set Secondary
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(contact)}
                        aria-label={`Edit ${contact.name}`}
                        className="min-h-[38px] min-w-[38px] rounded-xl text-[#D8BFC5] hover:text-[#E8C18A] hover:bg-[#51152E] flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(contact.id)}
                        aria-label={`Delete ${contact.name}`}
                        className="min-h-[38px] min-w-[38px] rounded-xl text-[#D8BFC5]/75 hover:text-rose-300 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Emergency Escalation Status & Simulated Emergency Test */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#D6A0A5]/20">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#E8C18A]">
              Emergency Escalation &amp; Safe Test Mode
            </p>
            <h2 className="font-display text-xl font-bold text-[#FFF4EF]">
              30-Second SOS Call Chain &amp; Live Status
            </h2>
            <p className="text-xs text-[#D8BFC5]">
              Calls Primary first after 30s, then Secondary on no answer. Stops when answered or acknowledged. Never calls 112.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {simPhase === 'idle' ||
            simPhase === 'stopped_acknowledged' ||
            simPhase === 'completed_unanswered' ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={!primary && !secondary}
                onClick={startSimulatedTest}
                className="btn-champagne min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45 whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                <span>
                  {simPhase === 'idle'
                    ? 'Run Simulated Test'
                    : 'Run Simulated Test Again'}
                </span>
              </motion.button>
            ) : null}

            {simPhase === 'countdown' && (
              <button
                type="button"
                onClick={beginSimPrimaryEscalation}
                className="btn-burgundy-glass min-h-[44px] px-4 py-2 rounded-xl border-[#E8C18A]/50 text-xs font-semibold text-[#E8C18A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FastForward className="w-4 h-4" />
                <span>Skip to 00s (SIMULATED)</span>
              </button>
            )}

            {simPhase !== 'idle' && (
              <button
                type="button"
                onClick={resetSimulatedTest}
                className="btn-burgundy-glass min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#D6A0A5]" />
                <span>Reset Test</span>
              </button>
            )}
          </div>
        </div>

        {/* Latest Available GPS Location Row */}
        <div className="rounded-2xl glass-subpanel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <MapPin className="w-4 h-4 text-[#E8C18A] shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-0.5 text-xs">
              <p className="font-semibold text-[#FFF4EF]">
                Latest GPS Location Shared on Escalation
              </p>
              <p className="text-[#D8BFC5] break-words">
                {simGpsSnapshot ? `${simGpsSnapshot} (SIMULATED snapshot)` : currentGpsSummary}
              </p>
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#E8C18A] hover:text-[#FFF4EF] underline underline-offset-2 pt-0.5"
                >
                  <span>View Current Location</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onRefreshLocation}
            disabled={location.isLoading}
            className="btn-burgundy-glass min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#E8C18A] ${location.isLoading ? 'animate-spin' : ''}`} />
            <span>{hasRealGps ? 'Refresh GPS' : 'Detect GPS'}</span>
          </button>
        </div>

        {/* Simulated Scenario Preset Selector + Active Simulation Monitor */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#D8BFC5]">
              Simulated Test Scenario (No real calls placed):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  {
                    id: 'primary_missed_secondary_answered',
                    label: 'Primary Missed → Secondary Answered',
                  },
                  {
                    id: 'primary_failed_secondary_answered',
                    label: 'Primary Failed → Secondary Answered',
                  },
                  {
                    id: 'primary_answered',
                    label: 'Primary Answered',
                  },
                  {
                    id: 'both_missed',
                    label: 'Both Missed',
                  },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={simPhase === 'countdown' || simPhase === 'calling_primary' || simPhase === 'calling_secondary'}
                  onClick={() => setSimPreset(preset.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs border transition-colors cursor-pointer disabled:opacity-55 ${
                    simPreset === preset.id
                      ? 'bg-[#E8C18A]/20 border-[#E8C18A]/70 text-[#FFF4EF] font-semibold'
                      : 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5] hover:text-[#FFF4EF]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {simPhase !== 'idle' && (
            <div className="rounded-2xl bg-[#2B0715]/85 border border-[#E8C18A]/45 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wider uppercase text-[#E8C18A]">
                  SIMULATED EMERGENCY TEST · NO REAL CALLS OR MESSAGES SENT
                </span>
                {simPhase === 'countdown' && (
                  <span className="font-mono-tabular text-sm font-bold text-[#FFF4EF]">
                    {String(simCountdown).padStart(2, '0')}s / 30s
                  </span>
                )}
              </div>

              {simPhase === 'countdown' && (
                <div className="w-full h-2 rounded-full bg-[#3D0B20] overflow-hidden border border-[#D6A0A5]/25">
                  <div
                    className="h-full bg-gradient-to-r from-[#D6A0A5] via-[#E8C18A] to-[#FFF4EF] transition-all duration-500"
                    style={{ width: `${(simCountdown / 30) * 100}%` }}
                  />
                </div>
              )}

              {simPhase === 'calling_primary' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#D8BFC5]">Simulate Primary outcome:</span>
                  <button
                    type="button"
                    onClick={() => resolveSimPrimaryOutcome('answered')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs font-semibold text-emerald-200 cursor-pointer"
                  >
                    Answered (SIMULATED)
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveSimPrimaryOutcome('acknowledged')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs font-semibold text-emerald-200 cursor-pointer"
                  >
                    Emergency acknowledged (SIMULATED)
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveSimPrimaryOutcome('missed')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#A61C40]/35 border border-[#E8C18A]/45 text-xs font-semibold text-[#FFF4EF] cursor-pointer"
                  >
                    Missed (SIMULATED)
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveSimPrimaryOutcome('failed')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-xs font-semibold text-rose-100 cursor-pointer"
                  >
                    Failed (SIMULATED)
                  </button>
                </div>
              )}

              {simPhase === 'calling_secondary' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#D8BFC5]">Simulate Secondary outcome:</span>
                  <button
                    type="button"
                    onClick={() => resolveSimSecondaryOutcome('answered')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs font-semibold text-emerald-200 cursor-pointer"
                  >
                    Answered (SIMULATED)
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveSimSecondaryOutcome('acknowledged')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs font-semibold text-emerald-200 cursor-pointer"
                  >
                    Emergency acknowledged (SIMULATED)
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveSimSecondaryOutcome('missed')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#A61C40]/35 border border-[#E8C18A]/45 text-xs font-semibold text-[#FFF4EF] cursor-pointer"
                  >
                    Missed (SIMULATED)
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveSimSecondaryOutcome('failed')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-xs font-semibold text-rose-100 cursor-pointer"
                  >
                    Failed (SIMULATED)
                  </button>
                </div>
              )}

              {simLogs.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {simLogs.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl bg-[#3D0B20]/80 border border-[#D6A0A5]/20 px-3 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                    >
                      <div className="space-y-0.5">
                        <span className="font-semibold text-[#E8C18A] mr-2">{entry.tag}</span>
                        <span className="text-[#FFF4EF]/90">{entry.message}</span>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#D8BFC5]/75 shrink-0">
                        {entry.time}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Status Coverage Grid */}
          <div className="pt-2 border-t border-[#D6A0A5]/20 space-y-2.5">
            <span className="block text-xs font-medium text-[#D8BFC5]">
              Escalation Status Monitor
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {statusChecklist.map((item) => (
                <div
                  key={item.label}
                  className={`rounded-xl border px-3 py-2 text-xs transition-colors ${
                    item.active
                      ? 'bg-[#51152E] border-[#E8C18A]/55 text-[#FFF4EF]'
                      : 'bg-[#2B0715]/55 border-[#D6A0A5]/20 text-[#D8BFC5]/80'
                  }`}
                >
                  <p className="font-semibold truncate">{item.label}</p>
                  <p className="text-[10px] text-[#E8C18A]/90 truncate mt-0.5">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
