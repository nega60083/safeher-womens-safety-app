import {
  GuardianCallStatus,
  GuardianContact,
} from '../types/safety';

export interface EscalationGuardianPair {
  primary: GuardianContact | null;
  secondary: GuardianContact | null;
  excluded: GuardianContact[];
}

export interface CallingPlatformInfo {
  platform: 'android_native' | 'web_browser';
  isAndroidDevice: boolean;
  hasNativeBridge: boolean;
  hasCallPermission: boolean;
  autoCallingSupported: boolean;
  reason: string;
}

export interface AndroidCallBridgeRequest {
  sessionId: string;
  guardianId: string;
  role: 'primary' | 'secondary';
  phone: string;
  timeoutSeconds: number;
}

export interface AndroidCallBridgeResult {
  started: boolean;
  status: GuardianCallStatus;
  reason: string;
}

export interface AndroidCallBridgeEventDetail {
  sessionId?: string;
  guardianId: string;
  status: GuardianCallStatus;
  detail?: string;
}

export interface SafeHerAndroidCallBridge {
  isSupported?: () => boolean;
  hasCallPermission?: () => Promise<boolean> | boolean;
  placeCall: (
    params: AndroidCallBridgeRequest
  ) => Promise<AndroidCallBridgeResult> | AndroidCallBridgeResult;
  cancelCall?: (sessionId: string, guardianId: string) => Promise<void> | void;
  shareLocationSms?: (params: {
    phones: string[];
    message: string;
  }) => Promise<{ sent: boolean; reason: string }> | { sent: boolean; reason: string };
}

declare global {
  interface Window {
    SafeHerAndroidCallBridge?: SafeHerAndroidCallBridge;
  }
}

const DISALLOWED_EMERGENCY_NUMBERS = new Set([
  '112',
  '911',
  '999',
  '100',
  '101',
  '102',
  '108',
  '181',
  '1091',
  '1098',
]);

export interface PhoneValidationResult {
  valid: boolean;
  normalized: string;
  error: string | null;
}

export function validateGuardianPhone(rawPhone: string): PhoneValidationResult {
  const trimmed = rawPhone.trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      error: 'Please enter a guardian phone number.',
    };
  }

  if (!/^[+\d\s()-]+$/.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Use only digits, spaces, hyphens, parentheses, and an optional leading +.',
    };
  }

  const plusCount = (trimmed.match(/\+/g) || []).length;
  if (plusCount > 1 || (plusCount === 1 && !trimmed.startsWith('+'))) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Place the + sign only at the start of the country code.',
    };
  }

  const digitsOnly = trimmed.replace(/\D/g, '');
  if (DISALLOWED_EMERGENCY_NUMBERS.has(digitsOnly)) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Emergency helpline shortcodes (such as 112) cannot be saved as a guardian.',
    };
  }

  if (digitsOnly.length < 10) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Enter a valid mobile number with at least 10 digits.',
    };
  }

  if (digitsOnly.length > 15) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Phone number cannot exceed 15 digits.',
    };
  }

  return {
    valid: true,
    normalized: trimmed,
    error: null,
  };
}

export function sanitizeCallablePhone(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length < 10 || DISALLOWED_EMERGENCY_NUMBERS.has(digitsOnly)) return null;
  return cleaned;
}

export function sanitizeTelHref(phone: string): string | null {
  const cleaned = sanitizeCallablePhone(phone);
  return cleaned ? `tel:${cleaned}` : null;
}

/**
 * Strictly selects ONLY the Primary Guardian and Secondary Guardian
 * for SOS emergency escalation. Other contacts are excluded and never
 * called or notified during SOS escalation.
 */
export function resolveEscalationGuardians(
  guardians: GuardianContact[]
): EscalationGuardianPair {
  const primary = guardians.find((g) => g.tier === 'Primary') ?? null;
  const secondary =
    guardians.find((g) => g.id !== primary?.id && g.tier === 'Secondary') ?? null;
  const targetIds = new Set(
    [primary?.id, secondary?.id].filter((id): id is string => Boolean(id))
  );
  const excluded = guardians.filter((g) => !targetIds.has(g.id));

  return { primary, secondary, excluded };
}

