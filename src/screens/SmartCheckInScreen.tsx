import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  FastForward,
  History,
  MapPin,
  Navigation,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { Mascot } from '../components/Mascot';
import { LocationPanel, buildGoogleMapsUrl } from '../components/LocationPanel';
import { resolveEscalationGuardians, sanitizeCallablePhone } from '../utils/guardianCalling';
import {
  CheckInHistoryEntry,
  CheckInSession,
  DestinationPlaceSelection,
  GuardianContact,
  LocationState,
  MascotMood,
} from '../types/safety';

interface SmartCheckInScreenProps {
  checkIn: CheckInSession;
  checkInHistory: CheckInHistoryEntry[];
  guardians: GuardianContact[];
  location: LocationState;
  shareLiveCoordinates: boolean;
  isRefreshingSmsStatus: boolean;
  onRefreshLocation: () => void;
  onStartCheckIn: (
    destination: string,
    mode: CheckInSession['transportMode'],
    minutes: number,
    destinationPlace: DestinationPlaceSelection | null
  ) => void;
  onStartSecondsDemo: (
    destination: string,
    mode: CheckInSession['transportMode'],
    seconds: number,
    destinationPlace: DestinationPlaceSelection | null
  ) => void;
  onExtendCheckIn: (minutes: number) => void;
  onCancelCheckIn: () => void;
  onMarkSafe: () => void;
  onTriggerResponseCountdown: () => void;
  onSimulateMissed: () => void;
  onRefreshSmsStatus: () => void;
  onClearHistory: () => void;
  onResetCheckIn: () => void;
  onEscalateToSos: () => void;
  onNavigateToGuardians: () => void;
  checkinGraceTotalSeconds?: number;
}

interface SearchDestinationResult {
  id: string;
  name: string;
  address: string | null;
  typeLabel: string | null;
  latitude: number | null;
  longitude: number | null;
  googleMapsUri: string | null;
}

const DURATION_PRESETS = [
  { label: '15s Demo', seconds: 15 },
  { label: '5 min', seconds: 5 * 60 },
  { label: '15 min', seconds: 15 * 60 },
  { label: '30 min', seconds: 30 * 60 },
  { label: '45 min', seconds: 45 * 60 },
  { label: '60 min', seconds: 60 * 60 },
];

const TRANSPORT_MODES: CheckInSession['transportMode'][] = [
  'Walking',
  'Rideshare',
  'Public Transit',
  'Cab',
];

function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function defaultArrivalTimeInput(): string {
  const target = new Date(Date.now() + 20 * 60 * 1000);
  const hh = String(target.getHours()).padStart(2, '0');
  const mm = String(target.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function computeMinutesUntilTime(timeValue: string): {
  minutes: number;
  arrivalLabel: string;
  isNextDay: boolean;
} {
  const [rawH, rawM] = timeValue.split(':').map(Number);
  if (!Number.isFinite(rawH) || !Number.isFinite(rawM)) {
    return { minutes: 15, arrivalLabel: '--:--', isNextDay: false };
  }
  const now = new Date();
  const target = new Date(now);
  target.setHours(rawH, rawM, 0, 0);
  let isNextDay = false;
  if (target.getTime() <= now.getTime() + 30 * 1000) {
    target.setDate(target.getDate() + 1);
    isNextDay = true;
  }
  const diffMins = Math.max(1, Math.round((target.getTime() - now.getTime()) / 60000));
  const label = target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return { minutes: diffMins, arrivalLabel: label, isNextDay };
}

function cubicBezierPoint(
  t: number,
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number }
): { x: number; y: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

const ROUTE_P0 = { x: 44, y: 108 };
const ROUTE_P1 = { x: 164, y: 22 };
const ROUTE_P2 = { x: 318, y: 136 };
const ROUTE_P3 = { x: 436, y: 48 };

interface AnimatedJourneyRouteProps {
  originLabel: string;
  destinationLabel: string;
  progressRatio: number;
  isUrgent?: boolean;
  isCompleted?: boolean;
}

const AnimatedJourneyRoute: React.FC<AnimatedJourneyRouteProps> = ({
  originLabel,
  destinationLabel,
  progressRatio,
  isUrgent = false,
  isCompleted = false,
}) => {
  const clamped = Math.max(0.03, Math.min(1, progressRatio));
  const marker = cubicBezierPoint(clamped, ROUTE_P0, ROUTE_P1, ROUTE_P2, ROUTE_P3);
  const pathD = `M ${ROUTE_P0.x} ${ROUTE_P0.y} C ${ROUTE_P1.x} ${ROUTE_P1.y}, ${ROUTE_P2.x} ${ROUTE_P2.y}, ${ROUTE_P3.x} ${ROUTE_P3.y}`;

  return (
    <div className="relative rounded-2xl border border-[#D6A0A5]/30 bg-gradient-to-br from-[#3D0B20]/90 via-[#2B0715]/95 to-[#1E040E]/98 p-4 overflow-hidden">
      <div className="flex items-center justify-between gap-3 text-[11px] text-[#D8BFC5] mb-2">
        <span className="inline-flex items-center gap-1.5 truncate max-w-[44%]">
          <span className="w-2 h-2 rounded-full bg-[#D6A0A5] shrink-0" />
          <span className="truncate">{originLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#E8C18A] font-medium truncate max-w-[46%]">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{destinationLabel}</span>
        </span>
      </div>

      <svg
        viewBox="0 0 480 148"
        className="w-full h-32 sm:h-36 overflow-visible"
        aria-label={`Animated route toward ${destinationLabel}`}
      >
        <defs>
          <linearGradient id="routeChampagneStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D6A0A5" />
            <stop offset="55%" stopColor="#E8C18A" />
            <stop offset="100%" stopColor="#FFF4EF" />
          </linearGradient>
          <radialGradient id="markerGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isUrgent ? '#FF90A6' : '#E8C18A'} stopOpacity="0.85" />
            <stop offset="100%" stopColor="#E8C18A" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle Burgundy Coordinate Grid */}
        <g stroke="rgba(214,160,165,0.1)" strokeWidth="1">
          <line x1="20" y1="36" x2="460" y2="36" />
          <line x1="20" y1="74" x2="460" y2="74" />
          <line x1="20" y1="112" x2="460" y2="112" />
          <line x1="120" y1="14" x2="120" y2="134" />
          <line x1="240" y1="14" x2="240" y2="134" />
          <line x1="360" y1="14" x2="360" y2="134" />
        </g>

        {/* Base Planned Route Path */}
        <path
          d={pathD}
          fill="none"
          stroke="rgba(214,160,165,0.28)"
          strokeWidth="3.5"
          strokeDasharray="6 7"
          strokeLinecap="round"
        />

        {/* Animated Illuminated Progress Line */}
        <motion.path
          d={pathD}
          fill="none"
          stroke={isCompleted ? '#34D399' : 'url(#routeChampagneStroke)'}
          strokeWidth="4.2"
          strokeLinecap="round"
          initial={{ pathLength: 0.05 }}
          animate={{ pathLength: clamped }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />

        {/* Origin Marker */}
        <circle
          cx={ROUTE_P0.x}
          cy={ROUTE_P0.y}
          r="6"
          fill="#2B0715"
          stroke="#D6A0A5"
          strokeWidth="2.5"
        />

        {/* Destination Beacon */}
        <circle
          cx={ROUTE_P3.x}
          cy={ROUTE_P3.y}
          r="11"
          fill="rgba(232,193,138,0.14)"
        />
        <circle
          cx={ROUTE_P3.x}
          cy={ROUTE_P3.y}
          r="6"
          fill="#2B0715"
          stroke={isCompleted ? '#34D399' : '#E8C18A'}
          strokeWidth="2.5"
        />

        {/* Live Animated Location Marker on Route */}
        <g style={{ transition: 'transform 0.65s ease-out' }}>
          <motion.circle
            cx={marker.x}
            cy={marker.y}
            r={isUrgent ? 20 : 17}
            fill="url(#markerGlowGrad)"
            animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.45, 0.9, 0.45] }}
            transition={{ duration: isUrgent ? 1.2 : 2.4, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: `${marker.x}px ${marker.y}px` }}
          />
          <circle
            cx={marker.x}
            cy={marker.y}
            r="7.5"
            fill={isUrgent ? '#FF6B88' : isCompleted ? '#34D399' : '#E8C18A'}
            stroke="#FFF4EF"
            strokeWidth="2.4"
          />
        </g>
      </svg>
    </div>
  );
};

