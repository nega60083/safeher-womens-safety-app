import { GuardianContact, SafetyPreferences, UserProfile } from '../types/safety';

const STORAGE_KEYS = {
  PROFILE: 'safeher_profile_v1',
  PREFERENCES: 'safeher_preferences_v1',
  GUARDIANS: 'safeher_guardians_v1',
} as const;

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Ananya Rao',
  phone: '+91 98450 11223 (Demo)',
  bloodGroup: 'O+',
  homeArea: 'Indiranagar 100ft Road (Sample District)',
  medicalNotes: 'No known allergies · Wearing spectacles',
  safetyPhrase: 'Lavender Sky',
};

export const DEFAULT_PREFERENCES: SafetyPreferences = {
  defaultSilentSos: false,
  autoSirenOnEscalation: true,
  shareLiveCoordinatesInSos: true,
  checkinGraceSeconds: 30,
};

export const DEFAULT_GUARDIANS: GuardianContact[] = [
  {
    id: 'g-1',
    name: 'Meera Rao (Amma)',
    relationship: 'Mother',
    phone: '+91 98450 44556 (Demo)',
    tier: 'Primary',
    alertStatus: 'Ready for instant alert',
    ackStatus: 'standby',
    lastUpdated: 'Ready',
    isDemo: true,
  },
  {
    id: 'g-2',
    name: 'Priya Nair',
    relationship: 'Best Friend',
    phone: '+91 98801 77889 (Demo)',
    tier: 'Primary',
    alertStatus: 'Ready for instant alert',
    ackStatus: 'standby',
    lastUpdated: 'Ready',
    isDemo: true,
  },
  {
    id: 'g-3',
    name: 'Kavya Sharma',
    relationship: 'Roommate',
    phone: '+91 99002 33441 (Demo)',
    tier: 'Secondary',
    alertStatus: 'Escalation backup ready',
    ackStatus: 'standby',
    lastUpdated: 'Ready',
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

export function loadProfile(): UserProfile {
  return safeRead<UserProfile>(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE);
}

export function saveProfile(profile: UserProfile): void {
  safeWrite(STORAGE_KEYS.PROFILE, profile);
}

export function loadPreferences(): SafetyPreferences {
  return safeRead<SafetyPreferences>(STORAGE_KEYS.PREFERENCES, DEFAULT_PREFERENCES);
}

export function savePreferences(prefs: SafetyPreferences): void {
  safeWrite(STORAGE_KEYS.PREFERENCES, prefs);
}

export function loadGuardians(): GuardianContact[] {
  return safeRead<GuardianContact[]>(STORAGE_KEYS.GUARDIANS, DEFAULT_GUARDIANS);
}

export function saveGuardians(guardians: GuardianContact[]): void {
  safeWrite(STORAGE_KEYS.GUARDIANS, guardians);
}

export function resetAllDemoData(): {
  profile: UserProfile;
  preferences: SafetyPreferences;
  guardians: GuardianContact[];
} {
  saveProfile(DEFAULT_PROFILE);
  savePreferences(DEFAULT_PREFERENCES);
  saveGuardians(DEFAULT_GUARDIANS);
  return {
    profile: DEFAULT_PROFILE,
    preferences: DEFAULT_PREFERENCES,
    guardians: DEFAULT_GUARDIANS,
  };
}
