import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Volume2,
  VolumeX,
  CheckCircle2,
  PhoneCall,
  AlertTriangle,
  FastForward,
  ShieldOff,
  Share2,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Loader2,
  MapPin,
  Users,
  XCircle,
  UserCheck,
  Send,
  Lock,
  Clock,
  Smartphone,
  Ban,
} from 'lucide-react';
import { LocationPanel, buildGoogleMapsUrl } from '../components/LocationPanel';
import {
  CallingPlatformInfo,
  detectCallingPlatform,
  getCallStatusMeta,
  resolveEscalationGuardians,
  sanitizeCallablePhone,
  sanitizeTelHref,
} from '../utils/guardianCalling';
import {
  AlertLogEntry,
  EscalationCallSession,
  GuardianCallStatus,
  GuardianContact,
  LocationState,
  SmsConfigSummary,
  SmsDeliveryStatus,
  SmsDispatchRecord,
  SosShareOutcome,
  SosShareStatus,
  SosState,
} from '../types/safety';

interface SmartSosScreenProps {
  userName: string;
  sosState: SosState;
  location: LocationState;
  guardians: GuardianContact[];
  escalationCallSession: EscalationCallSession | null;
  sosCountdownTotalSeconds?: number;
  callTimeoutSeconds: number;
  onUpdateCallTimeoutSeconds: (seconds: number) => void;
  onGuardianDiallerOpened: (guardianId: string) => void;
  onConfirmGuardianAnswered: (guardianId: string) => void;
  smsConfig: SmsConfigSummary | null;
  smsDispatch: SmsDispatchRecord | null;
  smsDispatchError: string | null;
  isRefreshingSmsStatus: boolean;
  onRefreshSmsStatus: () => void;
  alertLogs: AlertLogEntry[];
  shareLocationEnabled: boolean;
  onStartSos: (silent?: boolean) => void;
  onCancelOrResolveSos: () => void;
  onToggleSilentMode: () => void;
  onToggleSiren: () => void;
  onSimulateGuardianAck: (guardianId: string) => void;
  onFastForwardEscalation: () => void;
  onRefreshLocation: () => void;
  onMarkSosShared: (outcome: Omit<SosShareOutcome, 'status'>) => void;
  onResetSosShare: () => void;
  onNavigateToGuardians: () => void;
}

const SAFEHER_LOGO_SRC = '/assets/aistudio/SafeHer_Rose-Gold_Profile_Logo_e50cad90.png';
const CALL_TIMEOUT_PRESETS = [10, 15, 20, 30, 45];

function getSmsStatusBadgeMeta(status: SmsDeliveryStatus) {
  switch (status) {
    case 'Pending':
      return {
        label: 'Pending',
        classes: 'bg-[#E8C18A]/15 border-[#E8C18A]/45 text-[#E8C18A]',
      };
    case 'Submitted':
      return {
        label: 'Submitted',
        classes: 'bg-[#D6A0A5]/18 border-[#D6A0A5]/45 text-[#FFF4EF]',
      };
    case 'Delivered':
      return {
        label: 'Delivered',
        classes: 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200',
      };
    case 'Failed':
      return {
        label: 'Failed',
        classes: 'bg-[#A61C40]/30 border-[#D6A0A5]/45 text-[#FFF4EF]',
      };
  }
}