/**
 * Detects whether automatic background phone calling is supported on the
 * current runtime platform.
 *
 * Web browsers (desktop and mobile Chrome/Safari/WebView without a native
 * Android telephony interface) cannot automatically place phone calls
 * without user interaction or inspect live call answer state.
 */
export async function detectCallingPlatform(): Promise<CallingPlatformInfo> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      platform: 'web_browser',
      isAndroidDevice: false,
      hasNativeBridge: false,
      hasCallPermission: false,
      autoCallingSupported: false,
      reason:
        'Automatic guardian calling is only supported inside the native Android app with CALL_PHONE permission.',
    };
  }

  const ua = navigator.userAgent || '';
  const isAndroidDevice = /android/i.test(ua);
  const bridge = window.SafeHerAndroidCallBridge;
  const hasNativeBridge = Boolean(
    bridge &&
      typeof bridge.placeCall === 'function' &&
      (typeof bridge.isSupported !== 'function' || bridge.isSupported())
  );

  if (!hasNativeBridge || !bridge) {
    return {
      platform: 'web_browser',
      isAndroidDevice,
      hasNativeBridge: false,
      hasCallPermission: false,
      autoCallingSupported: false,
      reason: isAndroidDevice
        ? 'Running in an Android web browser without native CALL_PHONE access. Browsers require user interaction to open the phone dialler and cannot detect if a call is answered.'
        : 'Running in a web browser. Automatic hands-free calling is supported only on the native Android app; browsers require user tap to open the phone dialler.',
    };
  }

  let hasCallPermission = true;
  if (typeof bridge.hasCallPermission === 'function') {
    try {
      hasCallPermission = Boolean(await bridge.hasCallPermission());
    } catch {
      hasCallPermission = false;
    }
  }

  if (!hasCallPermission) {
    return {
      platform: 'android_native',
      isAndroidDevice: true,
      hasNativeBridge: true,
      hasCallPermission: false,
      autoCallingSupported: false,
      reason:
        'Android phone call permission (CALL_PHONE / READ_PHONE_STATE) has not been granted. Tap below to open your device dialler manually.',
    };
  }

  return {
    platform: 'android_native',
    isAndroidDevice: true,
    hasNativeBridge: true,
    hasCallPermission: true,
    autoCallingSupported: true,
    reason:
      'Android native telephony bridge ready with call permission granted.',
  };
}

export function getCallStatusMeta(status: GuardianCallStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'dialing':
      return {
        label: 'Call initiated',
        classes: 'bg-[#E8C18A]/18 border-[#E8C18A]/55 text-[#E8C18A]',
      };
    case 'ringing':
      return {
        label: 'Ringing',
        classes: 'bg-[#E8C18A]/22 border-[#E8C18A]/65 text-[#FFF4EF]',
      };
    case 'answered':
      return {
        label: 'Answered',
        classes: 'bg-emerald-500/18 border-emerald-400/50 text-emerald-200',
      };
    case 'no_answer':
      return {
        label: 'Missed',
        classes: 'bg-[#A61C40]/30 border-[#D6A0A5]/45 text-[#FFF4EF]',
      };
    case 'busy_or_failed':
      return {
        label: 'Failed',
        classes: 'bg-[#A61C40]/35 border-[#D6A0A5]/50 text-[#FFF4EF]',
      };
    case 'dialler_opened':
      return {
        label: 'Call initiated (Dialler Opened)',
        classes: 'bg-[#D6A0A5]/20 border-[#D6A0A5]/50 text-[#FFF4EF]',
      };
    case 'unsupported_browser':
      return {
        label: 'Manual Dialler Only (Browser)',
        classes: 'bg-[#3D0B20]/90 border-[#E8C18A]/40 text-[#E8C18A]',
      };
    case 'stopped':
      return {
        label: 'Emergency acknowledged · Stopped',
        classes: 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200',
      };
    case 'queued':
      return {
        label: 'Standby · Fallback Next',
        classes: 'bg-[#51152E]/80 border-[#D6A0A5]/35 text-[#D8BFC5]',
      };
    case 'not_configured':
      return {
        label: 'Not Configured',
        classes: 'bg-[#3D0B20]/70 border-[#D6A0A5]/30 text-[#D8BFC5]',
      };
    default:
      return {
        label: 'Standby',
        classes: 'bg-[#51152E]/65 border-[#D6A0A5]/30 text-[#D8BFC5]',
      };
  }
}