export const SmartCheckInScreen: React.FC<SmartCheckInScreenProps> = ({
  checkIn,
  checkInHistory,
  guardians,
  location,
  shareLiveCoordinates,
  isRefreshingSmsStatus,
  onRefreshLocation,
  onStartCheckIn,
  onStartSecondsDemo,
  onExtendCheckIn,
  onCancelCheckIn,
  onMarkSafe,
  onTriggerResponseCountdown,
  onSimulateMissed,
  onRefreshSmsStatus,
  onClearHistory,
  onResetCheckIn,
  onEscalateToSos,
  onNavigateToGuardians,
  checkinGraceTotalSeconds = 30,
}) => {
  const [destination, setDestination] = useState('Home');
  const [selectedPlace, setSelectedPlace] = useState<DestinationPlaceSelection | null>(null);
  const [searchResults, setSearchResults] = useState<SearchDestinationResult[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [transportMode, setTransportMode] = useState<CheckInSession['transportMode']>('Walking');
  const [timingMode, setTimingMode] = useState<'duration' | 'clock'>('duration');
  const [selectedSeconds, setSelectedSeconds] = useState<number>(15 * 60);
  const [customMinutes, setCustomMinutes] = useState('');
  const [arrivalClockTime, setArrivalClockTime] = useState<string>(() =>
    defaultArrivalTimeInput()
  );

  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, [checkIn.status]);

  const { primary, secondary, excluded } = useMemo(
    () => resolveEscalationGuardians(guardians),
    [guardians]
  );
  const escalationTargets = useMemo(
    () => [primary, secondary].filter((g): g is GuardianContact => Boolean(g)),
    [primary, secondary]
  );

  const hasLiveGps = location.latitude !== null && location.longitude !== null;
  const effectiveLat = hasLiveGps
    ? location.latitude
    : checkIn.startLocation?.latitude ?? null;
  const effectiveLng = hasLiveGps
    ? location.longitude
    : checkIn.startLocation?.longitude ?? null;
  const effectiveGpsAddress = hasLiveGps
    ? location.address
    : checkIn.startLocation?.address ?? null;
  const effectiveMapsUrl =
    shareLiveCoordinates && effectiveLat !== null && effectiveLng !== null
      ? buildGoogleMapsUrl(effectiveLat, effectiveLng)
      : null;

  const computedTimingPreview = useMemo(() => {
    if (timingMode === 'clock') {
      return computeMinutesUntilTime(arrivalClockTime);
    }
    const parsedCustom = Number(customMinutes);
    const secs =
      customMinutes.trim() && Number.isFinite(parsedCustom) && parsedCustom > 0
        ? Math.min(180, parsedCustom) * 60
        : selectedSeconds;
    const target = new Date(Date.now() + secs * 1000);
    return {
      minutes: Math.max(1, Math.round(secs / 60)),
      arrivalLabel: target.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      isNextDay: false,
    };
  }, [arrivalClockTime, customMinutes, selectedSeconds, timingMode]);

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
    } catch {
      // Ignore permission prompt error
    }
  };

  const handleSearchDestination = async () => {
    const query = destination.trim();
    if (!query) {
      setSearchNotice('Enter a place or address to search.');
      return;
    }
    setIsSearchingPlaces(true);
    setSearchNotice(null);
    setHasSearched(true);

    try {
      const params = new URLSearchParams({ q: query });
      if (location.latitude !== null && location.longitude !== null) {
        params.set('lat', String(location.latitude));
        params.set('lng', String(location.longitude));
      }
      const res = await fetch(`/api/search-destination?${params.toString()}`);
      const data = (await res.json().catch(() => ({}))) as {
        places?: SearchDestinationResult[];
        configured?: boolean;
        reason?: string;
        quotaExceeded?: boolean;
      };

      if (data.quotaExceeded) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }

      if (!res.ok) {
        setSearchResults([]);
        setSearchNotice(data.reason || 'Location search unavailable — you can still enter any destination manually.');
        return;
      }

      const list = Array.isArray(data.places) ? data.places : [];
      setSearchResults(list);
      if (data.configured === false) {
        setSearchNotice(
          data.reason || 'Google Places search is not configured. Manual destination entry works normally.'
        );
      } else if (list.length === 0) {
        setSearchNotice('No matching locations found. Try a broader query or use your typed destination.');
      }
    } catch {
      setSearchResults([]);
      setSearchNotice('Network error reaching location search. Manual destination entry works normally.');
    } finally {
      setIsSearchingPlaces(false);
    }
  };

  const handleSelectPlace = (place: SearchDestinationResult) => {
    setDestination(place.name);
    setSelectedPlace({
      placeId: place.id,
      name: place.name,
      address: place.address,
      typeLabel: place.typeLabel,
      latitude: place.latitude,
      longitude: place.longitude,
      googleMapsUri: place.googleMapsUri,
      source: 'google_places',
    });
    setSearchResults([]);
    setSearchNotice(null);
  };

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDest = destination.trim() || 'Destination';
    const placeMeta: DestinationPlaceSelection | null =
      selectedPlace && selectedPlace.name === cleanDest
        ? selectedPlace
        : {
            name: cleanDest,
            address: null,
            latitude: null,
            longitude: null,
            googleMapsUri: null,
            source: 'manual',
          };

    if (timingMode === 'clock') {
      const { minutes } = computeMinutesUntilTime(arrivalClockTime);
      onStartCheckIn(cleanDest, transportMode, minutes, placeMeta);
      return;
    }

    const parsedCustom = Number(customMinutes);
    if (customMinutes.trim() && Number.isFinite(parsedCustom) && parsedCustom > 0) {
      onStartCheckIn(cleanDest, transportMode, Math.min(180, parsedCustom), placeMeta);
      return;
    }

    if (selectedSeconds < 60) {
      onStartSecondsDemo(cleanDest, transportMode, selectedSeconds, placeMeta);
    } else {
      onStartCheckIn(cleanDest, transportMode, selectedSeconds / 60, placeMeta);
    }
  };

  const handleShareGpsWithPrimarySecondary = async () => {
    const names = escalationTargets.map((g) => `${g.name} (${g.tier})`).join(', ');
    const coords =
      shareLiveCoordinates && effectiveLat !== null && effectiveLng !== null
        ? `${effectiveLat.toFixed(5)}, ${effectiveLng.toFixed(5)}`
        : 'GPS coordinates unavailable';
    const text = `SafeHer Missed Check-In Alert — Destination: ${checkIn.destination}. Latest GPS: ${
      effectiveGpsAddress ? `${effectiveGpsAddress} (${coords})` : coords
    }${effectiveMapsUrl ? ` Map: ${effectiveMapsUrl}` : ''}.`;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'SafeHer Check-In GPS Alert',
          text,
          url: effectiveMapsUrl || undefined,
        });
        setShareFeedback(`Shared via device share sheet (${names || 'Guardians'}).`);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setShareFeedback(`Copied latest GPS alert for ${names || 'Primary & Secondary Guardians'}.`);
        return;
      }
      setShareFeedback('Device share and clipboard are unavailable in this browser.');
    } catch {
      setShareFeedback('Share cancelled before completion.');
    }
  };

  const mascotMood: MascotMood =
    checkIn.status === 'missed' || checkIn.status === 'awaiting_response'
      ? 'concerned'
      : checkIn.status === 'safe'
        ? 'happy'
        : checkIn.active
          ? 'walking'
          : 'waving';

  const progressRatio =
    checkIn.status === 'safe'
      ? 1
      : checkIn.status === 'awaiting_response' || checkIn.status === 'missed'
        ? 0.96
        : checkIn.totalSeconds > 0
          ? Math.max(
              0.04,
              Math.min(1, (checkIn.totalSeconds - checkIn.remainingSeconds) / checkIn.totalSeconds)
            )
          : 0.04;

  const progressPercent = Math.round(progressRatio * 100);
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const effectiveGraceSeconds = Math.max(10, checkinGraceTotalSeconds);
  const activeRingRatio =
    checkIn.status === 'awaiting_response'
      ? Math.max(0, Math.min(1, checkIn.responseSecondsLeft / effectiveGraceSeconds))
      : 1 - progressRatio;
  const ringOffset = ringCircumference * (1 - activeRingRatio);

  const originDisplay =
    checkIn.startLocation?.address ||
    (checkIn.startLocation
      ? `${checkIn.startLocation.latitude.toFixed(4)}, ${checkIn.startLocation.longitude.toFixed(4)}`
      : 'Starting Point');

  const isPlanningState =
    checkIn.status === 'idle';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#E8C18A]">
            Smart Check-In · Timed Arrival Protection
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF4EF] mt-1">
            Journey Companion
          </h1>
          <p className="text-sm text-[#D8BFC5] mt-1">
            Set your destination and arrival time. Confirm safety on arrival or auto-notify Primary &amp; Secondary Guardians after 30s.
          </p>
        </div>

        {notificationPermission === 'default' && (
          <button
            type="button"
            onClick={() => void handleRequestNotifications()}
            className="btn-burgundy-glass self-start sm:self-auto min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-4 h-4 text-[#E8C18A]" />
            <span>Enable Arrival Reminders</span>
          </button>
        )}
      </div>

      {/* Live GPS Strip */}
      <LocationPanel
        location={location}
        onRequestOrRefresh={onRefreshLocation}
        title="Current GPS Location"
        compact
      />

      {/* Setup Form vs Live / Completed Journey View */}
      <AnimatePresence mode="wait">
        {isPlanningState ? (
          <motion.div
            key="planning"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <form
              onSubmit={handleLaunch}
              className="lg:col-span-8 rounded-3xl border border-[#D6A0A5]/30 bg-gradient-to-br from-[#4D1229]/92 via-[#2B0715]/96 to-[#1E040E]/98 p-6 sm:p-7 space-y-6 shadow-[0_24px_60px_rgba(14,2,7,0.55)]"
            >
              {/* Destination Search */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="checkin-dest" className="text-sm font-medium text-[#FFF4EF]">
                    Destination
                  </label>
                  {selectedPlace?.source === 'google_places' && (
                    <button
                      type="button"
                      onClick={() => setSelectedPlace(null)}
                      className="text-[11px] text-[#E8C18A] hover:text-[#FFF4EF] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Verified location</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <MapPin className="w-4 h-4 text-[#D6A0A5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="checkin-dest"
                      type="text"
                      value={destination}
                      onChange={(e) => {
                        setDestination(e.target.value);
                        if (selectedPlace && e.target.value !== selectedPlace.name) {
                          setSelectedPlace(null);
                        }
                      }}
                      placeholder="Search address, campus, transit hub, or Home"
                      className="glass-subpanel w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl text-[#FFF4EF] text-sm placeholder:text-[#D8BFC5]/45 focus:outline-none focus:border-[#E8C18A]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSearchDestination()}
                    disabled={isSearchingPlaces}
                    className="btn-burgundy-glass min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-semibold text-[#FFF4EF] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <Search className="w-4 h-4 text-[#E8C18A]" />
                    <span>{isSearchingPlaces ? 'Searching...' : 'Search Location'}</span>
                  </button>
                </div>

                {selectedPlace && selectedPlace.address && (
                  <div className="glass-subpanel rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-[#FFF4EF] font-medium truncate">
                        {selectedPlace.name}
                        {selectedPlace.typeLabel ? ` · ${selectedPlace.typeLabel}` : ''}
                      </p>
                      <p className="text-[#D8BFC5]/80 truncate">{selectedPlace.address}</p>
                    </div>
                    {selectedPlace.googleMapsUri && (
                      <a
                        href={selectedPlace.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#E8C18A] hover:text-[#FFF4EF] inline-flex items-center gap-1 shrink-0"
                      >
                        <span>Map</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}

                {searchResults.length > 0 && (
                  <div className="rounded-2xl border border-[#D6A0A5]/30 bg-[#230612]/95 divide-y divide-[#D6A0A5]/15 overflow-hidden">
                    {searchResults.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => handleSelectPlace(place)}
                        className="w-full text-left px-4 py-3 hover:bg-[#4D1229]/60 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-[#FFF4EF] truncate">
                            {place.name}
                          </p>
                          <p className="text-[11px] text-[#D8BFC5]/80 truncate">
                            {[place.typeLabel, place.address].filter(Boolean).join(' · ') ||
                              'Location match'}
                          </p>
                        </div>
                        <span className="text-[11px] font-medium text-[#E8C18A] shrink-0">
                          Select
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {hasSearched && searchNotice && (
                  <p className="text-xs text-[#D8BFC5]/80">{searchNotice}</p>
                )}
              </div>

              {/* Travel Mode */}
              <div className="space-y-2.5">
                <span className="block text-sm font-medium text-[#FFF4EF]">Travel Mode</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {TRANSPORT_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTransportMode(mode)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                        transportMode === mode
                          ? 'bg-gradient-to-r from-[#E8C18A]/25 to-[#D6A0A5]/25 border-[#E8C18A]/70 text-[#FFF4EF]'
                          : 'glass-subpanel text-[#D8BFC5] hover:text-[#FFF4EF]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Expected Arrival Time Selection */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#FFF4EF]">
                    Expected Arrival
                  </span>
                  <div className="inline-flex rounded-xl border border-[#D6A0A5]/25 bg-[#230612] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimingMode('duration')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        timingMode === 'duration'
                          ? 'bg-[#51152E] text-[#FFF4EF]'
                          : 'text-[#D8BFC5] hover:text-[#FFF4EF]'
                      }`}
                    >
                      Duration
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimingMode('clock')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        timingMode === 'clock'
                          ? 'bg-[#51152E] text-[#FFF4EF]'
                          : 'text-[#D8BFC5] hover:text-[#FFF4EF]'
                      }`}
                    >
                      Arrival Time
                    </button>
                  </div>
                </div>

                {timingMode === 'duration' ? (
                  <div className="flex flex-wrap gap-2">
                    {DURATION_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setSelectedSeconds(preset.seconds);
                          setCustomMinutes('');
                        }}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                          !customMinutes && selectedSeconds === preset.seconds
                            ? 'bg-gradient-to-r from-[#E8C18A]/25 to-[#D6A0A5]/25 border-[#E8C18A]/70 text-[#FFF4EF]'
                            : 'glass-subpanel text-[#D8BFC5] hover:text-[#FFF4EF]'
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
                      className="glass-subpanel w-28 min-h-[44px] px-3 py-2 rounded-xl text-[#FFF4EF] text-xs placeholder:text-[#D8BFC5]/45 focus:outline-none focus:border-[#E8C18A]"
                    />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="time"
                      value={arrivalClockTime}
                      onChange={(e) => setArrivalClockTime(e.target.value)}
                      aria-label="Expected arrival clock time"
                      className="glass-subpanel min-h-[44px] px-4 py-2 rounded-xl text-[#FFF4EF] text-sm font-mono-tabular focus:outline-none focus:border-[#E8C18A]"
                    />
                    <span className="text-xs text-[#D8BFC5]">
                      Duration: <span className="text-[#E8C18A] font-medium">{computedTimingPreview.minutes} min</span>
                      {computedTimingPreview.isNextDay ? ' (next day)' : ''}
                    </span>
                  </div>
                )}

                <p className="text-xs text-[#D8BFC5]/85">
                  Expected arrival around{' '}
                  <span className="text-[#E8C18A] font-mono-tabular font-medium">
                    {computedTimingPreview.arrivalLabel}
                  </span>{' '}
                  · 30s response countdown starts if unconfirmed.
                </p>
              </div>

              {/* Escalation Scope: Primary & Secondary Guardians ONLY */}
              <div className="glass-subpanel rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#E8C18A] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>Escalates Only to Primary &amp; Secondary Guardians</span>
                  </span>
                  <button
                    type="button"
                    onClick={onNavigateToGuardians}
                    className="text-[11px] text-[#D8BFC5] hover:text-[#FFF4EF] underline underline-offset-2 cursor-pointer"
                  >
                    Manage
                  </button>
                </div>

                {escalationTargets.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {escalationTargets.map((g) => (
                      <div
                        key={g.id}
                        className="rounded-xl bg-[#2B0715]/80 border border-[#D6A0A5]/25 px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#FFF4EF] truncate">{g.name}</p>
                          <p className="text-[11px] text-[#D8BFC5]/75 truncate">
                            {g.tier} · {g.relationship}
                          </p>
                        </div>
                        <ShieldCheck className="w-4 h-4 text-[#E8C18A] shrink-0" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#D8BFC5]/80">
                    No Primary or Secondary guardian configured yet. Add one in Guardian Circle.
                  </p>
                )}

                {excluded.length > 0 && (
                  <p className="text-[11px] text-[#D8BFC5]/70">
                    Excluded ({excluded.map((g) => g.name).join(', ')}): not notified on missed arrival.
                  </p>
                )}
              </div>

              <motion.button
                type="submit"
                whileTap={{ scale: 0.985 }}
                className="btn-champagne w-full min-h-[50px] py-3 px-6 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_12px_32px_rgba(232,193,138,0.22)]"
              >
                <Play className="w-4 h-4" />
                <span>Start Journey</span>
              </motion.button>
            </form>

            {/* Preview Sidebar Card */}
            <div className="lg:col-span-4 rounded-3xl border border-[#D6A0A5]/30 bg-gradient-to-b from-[#4D1229]/80 to-[#230612]/95 p-6 flex flex-col items-center text-center space-y-4">
              <Mascot mood="walking" size="md" />
              <div className="space-y-1.5">
                <h2 className="font-display text-lg font-semibold text-[#FFF4EF]">
                  Protected Arrival Flow
                </h2>
                <p className="text-xs text-[#D8BFC5] leading-relaxed">
                  {hasLiveGps
                    ? 'Live GPS is ready to anchor your departure and arrival alerts.'
                    : 'Enable GPS above to attach real coordinates if an alert triggers.'}
                </p>
              </div>
              <div className="w-full glass-subpanel rounded-2xl p-3.5 text-left text-xs text-[#D8BFC5] space-y-1.5">
                <p className="text-[#E8C18A] font-medium">How escalation works</p>
                <p>1. Automatic reminder before expected arrival.</p>
                <p>2. 30-second countdown if unconfirmed.</p>
                <p>3. Latest GPS sent only to Primary &amp; Secondary Guardians.</p>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={checkIn.status}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
            className={`rounded-3xl p-6 sm:p-8 border transition-colors ${
              checkIn.status === 'missed'
                ? 'sos-emergency-panel border-[#D6A0A5]/45'
                : checkIn.status === 'awaiting_response'
                  ? 'bg-gradient-to-br from-[#61132E]/95 via-[#3D0B20]/98 to-[#230612] border-[#E8C18A]/70 shadow-[0_0_55px_rgba(232,193,138,0.22)]'
                  : checkIn.status === 'safe'
                    ? 'glass-card border-emerald-400/45 shadow-[0_0_45px_rgba(16,185,129,0.16)]'
                    : 'bg-gradient-to-br from-[#4D1229]/92 via-[#2B0715]/96 to-[#1E040E]/98 border-[#E8C18A]/40 shadow-[0_0_45px_rgba(232,193,138,0.14)]'
            }`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-4 flex flex-col items-center">
                <Mascot mood={mascotMood} size="lg" />
                <span className="mt-2 text-xs text-[#D8BFC5]">
                  {checkIn.status === 'missed'
                    ? 'Overdue · Primary & Secondary Alerted'
                    : checkIn.status === 'awaiting_response'
                      ? 'Confirm Arrival Within 30s'
                      : checkIn.status === 'safe'
                        ? 'Arrived Safely'
                        : checkIn.status === 'cancelled'
                          ? 'Journey Cancelled'
                          : `Live · ${checkIn.transportMode}`}
                </span>
              </div>

              <div className="lg:col-span-8 space-y-5 text-center lg:text-left">
                {/* IN PROGRESS */}
                {checkIn.status === 'in_progress' && (
                  <>
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-[#E8C18A]">
                          Started {checkIn.startedAt} · ETA {checkIn.expectedArrivalAt || '--:--'}
                          {checkIn.extendedMinutesTotal > 0
                            ? ` (+${checkIn.extendedMinutesTotal}m)`
                            : ''}
                        </p>
                        <h2 className="font-display text-2xl font-bold text-[#FFF4EF] flex items-center justify-center lg:justify-start gap-2">
                          <Navigation className="w-5 h-5 text-[#E8C18A] shrink-0" />
                          <span>{checkIn.destination}</span>
                        </h2>
                        {checkIn.destinationPlace?.address && (
                          <p className="text-xs text-[#D8BFC5]/85">
                            {checkIn.destinationPlace.address}
                          </p>
                        )}
                      </div>

                      {/* Radial Countdown */}
                      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                          <defs>
                            <linearGradient id="checkInRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#D6A0A5" />
                              <stop offset="55%" stopColor="#E8C18A" />
                              <stop offset="100%" stopColor="#FFF4EF" />
                            </linearGradient>
                          </defs>
                          <circle
                            cx="64"
                            cy="64"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(214,160,165,0.22)"
                            strokeWidth="8"
                          />
                          <circle
                            cx="64"
                            cy="64"
                            r={ringRadius}
                            fill="none"
                            stroke="url(#checkInRingGrad)"
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                            className="transition-all duration-500 ease-out"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="font-mono-tabular text-2xl font-bold text-[#FFF4EF] tracking-tight">
                            {formatCountdown(checkIn.remainingSeconds)}
                          </span>
                          <span className="text-[10px] text-[#D8BFC5] font-mono-tabular">
                            {progressPercent}% route
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Automatic Arrival Reminder Banner */}
                    {checkIn.reminderTriggered && (
                      <div className="rounded-2xl border border-[#E8C18A]/55 bg-[#E8C18A]/12 px-4 py-3 flex items-center justify-between gap-3 text-left">
                        <div className="flex items-center gap-2.5 text-xs text-[#FFF4EF]">
                          <BellRing className="w-4 h-4 text-[#E8C18A] shrink-0" />
                          <span>
                            Arrival Reminder ({checkIn.reminderAtLabel}): Confirm safe arrival when you reach{' '}
                            {checkIn.destination}.
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Animated Route Line & Location Marker */}
                    <AnimatedJourneyRoute
                      originLabel={originDisplay}
                      destinationLabel={checkIn.destination}
                      progressRatio={progressRatio}
                    />

                    {/* Primary & Secondary Actions */}
                    <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={onMarkSafe}
                        className="min-h-[46px] px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Safe Arrival</span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={() => onExtendCheckIn(5)}
                        className="btn-burgundy-glass min-h-[46px] px-4 py-2.5 rounded-2xl text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#E8C18A]" />
                        <span>5 min</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onExtendCheckIn(10)}
                        className="btn-burgundy-glass min-h-[46px] px-4 py-2.5 rounded-2xl text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#E8C18A]" />
                        <span>10 min</span>
                      </button>

                      <button
                        type="button"
                        onClick={onCancelCheckIn}
                        className="btn-burgundy-glass min-h-[46px] px-4 py-2.5 rounded-2xl text-xs font-medium text-[#D8BFC5] hover:text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5 text-[#D6A0A5]" />
                        <span>Cancel Journey</span>
                      </button>

                      <button
                        type="button"
                        onClick={onTriggerResponseCountdown}
                        className="text-xs text-[#E8C18A]/90 hover:text-[#FFF4EF] px-3 py-2 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Test 30s Check</span>
                      </button>
                    </div>
                  </>
                )}

                {/* AWAITING 30-SECOND RESPONSE COUNTDOWN */}
                {checkIn.status === 'awaiting_response' && (
                  <>
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[#E8C18A] inline-flex items-center gap-1.5">
                          <BellRing className="w-4 h-4" />
                          <span>Expected Arrival Reached · Confirm Safety</span>
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF4EF]">
                          Have you reached {checkIn.destination}?
                        </h2>
                        <p className="text-xs sm:text-sm text-[#D8BFC5]">
                          If you don&apos;t respond in {checkIn.responseSecondsLeft}s, SafeHer alerts{' '}
                          {escalationTargets.map((g) => g.name).join(' & ') ||
                            'Primary & Secondary Guardians'}{' '}
                          with your latest GPS location.
                        </p>
                      </div>

                      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                          <circle
                            cx="64"
                            cy="64"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(214,160,165,0.22)"
                            strokeWidth="8"
                          />
                          <circle
                            cx="64"
                            cy="64"
                            r={ringRadius}
                            fill="none"
                            stroke="#E8C18A"
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                            className="transition-all duration-300 ease-out"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="font-mono-tabular text-3xl font-bold text-[#E8C18A]">
                            {checkIn.responseSecondsLeft}s
                          </span>
                          <span className="text-[10px] text-[#D8BFC5]">Response</span>
                        </div>
                      </div>
                    </div>

                    <AnimatedJourneyRoute
                      originLabel={originDisplay}
                      destinationLabel={checkIn.destination}
                      progressRatio={0.96}
                      isUrgent
                    />

                    <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={onMarkSafe}
                        className="min-h-[48px] px-7 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        <span>Safe Arrival</span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={() => onExtendCheckIn(5)}
                        className="btn-champagne min-h-[48px] px-4 py-2.5 rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Extend +5m</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onExtendCheckIn(10)}
                        className="btn-burgundy-glass min-h-[48px] px-4 py-2.5 rounded-2xl text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#E8C18A]" />
                        <span>+10m</span>
                      </button>

                      <button
                        type="button"
                        onClick={onCancelCheckIn}
                        className="btn-burgundy-glass min-h-[48px] px-4 py-2.5 rounded-2xl text-xs font-medium text-[#D8BFC5] hover:text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5 text-[#D6A0A5]" />
                        <span>Cancel</span>
                      </button>

                      <button
                        type="button"
                        onClick={onSimulateMissed}
                        className="text-xs text-[#D6A0A5] hover:text-[#FFF4EF] px-3 py-2 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Simulate No Response</span>
                      </button>
                    </div>
                  </>
                )}

                {/* SAFE ARRIVAL */}
                {checkIn.status === 'safe' && (
                  <>
                    <div className="inline-flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Safe Arrival Confirmed</span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF4EF]">
                      Glad you reached {checkIn.destination} safely
                    </h2>
                    <AnimatedJourneyRoute
                      originLabel={originDisplay}
                      destinationLabel={checkIn.destination}
                      progressRatio={1}
                      isCompleted
                    />
                    <button
                      type="button"
                      onClick={onResetCheckIn}
                      className="btn-champagne min-h-[46px] px-6 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                    >
                      Plan New Journey
                    </button>
                  </>
                )}

                {/* CANCELLED */}
                {checkIn.status === 'cancelled' && (
                  <>
                    <div className="inline-flex items-center gap-2 text-[#D6A0A5] text-sm font-semibold">
                      <XCircle className="w-5 h-5" />
                      <span>Journey Cancelled</span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF4EF]">
                      Check-in for {checkIn.destination} was cancelled
                    </h2>
                    <p className="text-sm text-[#D8BFC5]">
                      No guardian alerts were triggered and your Guardian Circle remains on standby.
                    </p>
                    <button
                      type="button"
                      onClick={onResetCheckIn}
                      className="btn-champagne min-h-[46px] px-6 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                    >
                      Plan New Journey
                    </button>
                  </>
                )}

                {/* MISSED / ESCALATED TO PRIMARY & SECONDARY ONLY */}
                {checkIn.status === 'missed' && (
                  <>
                    <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 text-[#E8C18A] text-xs sm:text-sm font-semibold">
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <span>
                        {checkIn.alertDeliveryMode === 'backend_sms'
                          ? checkIn.smsDispatch?.mode === 'test_mode'
                            ? 'NO RESPONSE · BACKEND TEST SMS SUBMITTED (PRIMARY & SECONDARY ONLY)'
                            : 'NO RESPONSE · BACKEND SMS ALERT SENT (PRIMARY & SECONDARY ONLY)'
                          : 'NO RESPONSE · SIMULATED LOCAL ALERT (NOT SENT TO CARRIERS)'}
                      </span>
                    </div>

                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF4EF]">
                      30s check-in expired for {checkIn.destination}
                    </h2>

                    {/* Honest GPS & Delivery Status Box */}
                    <div className="glass-subpanel rounded-2xl p-4 text-left space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#E8C18A] font-medium">
                          Latest Available GPS Location
                        </span>
                        {effectiveMapsUrl && (
                          <a
                            href={effectiveMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#E8C18A] hover:text-[#FFF4EF] underline underline-offset-2"
                          >
                            <span>Open in Maps</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <p className="text-xs text-[#FFF4EF]">
                        {!shareLiveCoordinates
                          ? 'Coordinates withheld per your Privacy Settings.'
                          : effectiveLat !== null && effectiveLng !== null
                            ? `${effectiveGpsAddress ? `${effectiveGpsAddress} · ` : ''}${effectiveLat.toFixed(5)}, ${effectiveLng.toFixed(5)}`
                            : 'GPS coordinates unavailable (location permission not granted).'}
                      </p>

                      {/* Primary & Secondary Guardians Targeted */}
                      <div className="border-t border-[#D6A0A5]/20 pt-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#D8BFC5]">
                            Targeted Guardians (Primary &amp; Secondary Only)
                          </span>
                          {checkIn.smsDispatch && checkIn.smsDispatch.dispatchId !== 'pending' && (
                            <button
                              type="button"
                              onClick={onRefreshSmsStatus}
                              disabled={isRefreshingSmsStatus}
                              className="text-[11px] text-[#E8C18A] hover:text-[#FFF4EF] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw
                                className={`w-3 h-3 ${isRefreshingSmsStatus ? 'animate-spin' : ''}`}
                              />
                              <span>Refresh SMS</span>
                            </button>
                          )}
                        </div>

                        {escalationTargets.map((g) => {
                          const smsRec = checkIn.smsDispatch?.recipients.find(
                            (r) => r.guardianId === g.id
                          );
                          const callable = sanitizeCallablePhone(g.phone);
                          return (
                            <div
                              key={g.id}
                              className="rounded-xl bg-[#230612]/90 border border-[#D6A0A5]/25 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-[#FFF4EF]">
                                  {g.name} · {g.tier}
                                </p>
                                <p className="text-[11px] text-[#D8BFC5]/80">
                                  {smsRec
                                    ? `${smsRec.status}: ${smsRec.reason}`
                                    : checkIn.alertDeliveryMode === 'local_simulated'
                                      ? 'SIMULATED locally — carrier SMS not sent'
                                      : g.alertStatus}
                                </p>
                              </div>
                              {callable && (
                                <a
                                  href={`tel:${callable}`}
                                  className="btn-burgundy-glass min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-medium text-[#E8C18A] inline-flex items-center gap-1.5 shrink-0"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>Call</span>
                                </a>
                              )}
                            </div>
                          );
                        })}

                        {checkIn.excludedGuardianNames.length > 0 && (
                          <p className="text-[11px] text-[#D8BFC5]/70">
                            Excluded contacts not alerted: {checkIn.excludedGuardianNames.join(', ')}.
                          </p>
                        )}

                        {checkIn.smsDispatchError && (
                          <p className="text-[11px] text-[#E8C18A]/90">
                            {checkIn.smsDispatchError}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5 justify-center lg:justify-start pt-1">
                      <button
                        type="button"
                        onClick={onMarkSafe}
                        className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Safe Arrival</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShareGpsWithPrimarySecondary()}
                        className="btn-burgundy-glass min-h-[46px] px-4 py-2.5 rounded-2xl text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 text-[#E8C18A]" />
                        <span>Share GPS</span>
                      </button>

                      <button
                        type="button"
                        onClick={onEscalateToSos}
                        className="animate-sos-breathe min-h-[46px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#9E1938] to-[#7A1431] border border-[#E8C18A]/55 text-[#FFF4EF] font-semibold text-sm flex items-center gap-2 cursor-pointer"
                      >
                        <ShieldAlert className="w-4 h-4 text-[#E8C18A]" />
                        <span>Escalate to Smart SOS</span>
                      </button>

                      <button
                        type="button"
                        onClick={onResetCheckIn}
                        className="btn-champagne min-h-[46px] px-4 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
                      >
                        New Journey
                      </button>
                    </div>

                    {shareFeedback && (
                      <p className="text-xs text-[#E8C18A]">{shareFeedback}</p>
                    )}
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Journey History & Status */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#E8C18A]" />
            <h2 className="font-display text-lg font-semibold text-[#FFF4EF]">
              Journey History
            </h2>
          </div>
          {checkInHistory.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="text-xs text-[#D8BFC5] hover:text-[#FFF4EF] inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>

        {checkInHistory.length === 0 ? (
          <p className="text-xs text-[#D8BFC5]/75">
            Completed, cancelled, and escalated journeys will appear here.
          </p>
        ) : (
          <div className="space-y-2.5">
            {checkInHistory.map((entry) => {
              const statusLabel =
                entry.outcome === 'safe'
                  ? 'Safe Arrival'
                  : entry.outcome === 'cancelled'
                    ? 'Cancelled'
                    : entry.alertDeliveryMode === 'backend_sms'
                      ? 'Escalated · Backend SMS'
                      : 'Escalated · SIMULATED';
              const statusColor =
                entry.outcome === 'safe'
                  ? 'text-emerald-300'
                  : entry.outcome === 'cancelled'
                    ? 'text-[#D6A0A5]'
                    : 'text-[#E8C18A]';

              return (
                <div
                  key={entry.id}
                  className="glass-subpanel rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#FFF4EF] truncate">
                        {entry.destination}
                      </span>
                      <span className="text-[#D8BFC5]/70">· {entry.transportMode}</span>
                      {entry.extendedMinutes > 0 && (
                        <span className="text-[#E8C18A]/85">+{entry.extendedMinutes}m</span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#D8BFC5]/75">
                      {entry.startedAt} → {entry.endedAt} (ETA {entry.expectedArrivalAt})
                      {entry.notifiedGuardianNames.length > 0
                        ? ` · Notified: ${entry.notifiedGuardianNames.join(', ')}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {entry.mapsUrl && (
                      <a
                        href={entry.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-[#E8C18A] hover:text-[#FFF4EF] inline-flex items-center gap-1"
                      >
                        <span>GPS</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <span className={`font-semibold ${statusColor}`}>{statusLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Honest Foreground Timing Note */}
      <div className="glass-card rounded-2xl p-4 flex items-center gap-3 text-xs text-[#D8BFC5]">
        <Clock className="w-4 h-4 text-[#E8C18A] shrink-0" />
        <span>
          Timers, arrival reminders, and escalation checks run while SafeHer remains open in this active browser tab. Live carrier SMS only sends when backend MSG91 credentials are configured; otherwise overdue alerts are explicitly marked SIMULATED.
        </span>
      </div>
    </div>
  );
};