export const SmartSosScreen: React.FC<SmartSosScreenProps> = ({
  userName,
  sosState,
  location,
  guardians,
  escalationCallSession,
  sosCountdownTotalSeconds = 30,
  callTimeoutSeconds,
  onUpdateCallTimeoutSeconds,
  onGuardianDiallerOpened,
  onConfirmGuardianAnswered,
  smsConfig,
  smsDispatch,
  smsDispatchError,
  isRefreshingSmsStatus,
  onRefreshSmsStatus,
  alertLogs,
  shareLocationEnabled,
  onStartSos,
  onCancelOrResolveSos,
  onToggleSilentMode,
  onToggleSiren,
  onSimulateGuardianAck,
  onFastForwardEscalation,
  onRefreshLocation,
  onMarkSosShared,
  onNavigateToGuardians,
}) => {
  const [isSharing, setIsSharing] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<{
    tone: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);
  const [platformInfo, setPlatformInfo] = useState<CallingPlatformInfo | null>(null);

  useEffect(() => {
    let mounted = true;
    void detectCallingPlatform().then((info) => {
      if (mounted) setPlatformInfo(info);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const isActive = sosState.status === 'active';
  const isEscalated = sosState.status === 'escalated';
  const isCancelled = sosState.status === 'cancelled';
  const isResolved = sosState.status === 'resolved';
  const isLive = isActive || isEscalated;

  const hasRealGps = location.latitude !== null && location.longitude !== null;
  const rawMapsUrl =
    hasRealGps && location.latitude !== null && location.longitude !== null
      ? buildGoogleMapsUrl(location.latitude, location.longitude)
      : null;
  const shareMapsUrl = shareLocationEnabled ? rawMapsUrl : null;

  const isPreparing = location.isLoading || location.addressStatus === 'loading';

  const alertShareStatus: SosShareStatus = isPreparing
    ? 'preparing'
    : sosState.shareOutcome.status === 'shared'
      ? 'shared'
      : 'ready_to_share';

  const {
    primary: primaryGuardian,
    secondary: secondaryGuardian,
    excluded: excludedGuardians,
  } = useMemo(() => resolveEscalationGuardians(guardians), [guardians]);

  const escalationTargets = useMemo(
    () =>
      [primaryGuardian, secondaryGuardian].filter(
        (g): g is GuardianContact => Boolean(g)
      ),
    [primaryGuardian, secondaryGuardian]
  );

  const primaryTelHref = primaryGuardian ? sanitizeTelHref(primaryGuardian.phone) : null;
  const secondaryTelHref = secondaryGuardian ? sanitizeTelHref(secondaryGuardian.phone) : null;

  const effectiveAutoCallSupported =
    escalationCallSession?.autoCallingSupported ??
    platformInfo?.autoCallingSupported ??
    false;

  const effectivePlatformReason =
    escalationCallSession?.platformReason ??
    platformInfo?.reason ??
    'Checking platform calling capabilities...';

  const alertMessageText = useMemo(() => {
    const modeLabel = sosState.silentMode ? 'Silent SOS Alert' : 'Emergency SOS Alert';
    const recipientNames = escalationTargets
      .map((g) => `${g.name} (${g.tier})`)
      .join(', ');
    const lines = [
      `SafeHer ${modeLabel} — ${userName}`,
      recipientNames
        ? `Recipients (Primary & Secondary only): ${recipientNames}`
        : 'Recipients: No Primary/Secondary Guardians saved',
      shareLocationEnabled &&
      hasRealGps &&
      location.latitude !== null &&
      location.longitude !== null
        ? [
            location.address ? `Latest Location: ${location.address}` : null,
            `Coordinates: Lat ${location.latitude.toFixed(5)}, Lng ${location.longitude.toFixed(5)}`,
            `Google Maps: ${rawMapsUrl}`,
          ]
            .filter(Boolean)
            .join('\n')
        : !shareLocationEnabled
          ? 'Location: Withheld per Profile privacy setting.'
          : location.error
            ? `Location unavailable: ${location.error}`
            : 'Location: GPS permission not granted yet.',
    ].filter(Boolean);
    return lines.join('\n');
  }, [
    escalationTargets,
    hasRealGps,
    location.address,
    location.error,
    location.latitude,
    location.longitude,
    rawMapsUrl,
    shareLocationEnabled,
    sosState.silentMode,
    userName,
  ]);

  // SMS composer strictly targets Primary & Secondary Guardians ONLY
  const smsHref = useMemo(() => {
    const phones = escalationTargets
      .map((g) => sanitizeCallablePhone(g.phone))
      .filter((p): p is string => Boolean(p));
    if (phones.length === 0) return null;
    return `sms:${phones.join(',')}?body=${encodeURIComponent(alertMessageText)}`;
  }, [alertMessageText, escalationTargets]);

  const smsModeSummary = useMemo(() => {
    if (!smsConfig) {
      return {
        label: 'Checking server SMS readiness...',
        tone: 'border-[#D6A0A5]/30 bg-[#51152E]/65 text-[#FFF4EF]',
      };
    }
    if (smsConfig.mode === 'unconfigured') {
      return {
        label: `SMS Unconfigured (Missing ${smsConfig.missingRequirements.join(', ')})`,
        tone: 'border-[#E8C18A]/45 bg-[#E8C18A]/12 text-[#FFF4EF]',
      };
    }
    if (smsConfig.mode === 'test_mode') {
      return {
        label: smsConfig.maskedTestNumber
          ? `Test Mode · Sends only to ${smsConfig.maskedTestNumber}`
          : 'Test Mode · Set SMS_VERIFIED_TEST_NUMBER on server',
        tone: 'border-[#D6A0A5]/40 bg-[#51152E]/75 text-[#FFF4EF]',
      };
    }
    if (smsConfig.mode === 'live_disabled') {
      return {
        label: 'Live SMS Gated · Enable SMS_ALLOW_LIVE_SEND=true on server',
        tone: 'border-[#E8C18A]/45 bg-[#E8C18A]/12 text-[#FFF4EF]',
      };
    }
    return {
      label: 'Live Mode Ready (Primary & Secondary Consent Enforced)',
      tone: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100',
    };
  }, [smsConfig]);

  const handleShareAlert = async () => {
    if (isPreparing || isSharing) return;
    if (escalationTargets.length === 0) {
      setShareFeedback({
        tone: 'error',
        text: 'Add a Primary or Secondary Guardian in Guardian Circle first.',
      });
      return;
    }

    setShareFeedback(null);
    setIsSharing(true);

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const recipientNames = escalationTargets.map((g) => g.name);

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: `SafeHer ${sosState.silentMode ? 'Silent ' : ''}SOS — ${userName}`,
            text: alertMessageText,
            ...(shareMapsUrl ? { url: shareMapsUrl } : {}),
          });
          onMarkSosShared({
            method: 'web_share',
            sharedAt: nowLabel,
            recipientNames,
            detail: `Shared latest GPS for Primary & Secondary (${recipientNames.join(', ')})`,
          });
          setShareFeedback({
            tone: 'success',
            text: `Shared with Primary & Secondary target packet at ${nowLabel}.`,
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            setShareFeedback({
              tone: 'info',
              text: 'Share cancelled — awaiting user action.',
            });
            return;
          }
          if (!(err instanceof Error && err.name === 'NotSupportedError')) {
            setShareFeedback({
              tone: 'error',
              text: 'Device share could not complete. Try Open SMS App.',
            });
            return;
          }
        }
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(alertMessageText);
        onMarkSosShared({
          method: 'clipboard',
          sharedAt: nowLabel,
          recipientNames,
          detail: `Copied latest GPS packet for ${recipientNames.join(' & ')} to clipboard.`,
        });
        setShareFeedback({
          tone: 'success',
          text: `Latest GPS packet for ${recipientNames.join(' & ')} copied to clipboard.`,
        });
        return;
      }

      setShareFeedback({
        tone: 'error',
        text: 'Browser share & clipboard unavailable here. Use Open SMS App.',
      });
    } catch {
      setShareFeedback({
        tone: 'error',
        text: 'Sharing failed. Use Open SMS App or retry.',
      });
    } finally {
      setIsSharing(false);
    }
  };

  const statusBadge = {
    preparing: {
      label: 'Preparing GPS',
      classes: 'bg-[#E8C18A]/15 border-[#E8C18A]/45 text-[#E8C18A]',
    },
    ready_to_share: {
      label: 'Ready to Share',
      classes: 'bg-[#D6A0A5]/18 border-[#D6A0A5]/40 text-[#FFF4EF]',
    },
    shared: {
      label: 'Shared via device',
      classes: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200',
    },
  }[alertShareStatus];

  const effectiveCountdownTotal = Math.max(10, sosCountdownTotalSeconds);
  const countdownRatio = Math.max(
    0,
    Math.min(1, sosState.ackSecondsLeft / effectiveCountdownTotal)
  );
  const ringRadius = 72;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - countdownRatio);

  const escalationShareLabel = isPreparing
    ? 'Preparing GPS'
    : sosState.shareOutcome.status === 'shared'
      ? sosState.shareOutcome.method === 'clipboard'
        ? 'Copied to clipboard'
        : 'Shared via device'
      : 'Latest GPS prepared for Primary & Secondary';

  const primaryStatus: GuardianCallStatus =
    escalationCallSession?.primary?.status ??
    (!primaryGuardian
      ? 'not_configured'
      : effectiveAutoCallSupported
        ? 'idle'
        : 'unsupported_browser');

  const secondaryStatus: GuardianCallStatus =
    escalationCallSession?.secondary?.status ??
    (!secondaryGuardian
      ? 'not_configured'
      : effectiveAutoCallSupported
        ? 'idle'
        : 'unsupported_browser');

  const primaryStatusMeta = getCallStatusMeta(primaryStatus);
  const secondaryStatusMeta = getCallStatusMeta(secondaryStatus);

  const escalationStopped =
    Boolean(sosState.acknowledgedBy) ||
    escalationCallSession?.phase === 'stopped_answered';

  return (
    <div className="space-y-6">
      {/* Cinematic Royal Burgundy Header + Standalone SafeHer Logo */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={SAFEHER_LOGO_SRC}
            alt="SafeHer"
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0 select-none drop-shadow-[0_8px_24px_rgba(214,160,165,0.32)]"
          />
          <div>
            <p className="text-xs font-medium tracking-wide text-[#E8C18A] uppercase">
              Smart SOS · {isEscalated ? 'Guardian Escalation Active' : 'Guardian Escalation'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF4EF] mt-0.5">
              {isEscalated
                ? 'Primary & Secondary Guardian Escalation'
                : isActive
                  ? 'SOS Countdown Active'
                  : 'Smart SOS'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onNavigateToGuardians}
            className="btn-burgundy-glass min-h-[46px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-[#E8C18A]" />
            <span>Guardian Circle</span>
          </button>

          {isLive && (
            <button
              type="button"
              onClick={onCancelOrResolveSos}
              className={`min-h-[46px] px-4 py-2 rounded-xl border text-sm font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-[#A61C40]/40 hover:bg-[#A61C40]/55 border-[#D6A0A5]/45 text-[#FFF4EF]'
                  : 'btn-burgundy-glass'
              }`}
            >
              {isActive ? (
                <>
                  <XCircle className="w-4 h-4 text-[#E8C18A]" />
                  <span>Cancel SOS</span>
                </>
              ) : (
                <>
                  <ShieldOff className="w-4 h-4 text-emerald-400" />
                  <span>I&apos;m Safe</span>
                </>
              )}
            </button>
          )}
        </div>
      </header>

      {/* DEDICATED SEQUENTIAL GUARDIAN ESCALATION PANEL (Shown Automatically at Countdown 0) */}
      {isEscalated && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="sos-emergency-panel rounded-3xl border-2 border-[#E8C18A]/65 p-5 sm:p-7 space-y-5 relative overflow-hidden shadow-[0_0_80px_rgba(214,160,165,0.28)]"
          aria-live="assertive"
        >
          <div
            aria-hidden="true"
            className="absolute -top-28 -right-24 w-80 h-80 rounded-full bg-[#D6A0A5]/18 blur-3xl pointer-events-none"
          />

          {/* Escalation Header & Stop / I'm Safe Action */}
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#D6A0A5]/25">
            <div className="flex items-start gap-3.5">
              {escalationStopped ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-300 shrink-0 mt-1" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-[#E8C18A] shrink-0 mt-1" />
              )}
              <div className="space-y-1">
                <p className="text-xs font-semibold tracking-wide text-[#E8C18A] uppercase">
                  {escalationStopped
                    ? 'Guardian Confirmed · Further Calling Stopped'
                    : `${effectiveCountdownTotal}-Second Countdown Expired`}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF4EF] leading-tight">
                  {escalationStopped
                    ? `${sosState.acknowledgedBy || escalationCallSession?.stoppedByGuardianName} confirmed the emergency`
                    : 'Primary & Secondary Guardian Escalation'}
                </h2>
                <p className="text-xs sm:text-sm text-[#D8BFC5]">
                  Calls &amp; latest GPS target strictly your Primary and Secondary Guardians. No other contacts are called or notified.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancelOrResolveSos}
              className="btn-burgundy-glass min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap self-start lg:self-auto"
            >
              <ShieldOff className="w-4 h-4 text-emerald-400" />
              <span>I&apos;m Safe — End Escalation</span>
            </button>
          </div>

          {/* Honest Platform Calling Capability Banner */}
          <div
            className={`relative z-10 rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              effectiveAutoCallSupported
                ? 'bg-emerald-500/12 border-emerald-400/40 text-emerald-100'
                : 'bg-[#3D0B20]/85 border-[#E8C18A]/45 text-[#FFF4EF]'
            }`}
          >
            <div className="flex items-start gap-3 text-xs sm:text-sm">
              <Smartphone className="w-5 h-5 text-[#E8C18A] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-[#FFF4EF]">
                  {effectiveAutoCallSupported
                    ? 'Android Native Auto-Calling Active'
                    : 'Web Browser Platform Notice — Manual Dialler Required'}
                </p>
                <p className="text-xs text-[#D8BFC5] leading-relaxed">
                  {effectivePlatformReason}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Clock className="w-4 h-4 text-[#E8C18A]" />
              <span className="text-xs font-mono-tabular text-[#E8C18A] whitespace-nowrap">
                Timeout: {escalationCallSession?.timeoutSeconds ?? callTimeoutSeconds}s
              </span>
            </div>
          </div>

          {/* Step 1: Primary Guardian -> Step 2: Secondary Guardian */}
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Primary Guardian Card */}
            <div className="glass-subpanel rounded-2xl p-5 flex flex-col justify-between gap-4 border-[#E8C18A]/35">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#E8C18A] flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" />
                    <span>1. Primary Guardian</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold ${primaryStatusMeta.classes}`}
                  >
                    {primaryStatusMeta.label}
                  </span>
                </div>

                {primaryGuardian ? (
                  <>
                    <h3 className="font-display text-lg font-bold text-[#FFF4EF] truncate">
                      {primaryGuardian.name}
                    </h3>
                    <p className="text-xs text-[#D8BFC5]">
                      {primaryGuardian.relationship} ·{' '}
                      <span className="font-mono-tabular text-[#FFF4EF]">
                        {primaryGuardian.phone}
                      </span>
                    </p>
                    <p className="text-xs text-[#D8BFC5]/90 leading-relaxed">
                      {escalationCallSession?.primary?.detail ||
                        'Primary escalation contact.'}
                    </p>
                    {escalationCallSession?.autoCallingSupported &&
                      escalationCallSession.phase === 'calling_primary' &&
                      escalationCallSession.primaryRemainingTimeoutSeconds !== null && (
                        <div className="rounded-xl bg-[#2B0715]/80 border border-[#E8C18A]/40 px-3 py-2 flex items-center justify-between text-xs">
                          <span className="text-[#D8BFC5]">
                            Auto-calling Secondary if unanswered in:
                          </span>
                          <span className="font-mono-tabular font-bold text-[#E8C18A]">
                            {escalationCallSession.primaryRemainingTimeoutSeconds}s
                          </span>
                        </div>
                      )}
                  </>
                ) : (
                  <p className="text-xs text-[#D8BFC5]">
                    No Primary tier guardian saved in Guardian Circle.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {primaryGuardian && primaryTelHref ? (
                  <motion.a
                    whileTap={{ scale: 0.98 }}
                    href={primaryTelHref}
                    onClick={() => onGuardianDiallerOpened(primaryGuardian.id)}
                    className="btn-champagne w-full min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>Call Primary Guardian</span>
                  </motion.a>
                ) : (
                  <button
                    type="button"
                    onClick={onNavigateToGuardians}
                    className="btn-burgundy-glass w-full min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-[#E8C18A]" />
                    <span>Configure Primary Guardian</span>
                  </button>
                )}

                {primaryGuardian && !escalationStopped && (
                  <button
                    type="button"
                    onClick={() => onConfirmGuardianAnswered(primaryGuardian.id)}
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Primary Answered — Stop Calling</span>
                  </button>
                )}
              </div>
            </div>

            {/* Secondary Guardian Card */}
            <div className="glass-subpanel rounded-2xl p-5 flex flex-col justify-between gap-4 border-[#D6A0A5]/30">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#D6A0A5] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#E8C18A]" />
                    <span>2. Secondary Guardian (Fallback)</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold ${secondaryStatusMeta.classes}`}
                  >
                    {secondaryStatusMeta.label}
                  </span>
                </div>

                {secondaryGuardian ? (
                  <>
                    <h3 className="font-display text-lg font-bold text-[#FFF4EF] truncate">
                      {secondaryGuardian.name}
                    </h3>
                    <p className="text-xs text-[#D8BFC5]">
                      {secondaryGuardian.relationship} ·{' '}
                      <span className="font-mono-tabular text-[#FFF4EF]">
                        {secondaryGuardian.phone}
                      </span>
                    </p>
                    <p className="text-xs text-[#D8BFC5]/90 leading-relaxed">
                      {escalationCallSession?.secondary?.detail ||
                        `Fallback contact after ${callTimeoutSeconds}s if Primary does not answer.`}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-[#D8BFC5]">
                    No Secondary tier guardian saved in Guardian Circle.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {secondaryGuardian && secondaryTelHref ? (
                  <motion.a
                    whileTap={{ scale: 0.98 }}
                    href={secondaryTelHref}
                    onClick={() => onGuardianDiallerOpened(secondaryGuardian.id)}
                    className="btn-burgundy-glass w-full min-h-[46px] px-4 py-2.5 rounded-xl border-[#E8C18A]/45 font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <PhoneCall className="w-4 h-4 text-[#E8C18A]" />
                    <span>Call Secondary Guardian</span>
                  </motion.a>
                ) : (
                  <button
                    type="button"
                    onClick={onNavigateToGuardians}
                    className="btn-burgundy-glass w-full min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-[#E8C18A]" />
                    <span>Configure Secondary Guardian</span>
                  </button>
                )}

                {secondaryGuardian && !escalationStopped && (
                  <button
                    type="button"
                    onClick={() => onConfirmGuardianAnswered(secondaryGuardian.id)}
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Secondary Answered — Stop Calling</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Excluded Contacts Transparency Strip */}
          {excludedGuardians.length > 0 && (
            <div className="relative z-10 rounded-2xl bg-[#2B0715]/70 border border-[#D6A0A5]/25 px-4 py-3 flex items-start gap-2.5 text-xs text-[#D8BFC5]">
              <Ban className="w-4 h-4 text-[#D6A0A5] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#FFF4EF]">Not called or notified:</strong>{' '}
                {excludedGuardians.map((g) => g.name).join(', ')}. Emergency escalation contacts and shares GPS strictly with your Primary and Secondary Guardians only.
              </span>
            </div>
          )}

          {/* Backend Emergency SMS Notification & Delivery Status (Primary & Secondary ONLY) */}
          <div className="relative z-10 glass-subpanel rounded-2xl p-5 border-[#D6A0A5]/25 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#FFF4EF]">
                <Send className="w-4 h-4 text-[#E8C18A]" />
                <span>GPS SMS Dispatch (Primary &amp; Secondary Only)</span>
              </div>

              {smsDispatch && smsDispatch.dispatchId !== 'pending' && (
                <button
                  type="button"
                  onClick={onRefreshSmsStatus}
                  disabled={isRefreshingSmsStatus}
                  className="btn-burgundy-glass min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#E8C18A] ${isRefreshingSmsStatus ? 'animate-spin' : ''}`} />
                  <span>{isRefreshingSmsStatus ? 'Refreshing...' : 'Refresh Status'}</span>
                </button>
              )}
            </div>

            <div className={`rounded-xl border px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${smsModeSummary.tone}`}>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Lock className="w-3.5 h-3.5 text-[#E8C18A] shrink-0" />
                <span>{smsModeSummary.label}</span>
              </span>
              {smsDispatch && (
                <span className="font-mono-tabular text-[11px] opacity-85">
                  ID: {smsDispatch.dispatchId}
                </span>
              )}
            </div>

            {smsDispatchError && (
              <div className="rounded-xl border border-[#D6A0A5]/45 bg-[#A61C40]/25 px-3.5 py-2.5 text-xs text-[#FFF4EF]">
                {smsDispatchError}
              </div>
            )}

            {smsDispatch && (
              <>
                <div className="rounded-xl bg-[#2B0715]/80 border border-[#D6A0A5]/25 p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#D6A0A5]">
                    <span className="font-semibold uppercase tracking-wide">SMS Payload</span>
                    <span className="font-mono-tabular">
                      {new Date(smsDispatch.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-[#FFF4EF] whitespace-pre-wrap break-words leading-relaxed">
                    {smsDispatch.smsPreview}
                  </p>
                </div>

                <div className="space-y-2">
                  {smsDispatch.recipients.map((rec) => {
                    const badge = getSmsStatusBadgeMeta(rec.status);
                    return (
                      <div
                        key={rec.guardianId}
                        className="rounded-xl bg-[#2B0715]/50 border border-[#D6A0A5]/25 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#FFF4EF] truncate">
                              {rec.guardianName}
                            </span>
                            <span className="text-[11px] font-mono-tabular text-[#D8BFC5]">
                              {rec.phoneMasked}
                            </span>
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-md border ${
                                rec.consentGranted
                                  ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                                  : 'bg-[#E8C18A]/12 border-[#E8C18A]/35 text-[#E8C18A]'
                              }`}
                            >
                              {rec.consentGranted ? 'Consent Granted' : 'No SMS Consent'}
                            </span>
                          </div>
                          <p className="text-xs text-[#D8BFC5]">{rec.reason}</p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold shrink-0 self-start sm:self-center ${badge.classes}`}
                        >
                          {rec.status === 'Pending' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : rec.status === 'Submitted' ? (
                            <Send className="w-3.5 h-3.5" />
                          ) : rec.status === 'Delivered' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{badge.label}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Latest GPS Location & Share Emergency Location (Primary & Secondary ONLY) */}
          <div className="relative z-10 glass-subpanel rounded-2xl p-5 border-[#D6A0A5]/25 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#FFF4EF]">
                <MapPin className="w-4 h-4 text-[#E8C18A]" />
                <span>Latest GPS Shared with Primary &amp; Secondary Guardians</span>
              </div>
              <span className="text-xs font-medium text-[#D6A0A5]">{escalationShareLabel}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              <div className="lg:col-span-7 space-y-1 text-xs sm:text-sm">
                {location.isLoading || location.addressStatus === 'loading' ? (
                  <div className="flex items-center gap-2 text-[#D8BFC5]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#E8C18A]" />
                    <span>Retrieving latest GPS &amp; street address...</span>
                  </div>
                ) : hasRealGps && location.latitude !== null && location.longitude !== null ? (
                  <>
                    <p className="font-medium text-[#FFF4EF]">
                      {location.address || location.addressError || 'Latest GPS Coordinates Ready'}
                    </p>
                    <p className="font-mono-tabular text-xs text-[#D8BFC5]">
                      Lat {location.latitude.toFixed(5)} · Lng {location.longitude.toFixed(5)}
                    </p>
                    {rawMapsUrl && (
                      <a
                        href={rawMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8C18A] hover:text-[#FFF4EF] underline underline-offset-2 pt-0.5"
                      >
                        <span>Open in Google Maps</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </>
                ) : (
                  <div className="space-y-2">
                    <p className="text-[#E8C18A] text-xs">
                      {location.error || 'GPS location unavailable.'}
                    </p>
                    <button
                      type="button"
                      onClick={onRefreshLocation}
                      className="btn-burgundy-glass min-h-[36px] px-3 py-1.5 rounded-xl border-[#E8C18A]/40 text-xs font-semibold text-[#E8C18A] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry GPS</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => void handleShareAlert()}
                  disabled={isPreparing || isSharing || escalationTargets.length === 0}
                  className="btn-champagne w-full min-h-[46px] px-4 py-2.5 rounded-xl disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSharing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                  <span>Share GPS with Both Guardians</span>
                </motion.button>

                {smsHref && (
                  <a
                    href={smsHref}
                    onClick={() =>
                      setShareFeedback({
                        tone: 'info',
                        text: `Opened SMS composer for ${escalationTargets.map((g) => g.name).join(' & ')} — tap Send on your device.`,
                      })
                    }
                    className="btn-burgundy-glass w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#E8C18A]" />
                    <span>Open SMS App (Primary &amp; Secondary)</span>
                  </a>
                )}
              </div>
            </div>

            {shareFeedback && (
              <div
                className={`rounded-xl px-3.5 py-2 text-xs border ${
                  shareFeedback.tone === 'error'
                    ? 'bg-[#A61C40]/25 border-[#D6A0A5]/45 text-[#FFF4EF]'
                    : shareFeedback.tone === 'success'
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                      : 'bg-[#51152E]/75 border-[#D6A0A5]/35 text-[#FFF4EF]'
                }`}
              >
                {shareFeedback.text}
              </div>
            )}
          </div>
        </motion.section>
      )}

      {/* Main Cinematic Royal Burgundy SOS Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Cinematic SOS Centerpiece & 30s Countdown Focus */}
        <section
          className={`lg:col-span-7 relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-[#4D1229]/92 via-[#2B0715]/96 to-[#1E040E]/98 backdrop-blur-2xl border transition-all ${
            isLive
              ? 'border-[#E8C18A]/65 shadow-[0_0_80px_rgba(214,160,165,0.3)]'
              : 'border-[#D6A0A5]/25 shadow-[0_20px_54px_rgba(14,2,7,0.68)]'
          }`}
        >
          <div
            aria-hidden="true"
            className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-[#D6A0A5]/14 blur-3xl pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 -right-20 w-64 h-64 rounded-full bg-[#E8C18A]/10 blur-3xl pointer-events-none"
          />

          {/* Minimal Top Status Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#D6A0A5]/20">
            <span className="text-xs font-medium text-[#D8BFC5]">
              {isCancelled
                ? 'Alert Cancelled'
                : isActive
                  ? `${effectiveCountdownTotal}-Second Guardian Escalation Timer`
                  : isEscalated
                    ? escalationStopped
                      ? 'Escalation Stopped (Answered)'
                      : 'Escalation Active (Primary → Secondary)'
                    : isResolved
                      ? 'Session Resolved'
                      : 'Standby · Ready'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold ${
                isCancelled
                  ? 'bg-[#3D0B20]/75 border-[#D6A0A5]/30 text-[#D8BFC5]'
                  : statusBadge.classes
              }`}
            >
              {isCancelled ? (
                <XCircle className="w-3.5 h-3.5 text-[#D6A0A5]" />
              ) : alertShareStatus === 'preparing' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : alertShareStatus === 'shared' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Share2 className="w-3.5 h-3.5 text-[#E8C18A]" />
              )}
              <span>{isCancelled ? 'Cancelled' : statusBadge.label}</span>
            </span>
          </div>

          {/* Centerpiece Area */}
          <div className="relative z-10 py-7 sm:py-9 flex flex-col items-center text-center">
            {sosState.status === 'idle' || isResolved || isCancelled ? (
              <>
                {isCancelled && (
                  <div className="w-full max-w-md mb-6 rounded-2xl bg-[#3D0B20]/75 border border-[#D6A0A5]/30 px-4 py-2.5 text-xs text-[#D8BFC5] flex items-center justify-center gap-2">
                    <XCircle className="w-4 h-4 text-[#E8C18A] shrink-0" />
                    <span>
                      SOS cancelled{sosState.cancelledAt ? ` at ${sosState.cancelledAt}` : ''}. No guardian calls triggered.
                    </span>
                  </div>
                )}

                {/* Large, Prominent Rose-Gold Glowing SOS Activation Button */}
                <div className="relative flex items-center justify-center my-2">
                  <span className="animate-sos-ripple absolute w-56 h-56 sm:w-60 sm:h-60 rounded-full bg-[#D6A0A5]/22 pointer-events-none" />
                  <span className="animate-sos-ripple-delayed absolute w-56 h-56 sm:w-60 sm:h-60 rounded-full bg-[#E8C18A]/18 pointer-events-none" />
                  <span
                    aria-hidden="true"
                    className="absolute w-52 h-52 sm:w-56 sm:h-56 rounded-full border border-[#E8C18A]/35 pointer-events-none"
                  />

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.035 }}
                    whileTap={{ scale: 0.94 }}
                    transition={{ duration: 0.16 }}
                    onClick={() => onStartSos(false)}
                    className="animate-sos-breathe relative z-10 w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-gradient-to-br from-[#A61C40] via-[#7A1431] to-[#3D0B20] text-[#FFF4EF] flex flex-col items-center justify-center gap-2 border-2 border-[#E8C18A]/75 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#E8C18A]/60 cursor-pointer"
                  >
                    <img
                      src={SAFEHER_LOGO_SRC}
                      alt=""
                      aria-hidden="true"
                      className="w-14 h-14 sm:w-16 sm:h-16 object-contain pointer-events-none drop-shadow-[0_4px_14px_rgba(232,193,138,0.45)]"
                    />
                    <span className="font-display text-3xl sm:text-4xl font-bold tracking-wider text-[#FFF4EF] leading-none">
                      SOS
                    </span>
                    <span className="text-[11px] font-medium tracking-wide text-[#E8C18A] uppercase">
                      Activate {effectiveCountdownTotal}s Alert
                    </span>
                  </motion.button>
                </div>

                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFF4EF] mt-6">
                  {isResolved ? 'Session Ended Safely' : `Tap to Start ${effectiveCountdownTotal}-Second SOS`}
                </h2>
                <p className="text-xs sm:text-sm text-[#D8BFC5] max-w-md mt-1.5">
                  Captures latest GPS and escalates strictly to Primary &amp; Secondary Guardians unless cancelled.
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => onStartSos(true)}
                    className="btn-burgundy-glass min-h-[46px] px-5 py-2.5 rounded-xl font-medium text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <VolumeX className="w-4 h-4 text-[#D6A0A5]" />
                    <span>Silent SOS</span>
                  </motion.button>

                  {primaryGuardian && primaryTelHref && (
                    <motion.a
                      whileTap={{ scale: 0.97 }}
                      href={primaryTelHref}
                      onClick={() => onGuardianDiallerOpened(primaryGuardian.id)}
                      className="btn-burgundy-glass min-h-[46px] px-5 py-2.5 rounded-xl border-[#E8C18A]/40 font-semibold text-sm text-[#E8C18A] flex items-center gap-2 whitespace-nowrap"
                    >
                      <PhoneCall className="w-4 h-4" />
                      <span>Call Primary ({primaryGuardian.name.split(' ')[0]})</span>
                    </motion.a>
                  )}
                </div>
              </>
            ) : sosState.acknowledgedBy ? (
              <div className="w-full max-w-md rounded-2xl bg-emerald-500/15 border border-emerald-400/35 p-5 space-y-3">
                <div className="flex items-center justify-center gap-2 text-emerald-300 font-semibold text-base">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Emergency Confirmed — Calling Stopped</span>
                </div>
                <p className="text-xs text-emerald-100/90">
                  {sosState.acknowledgedBy} answered or acknowledged the alert. All further guardian calling has been stopped.
                </p>
                <button
                  type="button"
                  onClick={onCancelOrResolveSos}
                  className="btn-burgundy-glass min-h-[42px] px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-4 h-4 text-[#E8C18A]" />
                  <span>End SOS</span>
                </button>
              </div>
            ) : isEscalated ? (
              <div className="w-full max-w-md space-y-4">
                <div className="w-20 h-20 mx-auto rounded-full bg-[#A61C40]/35 border border-[#E8C18A]/60 flex items-center justify-center shadow-[0_0_32px_rgba(214,160,165,0.3)]">
                  <AlertTriangle className="w-9 h-9 text-[#E8C18A]" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#FFF4EF]">
                  Guardian Escalation Active
                </h2>
                <p className="text-xs sm:text-sm text-[#D8BFC5]">
                  {effectiveAutoCallSupported
                    ? `Calling Primary Guardian (${callTimeoutSeconds}s timeout) with Secondary Guardian fallback and latest GPS sharing.`
                    : 'Use the Primary & Secondary Guardian dialler and GPS sharing controls above. Browsers require user tap to dial.'}
                </p>
                <button
                  type="button"
                  onClick={onCancelOrResolveSos}
                  className="btn-burgundy-glass min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <ShieldOff className="w-4 h-4 text-emerald-400" />
                  <span>I&apos;m Safe — End Escalation</span>
                </button>
              </div>
            ) : (
              /* Visual Focus: 30-Second Countdown Ring */
              <div className="w-full max-w-md flex flex-col items-center space-y-5">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#E8C18A]">
                  <span>{sosState.silentMode ? 'Silent SOS Active' : 'Smart SOS Active'}</span>
                  {sosState.activatedAt && (
                    <>
                      <span aria-hidden="true" className="text-[#D6A0A5]/50">·</span>
                      <span className="font-mono-tabular text-[#D8BFC5]">{sosState.activatedAt}</span>
                    </>
                  )}
                </div>

                <div className="relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center">
                  <span className="animate-sos-ripple absolute inset-2 rounded-full bg-[#D6A0A5]/15 pointer-events-none" />
                  <svg className="w-full h-full -rotate-90 drop-shadow-[0_0_24px_rgba(232,193,138,0.28)]" viewBox="0 0 168 168" aria-hidden="true">
                    <circle
                      cx="84"
                      cy="84"
                      r={ringRadius}
                      stroke="rgba(214, 160, 165, 0.2)"
                      strokeWidth="9"
                      fill="rgba(43, 7, 21, 0.55)"
                    />
                    <circle
                      cx="84"
                      cy="84"
                      r={ringRadius}
                      stroke="url(#sosCountdownGrad)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      fill="transparent"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                    />
                    <defs>
                      <linearGradient id="sosCountdownGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#D6A0A5" />
                        <stop offset="55%" stopColor="#E8C18A" />
                        <stop offset="100%" stopColor="#FFF4EF" />
                      </linearGradient>
                    </defs>
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono-tabular text-5xl sm:text-6xl font-bold text-[#FFF4EF] drop-shadow-[0_0_16px_rgba(232,193,138,0.45)] leading-none">
                      {String(sosState.ackSecondsLeft).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-semibold text-[#E8C18A] uppercase tracking-widest mt-1.5">
                      Seconds
                    </span>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-[#2B0715] overflow-hidden border border-[#D6A0A5]/25">
                  <div
                    className="h-full bg-gradient-to-r from-[#D6A0A5] via-[#E8C18A] to-[#FFF4EF] transition-all duration-500"
                    style={{ width: `${countdownRatio * 100}%` }}
                  />
                </div>

                <p className="text-xs text-[#D8BFC5]">
                  At 00s: shares latest GPS &amp; escalates to{' '}
                  <span className="text-[#FFF4EF] font-medium">
                    {primaryGuardian?.name ?? 'Primary'}
                  </span>
                  {secondaryGuardian ? (
                    <>
                      {' '}→{' '}
                      <span className="text-[#FFF4EF] font-medium">
                        {secondaryGuardian.name}
                      </span>{' '}
                      ({callTimeoutSeconds}s timeout)
                    </>
                  ) : null}
                  .
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={onCancelOrResolveSos}
                    className="btn-champagne min-h-[46px] px-6 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Cancel SOS</span>
                  </motion.button>

                  <button
                    type="button"
                    onClick={onFastForwardEscalation}
                    className="btn-burgundy-glass min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <FastForward className="w-3.5 h-3.5 text-[#E8C18A]" />
                    <span>Escalate Now</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Siren, Silent Mode & Secondary Fallback Timeout Control */}
          <div className="relative z-10 pt-5 border-t border-[#D6A0A5]/20 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onToggleSiren}
                className={`min-h-[46px] px-4 py-2.5 rounded-2xl border flex items-center justify-between text-sm font-medium transition-all cursor-pointer ${
                  sosState.sirenActive
                    ? 'bg-gradient-to-r from-[#A61C40] to-[#7A1431] border-[#E8C18A]/70 text-[#FFF4EF] shadow-[0_0_24px_rgba(214,160,165,0.4)]'
                    : 'glass-subpanel hover:border-[#E8C18A]/45 text-[#FFF4EF]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {sosState.sirenActive ? (
                    <Volume2 className="w-4.5 h-4.5 text-[#E8C18A]" />
                  ) : (
                    <VolumeX className="w-4.5 h-4.5 text-[#D6A0A5]" />
                  )}
                  <span>Emergency Siren Demo</span>
                </span>
                <span className="text-xs font-semibold text-[#E8C18A]">
                  {sosState.sirenActive ? 'Stop' : 'Play'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSilentMode}
                className={`min-h-[46px] px-4 py-2.5 rounded-2xl border flex items-center justify-between text-sm font-medium transition-all cursor-pointer ${
                  sosState.silentMode
                    ? 'bg-[#51152E] border-[#E8C18A]/60 text-[#FFF4EF]'
                    : 'glass-subpanel hover:border-[#E8C18A]/45 text-[#FFF4EF]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <VolumeX className="w-4.5 h-4.5 text-[#E8C18A]" />
                  <span>Silent SOS Mode</span>
                </span>
                <span className="text-xs font-semibold text-[#D6A0A5]">
                  {sosState.silentMode ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <div className="glass-subpanel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs text-[#D8BFC5]">
                <Clock className="w-4 h-4 text-[#E8C18A] shrink-0" />
                <span>Primary Call Timeout Before Secondary</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {CALL_TIMEOUT_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onUpdateCallTimeoutSeconds(sec)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono-tabular border transition-colors cursor-pointer ${
                      callTimeoutSeconds === sec
                        ? 'bg-[#E8C18A]/20 border-[#E8C18A]/70 text-[#FFF4EF] font-semibold'
                        : 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5] hover:text-[#FFF4EF]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Minimal GPS & Escalation Target Cards */}
        <div className="lg:col-span-5 space-y-5">
          <LocationPanel
            location={location}
            onRequestOrRefresh={onRefreshLocation}
            title="Live SOS Location"
            mapButtonLabel="View My Location"
          />

          <div className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#FFF4EF]">
                SOS Escalation Scope
              </h2>
              <span className="text-xs text-[#E8C18A] font-mono-tabular">
                {escalationTargets.length}/2 Active Targets
              </span>
            </div>

            <div className="divide-y divide-[#D6A0A5]/20">
              {guardians.map((g) => {
                const isPrimaryTarget = g.id === primaryGuardian?.id;
                const isSecondaryTarget = g.id === secondaryGuardian?.id;
                const isIncluded = isPrimaryTarget || isSecondaryTarget;
                return (
                  <div
                    key={g.id}
                    className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-[#FFF4EF] truncate">{g.name}</p>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${
                            isPrimaryTarget
                              ? 'bg-[#E8C18A]/18 border-[#E8C18A]/50 text-[#E8C18A]'
                              : isSecondaryTarget
                                ? 'bg-[#D6A0A5]/18 border-[#D6A0A5]/45 text-[#FFF4EF]'
                                : 'bg-[#2B0715]/60 border-[#D6A0A5]/20 text-[#D8BFC5]/75'
                          }`}
                        >
                          {isPrimaryTarget
                            ? '1st Call · Primary'
                            : isSecondaryTarget
                              ? '2nd Call · Secondary'
                              : 'Excluded'}
                        </span>
                      </div>
                      <p className="text-xs text-[#D8BFC5] truncate mt-0.5">
                        {isIncluded
                          ? g.alertStatus
                          : 'Not called or notified during SOS escalation'}
                      </p>
                    </div>

                    {isActive &&
                    isIncluded &&
                    g.ackStatus !== 'acknowledged' &&
                    !sosState.acknowledgedBy ? (
                      <button
                        type="button"
                        onClick={() => onSimulateGuardianAck(g.id)}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-medium text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span
                        className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                          !isIncluded
                            ? 'text-[#D8BFC5]/65'
                            : g.ackStatus === 'acknowledged'
                              ? 'text-emerald-300'
                              : g.ackStatus === 'escalated'
                                ? 'text-[#D6A0A5]'
                                : g.ackStatus === 'alert_sent'
                                  ? 'text-[#E8C18A]'
                                  : 'text-[#D8BFC5]'
                        }`}
                      >
                        {!isIncluded
                          ? 'Excluded'
                          : g.ackStatus === 'acknowledged'
                            ? 'Stopped'
                            : g.ackStatus === 'escalated'
                              ? 'Escalated'
                              : g.ackStatus === 'alert_sent'
                                ? 'Countdown'
                                : 'Standby'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Share Emergency Alert & GPS Card (Strictly Primary & Secondary Guardians Only) */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4.5 h-4.5 text-[#E8C18A]" />
            <h2 className="font-display text-lg font-bold text-[#FFF4EF]">
              Share Latest GPS with Primary &amp; Secondary Guardians
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold ${statusBadge.classes}`}
          >
            {alertShareStatus === 'preparing' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : alertShareStatus === 'shared' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Share2 className="w-3.5 h-3.5 text-[#E8C18A]" />
            )}
            <span>{statusBadge.label}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Alert Packet */}
          <div className="lg:col-span-7 glass-subpanel rounded-2xl p-4 sm:p-5 space-y-2.5 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E8C18A]">
                Latest GPS &amp; Alert Packet
              </span>
              {shareMapsUrl && (
                <a
                  href={shareMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6A0A5] hover:text-[#FFF4EF] underline underline-offset-2"
                >
                  <span>View My Location</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="flex flex-wrap gap-x-2">
              <span className="text-[#D8BFC5]">Alert:</span>
              <span className="text-[#FFF4EF] font-medium">
                {sosState.silentMode ? 'Silent SOS' : 'Emergency SOS'} · {userName}
              </span>
            </div>

            <div>
              <span className="text-[#D8BFC5]">Location:</span>{' '}
              {location.addressStatus === 'loading' ? (
                <span className="inline-flex items-center gap-1.5 text-[#D8BFC5]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E8C18A]" />
                  Resolving address...
                </span>
              ) : shareLocationEnabled && hasRealGps && location.address ? (
                <span className="text-[#FFF4EF] font-medium">{location.address}</span>
              ) : !shareLocationEnabled ? (
                <span className="text-[#E8C18A]">Withheld per Profile privacy setting</span>
              ) : location.error ? (
                <span className="text-[#E8C18A]">{location.error}</span>
              ) : (
                <span className="text-[#D8BFC5]">
                  {hasRealGps
                    ? location.addressError || 'Address unavailable'
                    : 'GPS permission not granted'}
                </span>
              )}
            </div>

            {shareLocationEnabled &&
              hasRealGps &&
              location.latitude !== null &&
              location.longitude !== null && (
                <div className="font-mono-tabular text-xs text-[#D8BFC5]">
                  Lat {location.latitude.toFixed(5)} · Lng {location.longitude.toFixed(5)}
                </div>
              )}

            {shareMapsUrl ? (
              <div className="pt-0.5 flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#E8C18A] shrink-0" />
                <a
                  href={shareMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono-tabular text-[#D6A0A5] hover:text-[#FFF4EF] underline underline-offset-2 break-all"
                >
                  {shareMapsUrl}
                </a>
              </div>
            ) : (
              location.error && (
                <button
                  type="button"
                  onClick={onRefreshLocation}
                  disabled={location.isLoading}
                  className="btn-burgundy-glass min-h-[36px] px-3 py-1.5 rounded-xl border-[#E8C18A]/40 text-xs font-semibold text-[#E8C18A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${location.isLoading ? 'animate-spin' : ''}`} />
                  <span>Retry GPS</span>
                </button>
              )
            )}

            {sosState.shareOutcome.status === 'shared' && (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3 py-2 text-xs text-emerald-100 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>
                  Shared at {sosState.shareOutcome.sharedAt}
                  {sosState.shareOutcome.detail ? ` — ${sosState.shareOutcome.detail}` : ''}
                </span>
              </div>
            )}

            {shareFeedback && (
              <div
                className={`rounded-xl px-3 py-2 text-xs border ${
                  shareFeedback.tone === 'error'
                    ? 'bg-[#A61C40]/25 border-[#D6A0A5]/45 text-[#FFF4EF]'
                    : shareFeedback.tone === 'success'
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                      : 'bg-[#51152E]/75 border-[#D6A0A5]/35 text-[#FFF4EF]'
                }`}
              >
                {shareFeedback.text}
              </div>
            )}
          </div>

          {/* Strictly Scoped Recipients & Real Share Actions */}
          <div className="lg:col-span-5 glass-subpanel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FFF4EF]">
                  <Users className="w-3.5 h-3.5 text-[#E8C18A]" />
                  <span>Escalation Targets ({escalationTargets.length})</span>
                </div>
                <button
                  type="button"
                  onClick={onNavigateToGuardians}
                  className="text-[11px] font-medium text-[#E8C18A] hover:text-[#FFF4EF] underline underline-offset-2 cursor-pointer"
                >
                  Manage Circle
                </button>
              </div>

              {escalationTargets.length === 0 ? (
                <p className="text-xs text-[#D8BFC5] py-2">
                  No Primary or Secondary Guardians configured.
                </p>
              ) : (
                <div className="space-y-2">
                  {escalationTargets.map((g) => (
                    <div
                      key={g.id}
                      className="px-3 py-2.5 rounded-xl bg-[#51152E] border border-[#E8C18A]/45 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-medium text-[#FFF4EF] truncate">{g.name}</p>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#3D0B20] border border-[#D6A0A5]/25 text-[#E8C18A] shrink-0">
                            {g.tier}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono-tabular text-[#D8BFC5] truncate mt-0.5">
                          {g.phone}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] shrink-0 ${
                          g.smsConsent ? 'text-emerald-300' : 'text-[#E8C18A]'
                        }`}
                      >
                        {g.smsConsent ? 'SMS Consent' : 'No SMS Consent'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {excludedGuardians.length > 0 && (
                <p className="text-[11px] text-[#D8BFC5]/80">
                  Other contacts ({excludedGuardians.map((g) => g.name).join(', ')}) are excluded and will not be called or notified.
                </p>
              )}

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#D8BFC5] truncate">{smsModeSummary.label}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#D6A0A5]/20">
              <button
                type="button"
                onClick={() => void handleShareAlert()}
                disabled={isPreparing || isSharing || escalationTargets.length === 0}
                className="btn-champagne w-full min-h-[44px] px-4 py-2.5 rounded-xl disabled:opacity-45 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSharing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                <span>{isPreparing ? 'Preparing GPS...' : 'Share Latest GPS Location'}</span>
              </button>

              {smsHref && (
                <a
                  href={smsHref}
                  onClick={() =>
                    setShareFeedback({
                      tone: 'info',
                      text: `Opened SMS app for ${escalationTargets.map((g) => g.name).join(' & ')} — confirm send inside your messaging app.`,
                    })
                  }
                  className="btn-burgundy-glass w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#E8C18A]" />
                  <span>Open SMS App ({escalationTargets.length} Guardians)</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Honest Activity Log & Disclosure */}
      <section className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#FFF4EF]">
            Activity Log
          </h2>
          <span className="text-xs text-[#D8BFC5]">
            Actual Platform &amp; Backend Events · Successful calls are never simulated
          </span>
        </div>

        {alertLogs.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#D8BFC5] py-2">
            No alerts triggered yet.
          </p>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {alertLogs.map((log) => (
              <div
                key={log.id}
                className="glass-subpanel rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[#E8C18A] font-medium">
                    <span>{log.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span>To: {log.recipient}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded border ${
                        log.simulated
                          ? 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5]'
                          : 'bg-[#D6A0A5]/18 border-[#D6A0A5]/35 text-[#FFF4EF]'
                      }`}
                    >
                      {log.simulated ? 'Simulated Locally' : 'Platform / Backend Event'}
                    </span>
                  </div>
                  <p className="text-[#FFF4EF]/90">{log.message}</p>
                  {log.mapsUrl && (
                    <a
                      href={log.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#D6A0A5] hover:text-[#FFF4EF] underline underline-offset-2 font-medium"
                    >
                      <span>Open in Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <span className="font-mono-tabular text-[#D8BFC5] shrink-0">{log.timestamp}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
