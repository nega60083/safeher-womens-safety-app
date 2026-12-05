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
  available?: boolean;
  alertStatus: string;
  ackStatus: ContactAckStatus;
  lastUpdated: string;
  smsConsent: boolean;
  isDemo?: boolean;
}

export interface AlertLogEntry {
  id: string;
  timestamp: string;
  channel:
    | 'Simulated SMS'
    | 'Simulated Push'
    | 'System Demo'
    | 'System Event'
    | 'Backend SMS'
    | 'Android Call'
    | 'Guardian Dialler';
  recipient: string;
  message: string;
  mapsUrl?: string | null;
  simulated: boolean;
}

export type SmsDeliveryStatus = 'Pending' | 'Submitted' | 'Delivered' | 'Failed';

export type SmsDispatchMode =
  | 'unconfigured'
  | 'test_mode'
  | 'live_disabled'
  | 'live';

export interface SmsConfigSummary {
  provider: 'msg91';
  configured: boolean;
  mode: SmsDispatchMode;
  testMode: boolean;
  hasVerifiedTestNumber: boolean;
  maskedTestNumber: string | null;
  liveSendEnabled: boolean;
  webhookSecretConfigured: boolean;
  missingRequirements: string[];
}

export interface SmsRecipientStatusRecord {
  guardianId: string;
  guardianName: string;
  relationship: string;
  tier: 'Primary' | 'Secondary';
  phoneMasked: string;
  consentGranted: boolean;
  status: SmsDeliveryStatus;
  targetMode: 'test_number' | 'live' | 'blocked';
  providerRequestId: string | null;
  reason: string;
  updatedAt: string;
}

export interface SmsDispatchRecord {
  dispatchId: string;
  idempotencyKey: string;
  sosSessionId: string;
  provider: 'msg91';
  mode: SmsDispatchMode;
  createdAt: string;
  updatedAt: string;
  smsPreview: string;
  mapsUrl: string | null;
  recipients: SmsRecipientStatusRecord[];
  duplicate?: boolean;
}

export type SosShareStatus = 'preparing' | 'ready_to_share' | 'shared';

export interface SosShareOutcome {
  status: 'none' | 'shared';
  method: 'web_share' | 'clipboard' | null;
  sharedAt: string | null;
  recipientNames: string[];
  detail: string | null;
}

export type GuardianCallStatus =
  | 'idle'
  | 'queued'
  | 'dialing'
  | 'ringing'
  | 'answered'
  | 'no_answer'
  | 'busy_or_failed'
  | 'dialler_opened'
  | 'unsupported_browser'
  | 'stopped'
  | 'not_configured';

export interface GuardianCallAttemptState {
  guardianId: string;
  guardianName: string;
  relationship: string;
  phone: string;
  role: 'primary' | 'secondary';
  status: GuardianCallStatus;
  detail: string;
  startedAt: string | null;
  updatedAt: string | null;
}

export interface EscalationCallSession {
  sessionId: string;
  platform: 'android_native' | 'web_browser';
  autoCallingSupported: boolean;
  platformReason: string;
  phase:
    | 'idle'
    | 'calling_primary'
    | 'calling_secondary'
    | 'stopped_answered'
    | 'browser_manual_only'
    | 'completed_unanswered'
    | 'cancelled';
  timeoutSeconds: number;
  primaryRemainingTimeoutSeconds: number | null;
  primary: GuardianCallAttemptState | null;
  secondary: GuardianCallAttemptState | null;
  excludedContactNames: string[];
  stoppedByGuardianName: string | null;
  gpsSharedAt: string | null;
  gpsShareSummary: string | null;
}

export interface SosState {
  sessionId: string | null;
  status: 'idle' | 'active' | 'escalated' | 'cancelled' | 'resolved';
  ackSecondsLeft: number;
  silentMode: boolean;
  sirenActive: boolean;
  activatedAt: string | null;
  cancelledAt: string | null;
  acknowledgedBy: string | null;
  shareOutcome: SosShareOutcome;
}

export interface CheckInLocationSnapshot {
  latitude: number;
  longitude: number;
  address: string | null;
  capturedAt: string;
}

export interface DestinationPlaceSelection {
  placeId?: string;
  name: string;
  address: string | null;
  typeLabel?: string | null;
  latitude: number | null;
  longitude: number | null;
  googleMapsUri: string | null;
  source: 'google_places' | 'manual';
}

