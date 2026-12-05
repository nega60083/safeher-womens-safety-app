import {
  CheckInHistoryEntry,
  GuardianContact,
  SafetyPreferences,
  UserProfile,
} from '../types/safety';

const STORAGE_KEYS = {
  PROFILE: 'safeher_profile_v1',
  PREFERENCES: 'safeher_preferences_v1',
  GUARDIANS: 'safeher_guardians_v1',
  CHECKIN_HISTORY: 'safeher_checkin_history_v1',
} as const;

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Ananya Rao',
  phone: '+91 98450 11223 (Demo)',
  email: '',
  bloodGroup: 'O+',
  homeArea: 'Indiranagar 100ft Road (Sample District)',
  medicalNotes: 'No known allergies · Wearing spectacles',
  safetyPhrase: 'Lavender Sky',
  photoDataUrl: null,
};

export const DEFAULT_PREFERENCES: SafetyPreferences = {
  sosCountdownSeconds: 30,
  checkinGraceSeconds: 30,
  guardianCallTimeoutSeconds: 20,
  defaultSilentSos: false,
  autoSirenOnEscalation: true,
  shareLiveCoordinatesInSos: true,
  checkinReminderLeadMinutes: 1,
  arrivalReminderSoundEnabled: true,
  browserNotificationsEnabled: true,
  autoEscalateMissedCheckIn: true,
  autoArrivalReminderEnabled: true,
  autoRefreshGpsOnEmergency: true,
  localPersistenceEnabled: true,
};

export const DEFAULT_GUARDIANS: GuardianContact[] = [
  {
    id: 'g-1',
    name: 'Meera Rao (Amma)',
    relationship: 'Mother',
    phone: '+91 98450 44556',
    tier: 'Primary',
    available: true,
    alertStatus: 'Ready for instant alert',
    ackStatus: 'standby',
    lastUpdated: 'Ready',
    smsConsent: false,
    isDemo: true,
  },
  {
    id: 'g-2',
    name: 'Kavya Sharma',
    relationship: 'Roommate',
    phone: '+91 99002 33441',
    tier: 'Secondary',
    available: true,
    alertStatus: 'Escalation backup ready',
    ackStatus: 'standby',
    lastUpdated: 'Ready',
    smsConsent: false,
    isDemo: true,
  },
  {
    id: 'g-3',
    name: 'Priya Nair',
    relationship: 'Best Friend',
    phone: '+91 98801 77889',
    tier: 'Secondary',
    available: true,
    alertStatus: 'Trusted circle contact (not called in SOS)',
    ackStatus: 'standby',
    lastUpdated: 'Ready',
    smsConsent: false,
    isDemo: true,
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function clampChoice(value: unknown, allowed: number[], fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  const rounded = Math.round(num);
  return allowed.includes(rounded) ? rounded : fallback;
}

export function loadProfile(): UserProfile {
  const stored = safeRead<Partial<UserProfile>>(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE);
  return {
    ...DEFAULT_PROFILE,
    ...stored,
    email: typeof stored?.email === 'string' ? stored.email : '',
    photoDataUrl:
      typeof stored?.photoDataUrl === 'string' && stored.photoDataUrl.startsWith('data:image/')
        ? stored.photoDataUrl
        : null,
  };
}

export function saveProfile(profile: UserProfile): void {
  safeWrite(STORAGE_KEYS.PROFILE, profile);
}

export function loadPreferences(): SafetyPreferences {
  const stored = safeRead<Partial<SafetyPreferences>>(
    STORAGE_KEYS.PREFERENCES,
    DEFAULT_PREFERENCES
  );
  const sosCountdownSeconds = clampChoice(
    stored?.sosCountdownSeconds,
    [15, 30, 45, 60],
    DEFAULT_PREFERENCES.sosCountdownSeconds
  );
  const checkinGraceSeconds = clampChoice(
    stored?.checkinGraceSeconds,
    [15, 30, 45, 60],
    DEFAULT_PREFERENCES.checkinGraceSeconds
  );
  const guardianCallTimeoutSeconds = clampChoice(
    stored?.guardianCallTimeoutSeconds,
    [10, 15, 20, 30, 45],
    DEFAULT_PREFERENCES.guardianCallTimeoutSeconds
  );
  const checkinReminderLeadMinutes = clampChoice(
    stored?.checkinReminderLeadMinutes,
    [1, 2, 5],
    DEFAULT_PREFERENCES.checkinReminderLeadMinutes
  );

  return {
    ...DEFAULT_PREFERENCES,
    ...stored,
    sosCountdownSeconds,
    checkinGraceSeconds,
    guardianCallTimeoutSeconds,
    checkinReminderLeadMinutes,
    arrivalReminderSoundEnabled: stored?.arrivalReminderSoundEnabled !== false,
    browserNotificationsEnabled: stored?.browserNotificationsEnabled !== false,
    autoEscalateMissedCheckIn: stored?.autoEscalateMissedCheckIn !== false,
    autoArrivalReminderEnabled: stored?.autoArrivalReminderEnabled !== false,
    autoRefreshGpsOnEmergency: stored?.autoRefreshGpsOnEmergency !== false,
    localPersistenceEnabled: stored?.localPersistenceEnabled !== false,
  };
}

export function savePreferences(prefs: SafetyPreferences): void {
  safeWrite(STORAGE_KEYS.PREFERENCES, prefs);
}

export function loadGuardians(): GuardianContact[] {
  const list = safeRead<GuardianContact[]>(STORAGE_KEYS.GUARDIANS, DEFAULT_GUARDIANS);
  return list.map((g) => ({
    ...g,
    phone: typeof g.phone === 'string' ? g.phone.replace(/\s*\(Demo\)\s*$/i, '').trim() : '',
    available: g.available !== false,
    smsConsent: Boolean(g.smsConsent),
  }));
}

export function saveGuardians(guardians: GuardianContact[]): void {
  safeWrite(STORAGE_KEYS.GUARDIANS, guardians);
}

export function loadCheckInHistory(): CheckInHistoryEntry[] {
  const list = safeRead<CheckInHistoryEntry[]>(STORAGE_KEYS.CHECKIN_HISTORY, []);
  return Array.isArray(list) ? list : [];
}

export function saveCheckInHistory(entries: CheckInHistoryEntry[]): void {
  safeWrite(STORAGE_KEYS.CHECKIN_HISTORY, entries.slice(0, 25));
}

export function clearLocalSafetyStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.PROFILE);
    window.localStorage.removeItem(STORAGE_KEYS.PREFERENCES);
    window.localStorage.removeItem(STORAGE_KEYS.GUARDIANS);
    window.localStorage.removeItem(STORAGE_KEYS.CHECKIN_HISTORY);
  } catch {
    // Ignore storage removal errors gracefully
  }
}

export function resetAllDemoData(): {
  profile: UserProfile;
  preferences: SafetyPreferences;
  guardians: GuardianContact[];
} {
  saveProfile(DEFAULT_PROFILE);
  savePreferences(DEFAULT_PREFERENCES);
  saveGuardians(DEFAULT_GUARDIANS);
  saveCheckInHistory([]);
  return {
    profile: DEFAULT_PROFILE,
    preferences: DEFAULT_PREFERENCES,
    guardians: DEFAULT_GUARDIANS,
  };
}
