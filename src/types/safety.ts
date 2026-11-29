export type ScreenId =
  | 'home'
  | 'sos'
  | 'checkin'
  | 'safezone'
  | 'guardians'
  | 'assistant'
  | 'profile';

export type MascotMood = 'waving' | 'walking' | 'happy' | 'concerned';

export type ContactAckStatus =
  | 'standby'
  | 'alert_sent'
  | 'acknowledged'
  | 'escalated';

export interface GuardianContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  tier: 'Primary' | 'Secondary';
  alertStatus: string;
  ackStatus: ContactAckStatus;
  lastUpdated: string;
  isDemo?: boolean;
}

export interface AlertLogEntry {
  id: string;
  timestamp: string;
  channel: 'Simulated SMS' | 'Simulated Call' | 'Simulated Push' | 'System Demo';
  recipient: string;
  message: string;
  simulated: true;
}

export interface SosState {
  status: 'idle' | 'arming' | 'active' | 'escalated' | 'resolved';
  armingSecondsLeft: number;
  ackSecondsLeft: number;
  silentMode: boolean;
  sirenActive: boolean;
  activatedAt: string | null;
  acknowledgedBy: string | null;
}

export interface CheckInSession {
  active: boolean;
  destination: string;
  transportMode: 'Walking' | 'Rideshare' | 'Public Transit' | 'Cab';
  totalSeconds: number;
  remainingSeconds: number;
  guardianIds: string[];
  status: 'idle' | 'in_progress' | 'safe' | 'missed';
  startedAt: string | null;
}

export type SafeZoneCategory = 'all' | 'police' | 'hospital' | 'pharmacy' | 'haven';

export interface SafeZonePlace {
  id: string;
  name: string;
  category: Exclude<SafeZoneCategory, 'all'>;
  address: string;
  hours: string;
  phone: string;
  distanceMeters: number;
  walkMinutes: number;
  mapX: number; // 0-100 SVG coordinate
  mapY: number; // 0-100 SVG coordinate
  latOffset: number;
  lngOffset: number;
  features: string[];
  isSample: true;
}

export type LocationPermissionState = 'prompt' | 'granted' | 'denied' | 'unavailable';

export interface LocationState {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  label: string;
  isSampleFallback: boolean;
  permission: LocationPermissionState;
  lastUpdated: string;
}

export interface UserProfile {
  name: string;
  phone: string;
  bloodGroup: string;
  homeArea: string;
  medicalNotes: string;
  safetyPhrase: string;
}

export interface SafetyPreferences {
  defaultSilentSos: boolean;
  autoSirenOnEscalation: boolean;
  shareLiveCoordinatesInSos: boolean;
  checkinGraceSeconds: number;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  urgency?: 'calm' | 'caution' | 'urgent';
  steps?: string[];
  recommendedAction?: 'none' | 'sos' | 'checkin' | 'safezone' | 'guardians';
  isError?: boolean;
}