export interface CheckInSession {
  id: string | null;
  active: boolean;
  destination: string;
  destinationPlace: DestinationPlaceSelection | null;
  transportMode: 'Walking' | 'Rideshare' | 'Public Transit' | 'Cab';
  totalSeconds: number;
  remainingSeconds: number;
  responseSecondsLeft: number;
  reminderTriggered: boolean;
  reminderAtLabel: string | null;
  extendedMinutesTotal: number;
  guardianIds: string[];
  excludedGuardianNames: string[];
  status:
    | 'idle'
    | 'in_progress'
    | 'awaiting_response'
    | 'safe'
    | 'missed'
    | 'cancelled';
  startedAt: string | null;
  expectedArrivalAt: string | null;
  startLocation: CheckInLocationSnapshot | null;
  alertDeliveryMode: 'none' | 'backend_sms' | 'local_simulated';
  smsDispatch: SmsDispatchRecord | null;
  smsDispatchError: string | null;
}

export interface CheckInHistoryEntry {
  id: string;
  destination: string;
  destinationAddress: string | null;
  transportMode: CheckInSession['transportMode'];
  startedAt: string;
  expectedArrivalAt: string;
  endedAt: string;
  outcome: 'safe' | 'cancelled' | 'missed_escalated';
  extendedMinutes: number;
  alertDeliveryMode: 'none' | 'backend_sms' | 'local_simulated';
  notifiedGuardianNames: string[];
  gpsSummary: string | null;
  mapsUrl: string | null;
}

export type SafeZoneCategory = 'all' | 'police' | 'hospital' | 'pharmacy' | 'haven';

export interface SafeZonePlace {
  id: string;
  name: string;
  category: Exclude<SafeZoneCategory, 'all'>;
  primaryTypeLabel: string | null;
  address: string | null;
  phone: string | null;
  hours: string | null;
  openNow: boolean | null;
  distanceMeters: number | null;
  durationText: string | null;
  latitude: number | null;
  longitude: number | null;
  googleMapsUri: string | null;
  directionsUri: string | null;
  source: 'google_places' | 'openstreetmap';
}

export interface SafeZoneRouteStep {
  instruction: string;
  distanceText: string | null;
}

export interface SafeZoneRouteInfo {
  placeId: string;
  provider: 'google_routes' | 'osrm';
  travelMode: 'WALKING' | 'DRIVING';
  distanceMeters: number;
  durationText: string;
  path: Array<{ lat: number; lng: number }>;
  steps: SafeZoneRouteStep[];
}

export type LocationPermissionState = 'prompt' | 'granted' | 'denied' | 'unavailable';

export interface LocationState {
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  address: string | null;
  fullAddress: string | null;
  addressStatus: 'idle' | 'loading' | 'ready' | 'error';
  addressError: string | null;
  isLoading: boolean;
  error: string | null;
  errorCode: 'denied' | 'unavailable' | 'timeout' | 'unsupported' | null;
  permission: LocationPermissionState;
  lastUpdated: string | null;
}

export interface UserProfile {
  name: string;
  phone: string;
  email?: string;
  bloodGroup: string;
  homeArea: string;
  medicalNotes: string;
  safetyPhrase: string;
  photoDataUrl?: string | null;
}

export interface SafetyPreferences {
  sosCountdownSeconds: number;
  checkinGraceSeconds: number;
  guardianCallTimeoutSeconds: number;
  defaultSilentSos: boolean;
  autoSirenOnEscalation: boolean;
  shareLiveCoordinatesInSos: boolean;
  checkinReminderLeadMinutes: number;
  arrivalReminderSoundEnabled: boolean;
  browserNotificationsEnabled: boolean;
  autoEscalateMissedCheckIn: boolean;
  autoArrivalReminderEnabled: boolean;
  autoRefreshGpsOnEmergency: boolean;
  localPersistenceEnabled: boolean;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  source?: 'ai' | 'builtin';
  urgency?: 'calm' | 'caution' | 'urgent';
  steps?: string[];
  recommendedAction?: 'none' | 'sos' | 'checkin' | 'safezone' | 'guardians';
  suggestedPlaces?: SafeZonePlace[];
  notice?: string;
  isError?: boolean;
}
