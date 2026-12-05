import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Navigation } from './components/Navigation';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { CinematicLoader } from './components/CinematicLoader';
import { buildGoogleMapsUrl } from './components/LocationPanel';
import { HomeScreen } from './screens/HomeScreen';
import { SmartSosScreen } from './screens/SmartSosScreen';
import { SmartCheckInScreen } from './screens/SmartCheckInScreen';
import { SafeZoneScreen } from './screens/SafeZoneScreen';
import { GuardianCircleScreen } from './screens/GuardianCircleScreen';
import { AiAssistantScreen } from './screens/AiAssistantScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import {
  playArrivalReminderChime,
  startEmergencySiren,
  stopEmergencySiren,
} from './utils/siren';
import {
  AndroidCallBridgeEventDetail,
  detectCallingPlatform,
  resolveEscalationGuardians,
  sanitizeCallablePhone,
} from './utils/guardianCalling';
import {
  clearLocalSafetyStorage,
  loadCheckInHistory,
  loadGuardians,
  loadPreferences,
  loadProfile,
  resetAllDemoData,
  saveCheckInHistory,
  saveGuardians,
  savePreferences,
  saveProfile,
} from './utils/storage';
import {
  AlertLogEntry,
  CheckInHistoryEntry,
  CheckInLocationSnapshot,
  CheckInSession,
  DestinationPlaceSelection,
  EscalationCallSession,
  GuardianCallAttemptState,
  GuardianContact,
  LocationState,
  SafeZonePlace,
  SafetyPreferences,
  ScreenId,
  SmsConfigSummary,
  SmsDispatchRecord,
  SosState,
  UserProfile,
} from './types/safety';

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function computeExpectedArrivalLabel(secondsFromNow: number): string {
  const target = new Date(Date.now() + Math.max(0, secondsFromNow) * 1000);
  return target.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLocationSummary(
  location: LocationState,
  shareCoordinates: boolean
): string {
  if (!shareCoordinates) {
    return 'Coordinates withheld per privacy setting';
  }
  if (location.latitude === null || location.longitude === null) {
    return 'Real GPS coordinates unavailable (permission not granted or signal unavailable)';
  }
  const coords = `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`;
  return location.address ? `${location.address} (${coords})` : coords;
}

const INITIAL_CHECKIN_SESSION: CheckInSession = {
  id: null,
  active: false,
  destination: '',
  destinationPlace: null,
  transportMode: 'Walking',
  totalSeconds: 0,
  remainingSeconds: 0,
  responseSecondsLeft: 30,
  reminderTriggered: false,
  reminderAtLabel: null,
  extendedMinutesTotal: 0,
  guardianIds: [],
  excludedGuardianNames: [],
  status: 'idle',
  startedAt: null,
  expectedArrivalAt: null,
  startLocation: null,
  alertDeliveryMode: 'none',
  smsDispatch: null,
  smsDispatchError: null,
};

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('home');
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [preferences, setPreferences] = useState<SafetyPreferences>(() => loadPreferences());
  const [guardians, setGuardians] = useState<GuardianContact[]>(() => loadGuardians());
  const [checkInHistory, setCheckInHistory] = useState<CheckInHistoryEntry[]>(() =>
    loadCheckInHistory()
  );
  const [alertLogs, setAlertLogs] = useState<AlertLogEntry[]>([]);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);
  const [smsConfig, setSmsConfig] = useState<SmsConfigSummary | null>(null);
  const [smsDispatch, setSmsDispatch] = useState<SmsDispatchRecord | null>(null);
  const [smsDispatchError, setSmsDispatchError] = useState<string | null>(null);
  const [isRefreshingSmsStatus, setIsRefreshingSmsStatus] = useState<boolean>(false);
  const [isRefreshingCheckInSms, setIsRefreshingCheckInSms] = useState<boolean>(false);
  const [escalationCallSession, setEscalationCallSession] =
    useState<EscalationCallSession | null>(null);
  const [showLoader, setShowLoader] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return true;
  });

  const [location, setLocation] = useState<LocationState>({
    latitude: null,
    longitude: null,
    accuracyMeters: null,
    address: null,
    fullAddress: null,
    addressStatus: 'idle',
    addressError: null,
    isLoading: false,
    error: null,
    errorCode: null,
    permission:
      typeof navigator !== 'undefined' && 'geolocation' in navigator
        ? 'prompt'
        : 'unavailable',
    lastUpdated: null,
  });

  const [sosState, setSosState] = useState<SosState>({
    sessionId: null,
    status: 'idle',
    ackSecondsLeft: preferences.sosCountdownSeconds,
    silentMode: preferences.defaultSilentSos,
    sirenActive: false,
    activatedAt: null,
    cancelledAt: null,
    acknowledgedBy: null,
    shareOutcome: {
      status: 'none',
      method: null,
      sharedAt: null,
      recipientNames: [],
      detail: null,
    },
  });

  const [checkIn, setCheckIn] = useState<CheckInSession>({
    ...INITIAL_CHECKIN_SESSION,
    responseSecondsLeft: preferences.checkinGraceSeconds,
  });

  // Persist profile, preferences, guardians, and check-in history locally when enabled
  useEffect(() => {
    if (!preferences.localPersistenceEnabled) {
      clearLocalSafetyStorage();
      savePreferences(preferences);
      return;
    }
    saveProfile(profile);
  }, [preferences, profile]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    if (!preferences.localPersistenceEnabled) return;
    saveGuardians(guardians);
  }, [guardians, preferences.localPersistenceEnabled]);

  useEffect(() => {
    if (!preferences.localPersistenceEnabled) return;
    saveCheckInHistory(checkInHistory);
  }, [checkInHistory, preferences.localPersistenceEnabled]);

  // Fetch non-secret server SMS configuration summary
  useEffect(() => {
    let active = true;
    fetch('/api/emergency-sms/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SmsConfigSummary | null) => {
        if (active && data) setSmsConfig(data);
      })
      .catch(() => {
        // Ignore network error; SmartSosScreen displays readiness honestly when fetched
      });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup Web Audio siren on unmount
  useEffect(() => {
    return () => {
      stopEmergencySiren();
    };
  }, []);

  // Listen for Google Maps Platform quota exhaustion events
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Play 5-second cinematic intro once on app session start, respecting reduced-motion and emergency state
  useEffect(() => {
    if (!showLoader) return;

    const timer = window.setTimeout(() => {
      setShowLoader(false);
    }, 5000);

    const mediaQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (mediaQuery?.matches) {
      setShowLoader(false);
    }

    const handleMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setShowLoader(false);
      }
    };
    mediaQuery?.addEventListener?.('change', handleMotionChange);

    return () => {
      window.clearTimeout(timer);
      mediaQuery?.removeEventListener?.('change', handleMotionChange);
    };
  }, [showLoader]);

  // Never let the intro overlay delay or block active emergency SOS workflows
  useEffect(() => {
    if (showLoader && sosState.status !== 'idle') {
      setShowLoader(false);
    }
  }, [showLoader, sosState.status]);

  const appendLogs = useCallback(
    (
      entries: Array<
        Omit<AlertLogEntry, 'id' | 'timestamp' | 'simulated'> & { simulated?: boolean }
      >
    ) => {
      const stamp = nowTimeLabel();
      setAlertLogs((prev) => [
        ...entries.map((entry, idx) => ({
          ...entry,
          id: `log-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: stamp,
          simulated: entry.simulated ?? true,
        })),
        ...prev,
      ]);
    },
    []
  );

  const reverseGeocodeCoordinates = useCallback(async (lat: number, lng: number) => {
    try {
      const response = await fetch(
        `/api/reverse-geocode?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
      );
      const data = (await response.json().catch(() => ({}))) as {
        address?: string;
        fullAddress?: string;
        error?: string;
      };

      if (!response.ok || !data.address) {
        setLocation((prev) => {
          if (prev.latitude !== lat || prev.longitude !== lng) return prev;
          return {
            ...prev,
            addressStatus: 'error',
            addressError:
              data.error ||
              'Unable to look up street address right now. Coordinates and View on Map remain available.',
          };
        });
        return;
      }

      setLocation((prev) => {
        if (prev.latitude !== lat || prev.longitude !== lng) return prev;
        return {
          ...prev,
          address: data.address ?? null,
          fullAddress: data.fullAddress ?? data.address ?? null,
          addressStatus: 'ready',
          addressError: null,
        };
      });
    } catch {
      setLocation((prev) => {
        if (prev.latitude !== lat || prev.longitude !== lng) return prev;
        return {
          ...prev,
          addressStatus: 'error',
          addressError:
            'Network error while resolving street address. Your GPS coordinates and View on Map link are still active.',
        };
      });
    }
  }, []);

  const refreshLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocation({
        latitude: null,
        longitude: null,
        accuracyMeters: null,
        address: null,
        fullAddress: null,
        addressStatus: 'idle',
        addressError: null,
        isLoading: false,
        error: 'Geolocation is not supported by this browser or device.',
        errorCode: 'unsupported',
        permission: 'unavailable',
        lastUpdated: null,
      });
      return;
    }

    setLocation((prev) => ({
      ...prev,
      isLoading: true,
      error: null,
      errorCode: null,
    }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null;
        const stamp = nowTimeLabel();

        setLocation({
          latitude: lat,
          longitude: lng,
          accuracyMeters: acc,
          address: null,
          fullAddress: null,
          addressStatus: 'loading',
          addressError: null,
          isLoading: false,
          error: null,
          errorCode: null,
          permission: 'granted',
          lastUpdated: stamp,
        });

        void reverseGeocodeCoordinates(lat, lng);
      },
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        const timedOut = err.code === err.TIMEOUT;

        if (denied) {
          setLocation({
            latitude: null,
            longitude: null,
            accuracyMeters: null,
            address: null,
            fullAddress: null,
            addressStatus: 'idle',
            addressError: null,
            isLoading: false,
            error: 'Location permission was denied. SafeHer cannot read your GPS position without permission.',
            errorCode: 'denied',
            permission: 'denied',
            lastUpdated: null,
          });
          return;
        }

        setLocation((prev) => ({
          ...prev,
          isLoading: false,
          permission: 'unavailable',
          errorCode: timedOut ? 'timeout' : 'unavailable',
          error: timedOut
            ? 'GPS request timed out before a fix was obtained. Try again in an open area or tap Refresh Location.'
            : 'Unable to determine your device GPS location right now. Check location services and try again.',
        }));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }
    );
  }, [reverseGeocodeCoordinates]);

  // Check geolocation permission silently on mount and subscribe to live permission changes
  useEffect(() => {
    let active = true;
    let permStatus: PermissionStatus | null = null;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((result) => {
          if (!active) return;
          permStatus = result;
          setLocation((prev) => ({ ...prev, permission: result.state }));
          if (result.state === 'granted') {
            refreshLocation();
          }
          result.onchange = () => {
            if (!active) return;
            setLocation((prev) => ({
              ...prev,
              permission: result.state,
              error: result.state === 'granted' ? null : prev.error,
              errorCode: result.state === 'granted' ? null : prev.errorCode,
            }));
            if (result.state === 'granted') {
              refreshLocation();
            }
          };
        })
        .catch(() => {
          // Permissions API unsupported; keep prompt state until user requests location
        });
    }
    return () => {
      active = false;
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [refreshLocation]);

  const dispatchActiveSos = useCallback(
    (silent: boolean) => {
      const stamp = nowTimeLabel();
      const sessionId = `sos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const { primary, secondary, excluded } = resolveEscalationGuardians(guardians);
      const targetIds = new Set(
        [primary?.id, secondary?.id].filter((id): id is string => Boolean(id))
      );

      setSmsDispatch(null);
      setSmsDispatchError(null);
      setEscalationCallSession(null);

      const sosDuration = preferences.sosCountdownSeconds;
      setSosState({
        sessionId,
        status: 'active',
        ackSecondsLeft: sosDuration,
        silentMode: silent,
        sirenActive: false,
        activatedAt: stamp,
        cancelledAt: null,
        acknowledgedBy: null,
        shareOutcome: {
          status: 'none',
          method: null,
          sharedAt: null,
          recipientNames: [],
          detail: null,
        },
      });

      setGuardians((prev) =>
        prev.map((g) => {
          if (targetIds.has(g.id)) {
            const roleLabel =
              g.id === primary?.id ? 'Primary Guardian (1st Call)' : 'Secondary Guardian (2nd Call)';
            return {
              ...g,
              ackStatus: 'alert_sent',
              alertStatus: `${roleLabel} — escalates after ${sosDuration}s if uncancelled`,
              lastUpdated: stamp,
            };
          }
          return {
            ...g,
            ackStatus: 'standby',
            alertStatus: 'Excluded — SOS escalates only to Primary & Secondary',
            lastUpdated: stamp,
          };
        })
      );

      appendLogs([
        {
          channel: 'System Event',
          recipient:
            [primary?.name, secondary?.name].filter(Boolean).join(' & ') ||
            'No Primary/Secondary Guardians',
          message: `${silent ? 'Silent ' : ''}SOS ${sosDuration}s countdown started for ${profile.name}. At 00s without response, escalates ONLY to Primary (${primary?.name ?? 'None'}) then Secondary (${secondary?.name ?? 'None'}) with latest GPS.${
            excluded.length > 0
              ? ` ${excluded.length} other contact(s) will NOT be called or notified.`
              : ''
          }`,
          simulated: false,
        },
      ]);
    },
    [appendLogs, guardians, preferences.sosCountdownSeconds, profile.name]
  );

  const triggerBackendEmergencySms = useCallback(
    async (
      sessionId: string,
      stamp: string,
      mapsUrl: string | null,
      targetGuardians: GuardianContact[]
    ) => {
      if (targetGuardians.length === 0) {
        setSmsDispatchError(
          'No Primary or Secondary guardian configured in Guardian Circle. Add at least one Primary or Secondary guardian to share GPS alerts.'
        );
        return;
      }

      const idempotencyKey = `escalate-${sessionId}`;
      const nowIso = new Date().toISOString();

      // Immediately show Pending status for each selected recipient while server processes
      setSmsDispatchError(null);
      setSmsDispatch({
        dispatchId: 'pending',
        idempotencyKey,
        sosSessionId: sessionId,
        provider: 'msg91',
        mode: smsConfig?.mode ?? 'unconfigured',
        createdAt: nowIso,
        updatedAt: nowIso,
        smsPreview: `Preparing emergency SMS for ${profile.name} (${stamp})...`,
        mapsUrl,
        recipients: targetGuardians.map((g) => ({
          guardianId: g.id,
          guardianName: g.name,
          relationship: g.relationship,
          tier: g.tier,
          phoneMasked: g.phone.replace(/\d(?=\d{4})/g, '•'),
          consentGranted: Boolean(g.smsConsent),
          status: 'Pending',
          targetMode: smsConfig?.testMode ? 'test_number' : 'blocked',
          providerRequestId: null,
          reason: 'Sending request to secure backend SMS endpoint...',
          updatedAt: nowIso,
        })),
      });

      try {
        const response = await fetch('/api/emergency-sms/trigger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idempotencyKey,
            sosSessionId: sessionId,
            userName: profile.name,
            silentMode: sosState.silentMode,
            triggeredAt: stamp,
            location: {
              latitude: preferences.shareLiveCoordinatesInSos ? location.latitude : null,
              longitude: preferences.shareLiveCoordinatesInSos ? location.longitude : null,
              address: preferences.shareLiveCoordinatesInSos ? location.address : null,
              mapsUrl,
            },
            recipients: targetGuardians.map((g) => ({
              guardianId: g.id,
              name: g.name,
              relationship: g.relationship,
              phone: g.phone,
              tier: g.tier,
              smsConsent: Boolean(g.smsConsent),
              isDemo: Boolean(g.isDemo),
            })),
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as SmsDispatchRecord & {
          error?: string;
        };

        if (!response.ok || payload.error || !Array.isArray(payload.recipients)) {
          const errMsg =
            payload.error ||
            `Backend emergency SMS endpoint returned status ${response.status}.`;
          setSmsDispatchError(errMsg);
          setSmsDispatch((prev) =>
            prev
              ? {
                  ...prev,
                  updatedAt: new Date().toISOString(),
                  recipients: prev.recipients.map((r) => ({
                    ...r,
                    status: 'Failed',
                    reason: errMsg,
                    updatedAt: new Date().toISOString(),
                  })),
                }
              : null
          );
          return;
        }

        setSmsDispatch(payload);

        appendLogs(
          payload.recipients.map((r) => ({
            channel: 'Backend SMS',
            recipient: `${r.guardianName} (${r.tier})`,
            message: `[${r.status.toUpperCase()}] ${r.reason}`,
            mapsUrl: payload.mapsUrl,
            simulated: false,
          }))
        );
      } catch {
        const errMsg =
          'Network error reaching backend emergency SMS service. Use the Guardian dialler or manual GPS sharing below.';
        setSmsDispatchError(errMsg);
        setSmsDispatch((prev) =>
          prev
            ? {
                ...prev,
                updatedAt: new Date().toISOString(),
                recipients: prev.recipients.map((r) => ({
                  ...r,
                  status: 'Failed',
                  reason: errMsg,
                  updatedAt: new Date().toISOString(),
                })),
              }
            : null
        );
      }
    },
    [
      appendLogs,
      location.address,
      location.latitude,
      location.longitude,
      preferences.shareLiveCoordinatesInSos,
      profile.name,
      smsConfig?.mode,
      smsConfig?.testMode,
      sosState.silentMode,
    ]
  );

  const handleRefreshSmsStatus = useCallback(async () => {
    if (!smsDispatch?.dispatchId || smsDispatch.dispatchId === 'pending') return;
    setIsRefreshingSmsStatus(true);
    try {
      const response = await fetch(
        `/api/emergency-sms/status/${encodeURIComponent(smsDispatch.dispatchId)}`
      );
      if (response.ok) {
        const updated = (await response.json()) as SmsDispatchRecord;
        setSmsDispatch(updated);
      }
    } finally {
      setIsRefreshingSmsStatus(false);
    }
  }, [smsDispatch?.dispatchId]);

  const placeAndroidSecondaryCall = useCallback(
    async (sessionId: string, secondaryAttempt: GuardianCallAttemptState | null) => {
      const stamp = nowTimeLabel();
      if (!secondaryAttempt) {
        setEscalationCallSession((prev) =>
          prev && prev.sessionId === sessionId
            ? {
                ...prev,
                phase: 'completed_unanswered',
                primaryRemainingTimeoutSeconds: null,
              }
            : prev
        );
        return;
      }

      const callablePhone = sanitizeCallablePhone(secondaryAttempt.phone);
      const bridge = typeof window !== 'undefined' ? window.SafeHerAndroidCallBridge : undefined;
      if (!callablePhone || !bridge || typeof bridge.placeCall !== 'function') {
        setEscalationCallSession((prev) =>
          prev && prev.sessionId === sessionId
            ? {
                ...prev,
                phase: 'completed_unanswered',
                primaryRemainingTimeoutSeconds: null,
                secondary: prev.secondary
                  ? {
                      ...prev.secondary,
                      status: callablePhone ? 'busy_or_failed' : 'not_configured',
                      detail: callablePhone
                        ? 'Android call bridge unavailable when escalating to Secondary Guardian.'
                        : 'Secondary Guardian phone number is missing or invalid.',
                      updatedAt: stamp,
                    }
                  : null,
              }
            : prev
        );
        return;
      }

      setEscalationCallSession((prev) => {
        if (!prev || prev.sessionId !== sessionId || prev.phase === 'stopped_answered') {
          return prev;
        }
        return {
          ...prev,
          phase: 'calling_secondary',
          primaryRemainingTimeoutSeconds: null,
          secondary: prev.secondary
            ? {
                ...prev.secondary,
                status: 'dialing',
                detail: 'Primary Guardian did not answer — placing call via Android platform...',
                startedAt: stamp,
                updatedAt: stamp,
              }
            : null,
        };
      });

      try {
        const res = await bridge.placeCall({
          sessionId,
          guardianId: secondaryAttempt.guardianId,
          role: 'secondary',
          phone: callablePhone,
          timeoutSeconds: preferences.guardianCallTimeoutSeconds,
        });
        const doneStamp = nowTimeLabel();

        setEscalationCallSession((prev) => {
          if (!prev || prev.sessionId !== sessionId || prev.phase === 'stopped_answered') {
            return prev;
          }
          return {
            ...prev,
            phase: res.started ? 'calling_secondary' : 'completed_unanswered',
            secondary: prev.secondary
              ? {
                  ...prev.secondary,
                  status: res.started ? res.status : 'busy_or_failed',
                  detail: res.reason,
                  updatedAt: doneStamp,
                }
              : null,
          };
        });

        appendLogs([
          {
            channel: 'Android Call',
            recipient: `${secondaryAttempt.guardianName} (Secondary)`,
            message: res.started
              ? `Android placed emergency call to Secondary Guardian (${res.status}): ${res.reason}`
              : `Android Secondary Guardian call did not start: ${res.reason}`,
            simulated: false,
          },
        ]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Android Secondary Guardian call error.';
        setEscalationCallSession((prev) =>
          prev && prev.sessionId === sessionId
            ? {
                ...prev,
                phase: 'completed_unanswered',
                secondary: prev.secondary
                  ? {
                      ...prev.secondary,
                      status: 'busy_or_failed',
                      detail: msg,
                      updatedAt: nowTimeLabel(),
                    }
                  : null,
              }
            : prev
        );
      }
    },
    [appendLogs, preferences.guardianCallTimeoutSeconds]
  );

  const startGuardianCallEscalation = useCallback(
    async (
      sessionId: string,
      primary: GuardianContact | null,
      secondary: GuardianContact | null,
      excluded: GuardianContact[],
      timeoutSeconds: number,
      locationText: string,
      mapsUrl: string | null
    ) => {
      const stamp = nowTimeLabel();
      const platformInfo = await detectCallingPlatform();
      const primaryPhone = primary ? sanitizeCallablePhone(primary.phone) : null;
      const secondaryPhone = secondary ? sanitizeCallablePhone(secondary.phone) : null;

      const makeAttempt = (
        contact: GuardianContact | null,
        role: 'primary' | 'secondary',
        hasValidPhone: boolean
      ): GuardianCallAttemptState | null => {
        if (!contact) return null;
        return {
          guardianId: contact.id,
          guardianName: contact.name,
          relationship: contact.relationship,
          phone: contact.phone,
          role,
          status: !hasValidPhone
            ? 'not_configured'
            : platformInfo.autoCallingSupported
              ? 'queued'
              : 'unsupported_browser',
          detail: !hasValidPhone
            ? 'Phone number is missing or invalid.'
            : platformInfo.autoCallingSupported
              ? role === 'primary'
                ? 'Initiating Android call...'
                : `Standby — called if Primary does not answer within ${timeoutSeconds}s`
              : role === 'primary'
                ? 'Browser cannot auto-call without user interaction. Tap Call Primary Guardian below to open phone dialler.'
                : `Browser cannot auto-call without user interaction. Tap Call Secondary Guardian below if Primary does not answer (${timeoutSeconds}s timeout).`,
          startedAt: null,
          updatedAt: stamp,
        };
      };

      const initialPrimary = makeAttempt(primary, 'primary', Boolean(primaryPhone));
      const initialSecondary = makeAttempt(secondary, 'secondary', Boolean(secondaryPhone));

      const baseSession: EscalationCallSession = {
        sessionId,
        platform: platformInfo.platform,
        autoCallingSupported: platformInfo.autoCallingSupported,
        platformReason: platformInfo.reason,
        phase: platformInfo.autoCallingSupported ? 'calling_primary' : 'browser_manual_only',
        timeoutSeconds,
        primaryRemainingTimeoutSeconds:
          platformInfo.autoCallingSupported && initialPrimary && primaryPhone ? timeoutSeconds : null,
        primary: initialPrimary,
        secondary: initialSecondary,
        excludedContactNames: excluded.map((c) => c.name),
        stoppedByGuardianName: null,
        gpsSharedAt: stamp,
        gpsShareSummary: locationText,
      };

      setEscalationCallSession(baseSession);

      // On Android native bridge, also forward GPS location SMS if bridge provides it
      const bridge = typeof window !== 'undefined' ? window.SafeHerAndroidCallBridge : undefined;
      if (
        platformInfo.platform === 'android_native' &&
        bridge &&
        typeof bridge.shareLocationSms === 'function'
      ) {
        const targetPhones = [primaryPhone, secondaryPhone].filter((p): p is string => Boolean(p));
        if (targetPhones.length > 0) {
          const msg = `SafeHer Emergency SOS (${profile.name}) at ${stamp}. Latest GPS: ${locationText}.${mapsUrl ? ` Map: ${mapsUrl}` : ''}`;
          try {
            const smsRes = await bridge.shareLocationSms({ phones: targetPhones, message: msg });
            appendLogs([
              {
                channel: 'Android Call',
                recipient: [primary?.name, secondary?.name].filter(Boolean).join(' & '),
                message: smsRes.reason,
                mapsUrl,
                simulated: false,
              },
            ]);
          } catch {
            // Fall through cleanly to backend SMS & manual share UI
          }
        }
      }

      if (!platformInfo.autoCallingSupported || !bridge || typeof bridge.placeCall !== 'function') {
        appendLogs([
          {
            channel: 'System Event',
            recipient:
              [primary?.name, secondary?.name].filter(Boolean).join(' & ') || 'Guardian Circle',
            message: `Auto-calling not executed in browser (${platformInfo.reason}). Ready for user-initiated dialler calls and GPS share for Primary & Secondary Guardians only.`,
            mapsUrl,
            simulated: false,
          },
        ]);
        return;
      }

      // Android native platform supports automatic sequential calling
      if (!primary || !primaryPhone || !initialPrimary) {
        appendLogs([
          {
            channel: 'Android Call',
            recipient: 'Primary Guardian',
            message: 'Primary Guardian missing or invalid phone — escalating directly to Secondary Guardian.',
            simulated: false,
          },
        ]);
        await placeAndroidSecondaryCall(sessionId, initialSecondary);
        return;
      }

      setEscalationCallSession((prev) =>
        prev && prev.sessionId === sessionId
          ? {
              ...prev,
              phase: 'calling_primary',
              primary: prev.primary
                ? {
                    ...prev.primary,
                    status: 'dialing',
                    detail: `Placing automatic call via Android (${timeoutSeconds}s answer timeout)...`,
                    startedAt: stamp,
                    updatedAt: stamp,
                  }
                : null,
            }
          : prev
      );

      try {
        const result = await bridge.placeCall({
          sessionId,
          guardianId: primary.id,
          role: 'primary',
          phone: primaryPhone,
          timeoutSeconds,
        });
        const afterStamp = nowTimeLabel();

        if (!result.started) {
          setEscalationCallSession((prev) =>
            prev && prev.sessionId === sessionId
              ? {
                  ...prev,
                  primaryRemainingTimeoutSeconds: null,
                  primary: prev.primary
                    ? {
                        ...prev.primary,
                        status: 'busy_or_failed',
                        detail: result.reason,
                        updatedAt: afterStamp,
                      }
                    : null,
                }
              : prev
          );
          appendLogs([
            {
              channel: 'Android Call',
              recipient: `${primary.name} (Primary)`,
              message: `Primary Guardian call failed to start (${result.reason}). Escalating to Secondary Guardian.`,
              simulated: false,
            },
          ]);
          await placeAndroidSecondaryCall(sessionId, initialSecondary);
          return;
        }

        setEscalationCallSession((prev) =>
          prev && prev.sessionId === sessionId
            ? {
                ...prev,
                primary: prev.primary
                  ? {
                      ...prev.primary,
                      status: result.status,
                      detail: result.reason,
                      updatedAt: afterStamp,
                    }
                  : null,
              }
            : prev
        );

        appendLogs([
          {
            channel: 'Android Call',
            recipient: `${primary.name} (Primary)`,
            message: `Android initiated automatic call (${result.status}). Timeout to Secondary: ${timeoutSeconds}s.`,
            simulated: false,
          },
        ]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Android Primary Guardian call error.';
        setEscalationCallSession((prev) =>
          prev && prev.sessionId === sessionId
            ? {
                ...prev,
                primaryRemainingTimeoutSeconds: null,
                primary: prev.primary
                  ? {
                      ...prev.primary,
                      status: 'busy_or_failed',
                      detail: msg,
                      updatedAt: nowTimeLabel(),
                    }
                  : null,
              }
            : prev
        );
        await placeAndroidSecondaryCall(sessionId, initialSecondary);
      }
    },
    [appendLogs, placeAndroidSecondaryCall, profile.name]
  );

  const triggerEscalation = useCallback(() => {
    const stamp = nowTimeLabel();
    const shouldPlaySiren = preferences.autoSirenOnEscalation && !sosState.silentMode;
    let sirenOn = sosState.sirenActive;
    if (shouldPlaySiren && !sirenOn) {
      sirenOn = startEmergencySiren();
    }

    if (
      preferences.autoRefreshGpsOnEmergency &&
      !location.isLoading &&
      location.permission !== 'denied'
    ) {
      refreshLocation();
    }

    const sessionId =
      sosState.sessionId || `sos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const { primary, secondary, excluded } = resolveEscalationGuardians(guardians);
    const escalationTargets = [primary, secondary].filter(
      (g): g is GuardianContact => Boolean(g)
    );
    const targetIds = new Set(escalationTargets.map((g) => g.id));

    const locationText = formatLocationSummary(
      location,
      preferences.shareLiveCoordinatesInSos
    );
    const mapsUrl =
      preferences.shareLiveCoordinatesInSos &&
      location.latitude !== null &&
      location.longitude !== null
        ? buildGoogleMapsUrl(location.latitude, location.longitude)
        : null;

    setSosState((prev) => ({
      ...prev,
      sessionId,
      status: 'escalated',
      ackSecondsLeft: 0,
      sirenActive: sirenOn,
    }));

    setGuardians((prev) =>
      prev.map((g) => {
        if (g.ackStatus === 'acknowledged') return g;
        if (targetIds.has(g.id)) {
          return {
            ...g,
            ackStatus: 'escalated',
            alertStatus:
              g.id === primary?.id
                ? '30s expired — Primary escalation active'
                : '30s expired — Secondary backup & GPS target',
            lastUpdated: stamp,
          };
        }
        return {
          ...g,
          ackStatus: 'standby',
          alertStatus: 'Not called or notified (SOS targets Primary & Secondary only)',
          lastUpdated: stamp,
        };
      })
    );

    appendLogs([
      {
        channel: 'System Event',
        recipient:
          escalationTargets.map((g) => `${g.name} (${g.tier})`).join(' & ') ||
          'No Primary/Secondary Guardians',
        message: `${preferences.sosCountdownSeconds}s SOS countdown expired for ${profile.name} without response. Latest GPS (${locationText}) shared strictly with Primary & Secondary Guardians only.${
          excluded.length > 0
            ? ` Excluded ${excluded.length} other contact(s) from calling and notifications.`
            : ''
        }`,
        mapsUrl,
        simulated: false,
      },
    ]);

    void triggerBackendEmergencySms(sessionId, stamp, mapsUrl, escalationTargets);
    void startGuardianCallEscalation(
      sessionId,
      primary,
      secondary,
      excluded,
      preferences.guardianCallTimeoutSeconds,
      locationText,
      mapsUrl
    );
  }, [
    appendLogs,
    guardians,
    location,
    preferences.autoRefreshGpsOnEmergency,
    preferences.autoSirenOnEscalation,
    preferences.guardianCallTimeoutSeconds,
    preferences.shareLiveCoordinatesInSos,
    preferences.sosCountdownSeconds,
    profile.name,
    refreshLocation,
    sosState.sessionId,
    sosState.silentMode,
    sosState.sirenActive,
    startGuardianCallEscalation,
    triggerBackendEmergencySms,
  ]);

  // SOS 30-second countdown timer -> auto-transitions to Emergency Escalation on 0
  useEffect(() => {
    if (sosState.status !== 'active' || sosState.acknowledgedBy) return;

    const timer = window.setInterval(() => {
      if (sosState.ackSecondsLeft <= 1) {
        triggerEscalation();
      } else {
        setSosState((prev) => ({
          ...prev,
          ackSecondsLeft: prev.ackSecondsLeft - 1,
        }));
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    sosState.ackSecondsLeft,
    sosState.acknowledgedBy,
    sosState.status,
    triggerEscalation,
  ]);

  // Android-only Primary Guardian answer timeout -> auto-escalates to Secondary Guardian
  useEffect(() => {
    if (
      sosState.status !== 'escalated' ||
      sosState.acknowledgedBy ||
      !escalationCallSession ||
      !escalationCallSession.autoCallingSupported ||
      escalationCallSession.phase !== 'calling_primary' ||
      escalationCallSession.primaryRemainingTimeoutSeconds === null
    ) {
      return;
    }

    const sessionId = escalationCallSession.sessionId;
    const timeoutSeconds = escalationCallSession.timeoutSeconds;

    const timer = window.setInterval(() => {
      setEscalationCallSession((prev) => {
        if (
          !prev ||
          prev.sessionId !== sessionId ||
          prev.phase !== 'calling_primary' ||
          prev.primaryRemainingTimeoutSeconds === null
        ) {
          return prev;
        }

        if (prev.primaryRemainingTimeoutSeconds <= 1) {
          const stamp = nowTimeLabel();
          return {
            ...prev,
            primaryRemainingTimeoutSeconds: 0,
            primary: prev.primary
              ? {
                  ...prev.primary,
                  status: 'no_answer',
                  detail: `No answer within ${timeoutSeconds}s timeout.`,
                  updatedAt: stamp,
                }
              : null,
          };
        }

        return {
          ...prev,
          primaryRemainingTimeoutSeconds: prev.primaryRemainingTimeoutSeconds - 1,
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    escalationCallSession?.autoCallingSupported,
    escalationCallSession?.phase,
    escalationCallSession?.primaryRemainingTimeoutSeconds,
    escalationCallSession?.sessionId,
    escalationCallSession?.timeoutSeconds,
    sosState.acknowledgedBy,
    sosState.status,
  ]);

  // Trigger Secondary Guardian call immediately when Primary timeout reaches 0
  useEffect(() => {
    if (
      sosState.status !== 'escalated' ||
      sosState.acknowledgedBy ||
      !escalationCallSession ||
      !escalationCallSession.autoCallingSupported ||
      escalationCallSession.phase !== 'calling_primary' ||
      escalationCallSession.primaryRemainingTimeoutSeconds !== 0
    ) {
      return;
    }

    const { sessionId, primary, secondary, timeoutSeconds } = escalationCallSession;
    const bridge = typeof window !== 'undefined' ? window.SafeHerAndroidCallBridge : undefined;
    if (primary && bridge && typeof bridge.cancelCall === 'function') {
      try {
        void bridge.cancelCall(sessionId, primary.guardianId);
      } catch {
        // Ignore bridge cleanup error
      }
    }

    appendLogs([
      {
        channel: 'Android Call',
        recipient: `${primary?.guardianName ?? 'Primary Guardian'} (Primary)`,
        message: `Primary Guardian did not answer within ${timeoutSeconds}s. Escalating automatic call to Secondary Guardian.`,
        simulated: false,
      },
    ]);

    void placeAndroidSecondaryCall(sessionId, secondary);
  }, [
    appendLogs,
    escalationCallSession,
    placeAndroidSecondaryCall,
    sosState.acknowledgedBy,
    sosState.status,
  ]);

  const handleStopCallingGuardianAck = useCallback(
    (guardianId: string, source: 'answered' | 'acknowledged') => {
      const contact = guardians.find((g) => g.id === guardianId);
      if (!contact) return;
      const stamp = nowTimeLabel();

      stopEmergencySiren();

      if (escalationCallSession && escalationCallSession.autoCallingSupported) {
        const bridge = typeof window !== 'undefined' ? window.SafeHerAndroidCallBridge : undefined;
        if (bridge && typeof bridge.cancelCall === 'function') {
          if (
            escalationCallSession.primary &&
            escalationCallSession.primary.guardianId !== guardianId &&
            (escalationCallSession.primary.status === 'dialing' ||
              escalationCallSession.primary.status === 'ringing')
          ) {
            try {
              void bridge.cancelCall(
                escalationCallSession.sessionId,
                escalationCallSession.primary.guardianId
              );
            } catch {
              // Ignore cancel errors
            }
          }
          if (
            escalationCallSession.secondary &&
            escalationCallSession.secondary.guardianId !== guardianId &&
            (escalationCallSession.secondary.status === 'dialing' ||
              escalationCallSession.secondary.status === 'ringing')
          ) {
            try {
              void bridge.cancelCall(
                escalationCallSession.sessionId,
                escalationCallSession.secondary.guardianId
              );
            } catch {
              // Ignore cancel errors
            }
          }
        }
      }

      setEscalationCallSession((prev) => {
        if (!prev) return prev;
        const updateLeg = (leg: GuardianCallAttemptState | null) => {
          if (!leg) return null;
          if (leg.guardianId === guardianId) {
            return {
              ...leg,
              status: 'answered' as const,
              detail:
                source === 'answered'
                  ? `Confirmed answered at ${stamp} — further calling stopped.`
                  : `Emergency acknowledged at ${stamp} — further calling stopped.`,
              updatedAt: stamp,
            };
          }
          if (leg.status === 'answered') return leg;
          return {
            ...leg,
            status: 'stopped' as const,
            detail: `Stopped — ${contact.name} confirmed the emergency.`,
            updatedAt: stamp,
          };
        };

        return {
          ...prev,
          phase: 'stopped_answered',
          primaryRemainingTimeoutSeconds: null,
          stoppedByGuardianName: contact.name,
          primary: updateLeg(prev.primary),
          secondary: updateLeg(prev.secondary),
        };
      });

      setGuardians((prev) =>
        prev.map((g) =>
          g.id === guardianId
            ? {
                ...g,
                ackStatus: 'acknowledged',
                alertStatus:
                  source === 'answered'
                    ? 'Answered / confirmed emergency — calling stopped'
                    : 'Acknowledged alert — calling stopped',
                lastUpdated: stamp,
              }
            : g
        )
      );

      setSosState((prev) => ({
        ...prev,
        sirenActive: false,
        acknowledgedBy: contact.name,
      }));

      appendLogs([
        {
          channel: source === 'answered' ? 'System Event' : 'Simulated Push',
          recipient: contact.name,
          message:
            source === 'answered'
              ? `${contact.name} answered / confirmed the emergency at ${stamp}. Stopped all further guardian calling.`
              : `[SIMULATED ACK] ${contact.name} acknowledged the alert at ${stamp}. Stopped further calling and paused escalation.`,
          simulated: source !== 'answered',
        },
      ]);
    },
    [appendLogs, escalationCallSession, guardians]
  );

  // Listen to real call state transitions emitted by the native Android telephony bridge
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleAndroidCallStatus = (event: Event) => {
      const detail = (event as CustomEvent<AndroidCallBridgeEventDetail>).detail;
      if (!detail || !detail.guardianId || !detail.status) return;

      const stamp = nowTimeLabel();
      let shouldEscalateSecondary = false;
      let escalationTargetSessionId = '';
      let escalationSecondaryAttempt: GuardianCallAttemptState | null = null;
      let answeredGuardianId: string | null = null;

      setEscalationCallSession((prev) => {
        if (!prev) return prev;
        if (detail.sessionId && detail.sessionId !== prev.sessionId) return prev;
        if (prev.phase === 'stopped_answered' || prev.phase === 'cancelled') return prev;

        const isPrimary = prev.primary?.guardianId === detail.guardianId;
        const isSecondary = prev.secondary?.guardianId === detail.guardianId;
        if (!isPrimary && !isSecondary) return prev;

        if (detail.status === 'answered') {
          answeredGuardianId = detail.guardianId;
          return {
            ...prev,
            phase: 'stopped_answered',
            primaryRemainingTimeoutSeconds: null,
            stoppedByGuardianName: isPrimary
              ? prev.primary?.guardianName ?? null
              : prev.secondary?.guardianName ?? null,
            primary:
              isPrimary && prev.primary
                ? {
                    ...prev.primary,
                    status: 'answered',
                    detail: detail.detail || 'Call answered by Primary Guardian.',
                    updatedAt: stamp,
                  }
                : prev.primary,
            secondary:
              isSecondary && prev.secondary
                ? {
                    ...prev.secondary,
                    status: 'answered',
                    detail: detail.detail || 'Call answered by Secondary Guardian.',
                    updatedAt: stamp,
                  }
                : prev.secondary && prev.secondary.status !== 'answered'
                  ? {
                      ...prev.secondary,
                      status: 'stopped',
                      detail: 'Stopped — Primary Guardian answered.',
                      updatedAt: stamp,
                    }
                  : prev.secondary,
          };
        }

        if (
          isPrimary &&
          prev.phase === 'calling_primary' &&
          (detail.status === 'no_answer' || detail.status === 'busy_or_failed')
        ) {
          shouldEscalateSecondary = true;
          escalationTargetSessionId = prev.sessionId;
          escalationSecondaryAttempt = prev.secondary;
          return {
            ...prev,
            primaryRemainingTimeoutSeconds: null,
            primary: prev.primary
              ? {
                  ...prev.primary,
                  status: detail.status,
                  detail: detail.detail || 'Primary Guardian did not answer.',
                  updatedAt: stamp,
                }
              : null,
          };
        }

        if (
          isSecondary &&
          prev.phase === 'calling_secondary' &&
          (detail.status === 'no_answer' || detail.status === 'busy_or_failed')
        ) {
          return {
            ...prev,
            phase: 'completed_unanswered',
            secondary: prev.secondary
              ? {
                  ...prev.secondary,
                  status: detail.status,
                  detail: detail.detail || 'Secondary Guardian did not answer.',
                  updatedAt: stamp,
                }
              : null,
          };
        }

        return {
          ...prev,
          primary:
            isPrimary && prev.primary
              ? {
                  ...prev.primary,
                  status: detail.status,
                  detail: detail.detail || prev.primary.detail,
                  updatedAt: stamp,
                }
              : prev.primary,
          secondary:
            isSecondary && prev.secondary
              ? {
                  ...prev.secondary,
                  status: detail.status,
                  detail: detail.detail || prev.secondary.detail,
                  updatedAt: stamp,
                }
              : prev.secondary,
        };
      });

      if (answeredGuardianId) {
        handleStopCallingGuardianAck(answeredGuardianId, 'answered');
      } else if (shouldEscalateSecondary && escalationTargetSessionId) {
        void placeAndroidSecondaryCall(escalationTargetSessionId, escalationSecondaryAttempt);
      }
    };

    window.addEventListener('safeher-android-call-status', handleAndroidCallStatus);
    return () => {
      window.removeEventListener('safeher-android-call-status', handleAndroidCallStatus);
    };
  }, [handleStopCallingGuardianAck, placeAndroidSecondaryCall]);

  const appendCheckInHistory = useCallback(
    (
      session: CheckInSession,
      outcome: CheckInHistoryEntry['outcome'],
      alertDeliveryMode: CheckInHistoryEntry['alertDeliveryMode'],
      notifiedGuardianNames: string[],
      gpsSummary: string | null,
      mapsUrl: string | null
    ) => {
      const entryId = session.id || `checkin-${Date.now()}`;
      const newEntry: CheckInHistoryEntry = {
        id: entryId,
        destination: session.destination || 'Destination',
        destinationAddress: session.destinationPlace?.address || null,
        transportMode: session.transportMode,
        startedAt: session.startedAt || nowTimeLabel(),
        expectedArrivalAt: session.expectedArrivalAt || nowTimeLabel(),
        endedAt: nowTimeLabel(),
        outcome,
        extendedMinutes: session.extendedMinutesTotal,
        alertDeliveryMode,
        notifiedGuardianNames,
        gpsSummary,
        mapsUrl,
      };
      setCheckInHistory((prev) => {
        const filtered = prev.filter((item) => item.id !== entryId);
        return [newEntry, ...filtered].slice(0, 20);
      });
    },
    []
  );

  const sendBrowserReminderNotification = useCallback(
    (title: string, body: string) => {
      if (!preferences.browserNotificationsEnabled) return;
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission === 'granted') {
        try {
          new Notification(title, { body });
        } catch {
          // Ignore browser notification failure
        }
      }
    },
    [preferences.browserNotificationsEnabled]
  );

  const triggerMissedCheckInEscalation = useCallback(async () => {
    const stamp = nowTimeLabel();
    if (
      preferences.autoRefreshGpsOnEmergency &&
      !location.isLoading &&
      location.permission !== 'denied'
    ) {
      refreshLocation();
    }

    const { primary, secondary, excluded } = resolveEscalationGuardians(guardians);
    const targetGuardians = [primary, secondary].filter(
      (g): g is GuardianContact => Boolean(g)
    );
    const targetIds = new Set(targetGuardians.map((g) => g.id));
    const targetNames = targetGuardians.map((g) => `${g.name} (${g.tier})`);
    const excludedNames = excluded.map((g) => g.name);

    const hasLiveGps = location.latitude !== null && location.longitude !== null;
    const effectiveLat = hasLiveGps
      ? location.latitude
      : checkIn.startLocation?.latitude ?? null;
    const effectiveLng = hasLiveGps
      ? location.longitude
      : checkIn.startLocation?.longitude ?? null;
    const effectiveAddress = hasLiveGps
      ? location.address
      : checkIn.startLocation?.address ?? null;

    const gpsSummary =
      preferences.shareLiveCoordinatesInSos &&
      effectiveLat !== null &&
      effectiveLng !== null
        ? `${effectiveAddress ? `${effectiveAddress} · ` : ''}${effectiveLat.toFixed(5)}, ${effectiveLng.toFixed(5)}`
        : preferences.shareLiveCoordinatesInSos
          ? 'No GPS coordinates available'
          : 'Coordinates withheld per privacy setting';

    const mapsUrl =
      preferences.shareLiveCoordinatesInSos &&
      effectiveLat !== null &&
      effectiveLng !== null
        ? buildGoogleMapsUrl(effectiveLat, effectiveLng)
        : null;

    const sessionId =
      checkIn.id || `checkin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    setCheckIn((prev) => ({
      ...prev,
      id: sessionId,
      active: false,
      remainingSeconds: 0,
      responseSecondsLeft: 0,
      status: 'missed',
      guardianIds: targetGuardians.map((g) => g.id),
      excludedGuardianNames: excludedNames,
    }));

    setGuardians((curr) =>
      curr.map((g) => {
        if (targetIds.has(g.id)) {
          return {
            ...g,
            ackStatus: 'escalated',
            alertStatus: `Check-In overdue (${g.tier}) — latest GPS prepared`,
            lastUpdated: stamp,
          };
        }
        return {
          ...g,
          ackStatus: 'standby',
          alertStatus:
            'Not called or notified (Smart Check-In escalates to Primary & Secondary only)',
          lastUpdated: stamp,
        };
      })
    );

    if (targetGuardians.length === 0) {
      const errMsg =
        'No Primary or Secondary guardian configured in Guardian Circle. Local alert state logged only.';
      setCheckIn((prev) => ({
        ...prev,
        alertDeliveryMode: 'local_simulated',
        smsDispatch: null,
        smsDispatchError: errMsg,
      }));
      appendCheckInHistory(
        { ...checkIn, id: sessionId },
        'missed_escalated',
        'local_simulated',
        [],
        gpsSummary,
        mapsUrl
      );
      return;
    }

    let deliveryMode: 'backend_sms' | 'local_simulated' = 'local_simulated';
    let dispatchPayload: SmsDispatchRecord | null = null;
    let dispatchErr: string | null = null;

    try {
      const response = await fetch('/api/emergency-sms/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: `checkin-${sessionId}`,
          sosSessionId: sessionId,
          userName: profile.name,
          silentMode: true,
          triggeredAt: stamp,
          location: {
            latitude: preferences.shareLiveCoordinatesInSos ? effectiveLat : null,
            longitude: preferences.shareLiveCoordinatesInSos ? effectiveLng : null,
            address: preferences.shareLiveCoordinatesInSos ? effectiveAddress : null,
            mapsUrl,
          },
          recipients: targetGuardians.map((g) => ({
            guardianId: g.id,
            name: g.name,
            relationship: g.relationship,
            phone: g.phone,
            tier: g.tier,
            smsConsent: Boolean(g.smsConsent),
            isDemo: Boolean(g.isDemo),
          })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as SmsDispatchRecord & {
        error?: string;
      };

      if (response.ok && Array.isArray(payload.recipients) && !payload.error) {
        dispatchPayload = payload;
        const anyRealSubmission = payload.recipients.some(
          (r) =>
            r.status === 'Submitted' ||
            r.status === 'Delivered' ||
            r.status === 'Pending'
        );
        deliveryMode = anyRealSubmission ? 'backend_sms' : 'local_simulated';
        if (!anyRealSubmission) {
          dispatchErr =
            'Backend SMS gateway did not submit live carrier messages (see recipient statuses below). Marked as SIMULATED LOCAL ALERT.';
        }
      } else {
        dispatchErr =
          payload.error ||
          `Backend SMS service returned status ${response.status}. Marked as SIMULATED LOCAL ALERT.`;
      }
    } catch {
      dispatchErr =
        'Backend SMS endpoint unreachable. Marked as SIMULATED LOCAL ALERT (not sent to carriers).';
    }

    setCheckIn((prev) => ({
      ...prev,
      alertDeliveryMode: deliveryMode,
      smsDispatch: dispatchPayload,
      smsDispatchError: dispatchErr,
    }));

    setGuardians((curr) =>
      curr.map((g) => {
        if (!targetIds.has(g.id)) return g;
        return {
          ...g,
          ackStatus: 'escalated',
          alertStatus:
            deliveryMode === 'backend_sms'
              ? `Missed Check-In SMS submitted (${g.tier}) · ${stamp}`
              : `Missed Check-In SIMULATED locally (${g.tier}) · ${stamp}`,
          lastUpdated: stamp,
        };
      })
    );

    if (deliveryMode === 'backend_sms' && dispatchPayload) {
      appendLogs(
        dispatchPayload.recipients.map((r) => ({
          channel: 'Backend SMS',
          recipient: `${r.guardianName} (${r.tier})`,
          message: `Missed Check-In for "${checkIn.destination}" (${profile.name}). [${r.status.toUpperCase()}] ${r.reason} GPS: ${gpsSummary}.`,
          mapsUrl,
          simulated: false,
        }))
      );
    } else {
      appendLogs([
        {
          channel: 'Simulated SMS',
          recipient: targetNames.join(' & '),
          message: `[SIMULATED LOCAL ALERT - NOT SENT TO CARRIERS] ${profile.name} did not confirm arrival for "${checkIn.destination}" within 30s. Escalated strictly to Primary & Secondary Guardians only. Latest GPS: ${gpsSummary}.${
            excludedNames.length > 0
              ? ` Excluded ${excludedNames.length} other contact(s).`
              : ''
          }`,
          mapsUrl,
          simulated: true,
        },
      ]);
    }

    appendCheckInHistory(
      { ...checkIn, id: sessionId },
      'missed_escalated',
      deliveryMode,
      targetNames,
      gpsSummary,
      mapsUrl
    );
  }, [
    appendCheckInHistory,
    appendLogs,
    checkIn,
    guardians,
    location,
    preferences.autoRefreshGpsOnEmergency,
    preferences.shareLiveCoordinatesInSos,
    profile.name,
    refreshLocation,
  ]);

  // Smart Check-In 1-second Timer (in_progress -> automatic reminder -> configured response countdown -> optional Primary/Secondary escalation)
  useEffect(() => {
    if (
      !checkIn.active ||
      (checkIn.status !== 'in_progress' && checkIn.status !== 'awaiting_response')
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      if (checkIn.status === 'in_progress') {
        const nextRemaining = checkIn.remainingSeconds - 1;
        const leadSeconds = Math.max(15, preferences.checkinReminderLeadMinutes * 60);
        const reminderThreshold =
          checkIn.totalSeconds <= 60 ? 5 : Math.min(leadSeconds, Math.max(15, checkIn.totalSeconds - 15));

        if (nextRemaining <= 0) {
          if (preferences.arrivalReminderSoundEnabled) {
            playArrivalReminderChime(true);
          }
          sendBrowserReminderNotification(
            'SafeHer Arrival Check-In',
            `Expected arrival at ${checkIn.destination}. Confirm you are safe within ${preferences.checkinGraceSeconds} seconds.`
          );
          setCheckIn((prev) => ({
            ...prev,
            remainingSeconds: 0,
            responseSecondsLeft: preferences.checkinGraceSeconds,
            status: 'awaiting_response',
            reminderTriggered: true,
            reminderAtLabel: prev.reminderAtLabel || nowTimeLabel(),
          }));
          return;
        }

        const shouldTriggerReminder =
          preferences.autoArrivalReminderEnabled &&
          !checkIn.reminderTriggered &&
          nextRemaining <= reminderThreshold;
        if (shouldTriggerReminder) {
          if (preferences.arrivalReminderSoundEnabled) {
            playArrivalReminderChime(false);
          }
          sendBrowserReminderNotification(
            'SafeHer Arrival Reminder',
            `Arriving at ${checkIn.destination} soon (${nextRemaining}s left). Confirm Safe Arrival when you arrive.`
          );
        }

        setCheckIn((prev) => {
          if (!prev.active || prev.status !== 'in_progress') return prev;
          return {
            ...prev,
            remainingSeconds: Math.max(0, prev.remainingSeconds - 1),
            reminderTriggered: prev.reminderTriggered || shouldTriggerReminder,
            reminderAtLabel:
              prev.reminderAtLabel || (shouldTriggerReminder ? nowTimeLabel() : null),
          };
        });
        return;
      }

      if (checkIn.status === 'awaiting_response') {
        if (checkIn.responseSecondsLeft <= 1) {
          if (preferences.autoEscalateMissedCheckIn) {
            void triggerMissedCheckInEscalation();
          } else {
            if (preferences.arrivalReminderSoundEnabled) {
              playArrivalReminderChime(true);
            }
            sendBrowserReminderNotification(
              'SafeHer Check-In Confirmation Needed',
              `Arrival confirmation for ${checkIn.destination} is overdue. Tap Safe Arrival or escalate manually.`
            );
            setCheckIn((prev) => {
              if (!prev.active || prev.status !== 'awaiting_response') return prev;
              return {
                ...prev,
                responseSecondsLeft: 0,
              };
            });
          }
        } else {
          setCheckIn((prev) => {
            if (!prev.active || prev.status !== 'awaiting_response') return prev;
            return {
              ...prev,
              responseSecondsLeft: prev.responseSecondsLeft - 1,
            };
          });
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    checkIn.active,
    checkIn.destination,
    checkIn.remainingSeconds,
    checkIn.reminderTriggered,
    checkIn.responseSecondsLeft,
    checkIn.status,
    checkIn.totalSeconds,
    preferences.arrivalReminderSoundEnabled,
    preferences.autoArrivalReminderEnabled,
    preferences.autoEscalateMissedCheckIn,
    preferences.checkinGraceSeconds,
    preferences.checkinReminderLeadMinutes,
    sendBrowserReminderNotification,
    triggerMissedCheckInEscalation,
  ]);

  const handleStartSos = useCallback(
    (silent?: boolean) => {
      setActiveScreen('sos');
      if (
        preferences.autoRefreshGpsOnEmergency &&
        !location.isLoading &&
        location.permission !== 'denied'
      ) {
        refreshLocation();
      }
      if (sosState.status === 'active' || sosState.status === 'escalated') {
        return;
      }
      const useSilent = silent ?? preferences.defaultSilentSos;
      dispatchActiveSos(useSilent);
    },
    [
      dispatchActiveSos,
      location.isLoading,
      location.permission,
      preferences.autoRefreshGpsOnEmergency,
      preferences.defaultSilentSos,
      refreshLocation,
      sosState.status,
    ]
  );

  const handleGuardianDiallerOpened = useCallback(
    (guardianId: string) => {
      const contact = guardians.find((g) => g.id === guardianId);
      if (!contact) return;
      const stamp = nowTimeLabel();

      setEscalationCallSession((prev) => {
        if (!prev) return prev;
        const updateLeg = (leg: GuardianCallAttemptState | null) =>
          leg && leg.guardianId === guardianId
            ? {
                ...leg,
                status: 'dialler_opened' as const,
                detail:
                  'Phone dialler opened via user tap — confirm call on your device (browsers cannot detect call answer).',
                startedAt: leg.startedAt || stamp,
                updatedAt: stamp,
              }
            : leg;
        return {
          ...prev,
          primary: updateLeg(prev.primary),
          secondary: updateLeg(prev.secondary),
        };
      });

      appendLogs([
        {
          channel: 'Guardian Dialler',
          recipient: `${contact.name} (${contact.tier})`,
          message: `Opened device phone dialler for ${contact.name} (${contact.phone}). Browsers cannot place calls without user tap or detect answer status.`,
          simulated: false,
        },
      ]);
    },
    [appendLogs, guardians]
  );

  const handleCancelOrResolveSos = () => {
    stopEmergencySiren();
    const stamp = nowTimeLabel();
    const wasCountdownActive = sosState.status === 'active';

    if (escalationCallSession && escalationCallSession.autoCallingSupported) {
      const bridge = typeof window !== 'undefined' ? window.SafeHerAndroidCallBridge : undefined;
      if (bridge && typeof bridge.cancelCall === 'function') {
        if (escalationCallSession.primary) {
          try {
            void bridge.cancelCall(
              escalationCallSession.sessionId,
              escalationCallSession.primary.guardianId
            );
          } catch {
            // Ignore cleanup error
          }
        }
        if (escalationCallSession.secondary) {
          try {
            void bridge.cancelCall(
              escalationCallSession.sessionId,
              escalationCallSession.secondary.guardianId
            );
          } catch {
            // Ignore cleanup error
          }
        }
      }
    }

    setEscalationCallSession(null);
    setSmsDispatch(null);
    setSmsDispatchError(null);

    setSosState((prev) => ({
      ...prev,
      sessionId: null,
      status: wasCountdownActive ? 'cancelled' : 'resolved',
      ackSecondsLeft: 0,
      sirenActive: false,
      cancelledAt: wasCountdownActive ? stamp : prev.cancelledAt,
      acknowledgedBy: null,
      shareOutcome: {
        status: 'none',
        method: null,
        sharedAt: null,
        recipientNames: [],
        detail: null,
      },
    }));

    setGuardians((prev) =>
      prev.map((g) => ({
        ...g,
        ackStatus: 'standby',
        alertStatus: wasCountdownActive
          ? 'SOS cancelled by user — ready'
          : 'Ready for instant alert',
        lastUpdated: stamp,
      }))
    );

    appendLogs([
      {
        channel: 'System Event',
        recipient: 'Primary & Secondary Guardians',
        message: wasCountdownActive
          ? `${profile.name} cancelled the 30-second SOS countdown at ${stamp}. No guardian calls triggered.`
          : `${profile.name} marked safe and ended Emergency Escalation at ${stamp}.`,
        simulated: false,
      },
    ]);
  };

  const handleToggleSiren = () => {
    if (sosState.sirenActive) {
      stopEmergencySiren();
      setSosState((prev) => ({ ...prev, sirenActive: false }));
    } else {
      const started = startEmergencySiren();
      setSosState((prev) => ({
        ...prev,
        sirenActive: started,
        silentMode: started ? false : prev.silentMode,
      }));
      if (started) {
        appendLogs([
          {
            channel: 'System Demo',
            recipient: 'Local Device Audio',
            message: 'Web Audio emergency siren demo activated.',
          },
        ]);
      }
    }
  };

  const handleSimulateGuardianAck = (guardianId: string) => {
    handleStopCallingGuardianAck(guardianId, 'acknowledged');
  };

  const buildCurrentStartSnapshot = (): CheckInLocationSnapshot | null => {
    if (location.latitude === null || location.longitude === null) {
      return null;
    }
    return {
      latitude: location.latitude,
      longitude: location.longitude,
      address: location.address,
      capturedAt: location.lastUpdated || nowTimeLabel(),
    };
  };

  const handleStartCheckIn = (
    destination: string,
    mode: CheckInSession['transportMode'],
    minutes: number,
    destinationPlace: DestinationPlaceSelection | null = null
  ) => {
    if (
      preferences.autoRefreshGpsOnEmergency &&
      !location.isLoading &&
      location.permission !== 'denied'
    ) {
      refreshLocation();
    }
    const { primary, secondary, excluded } = resolveEscalationGuardians(guardians);
    const targetIds = [primary, secondary]
      .filter((g): g is GuardianContact => Boolean(g))
      .map((g) => g.id);
    const totalSec = Math.max(10, Math.round(minutes * 60));

    setCheckIn({
      id: `checkin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      active: true,
      destination,
      destinationPlace,
      transportMode: mode,
      totalSeconds: totalSec,
      remainingSeconds: totalSec,
      responseSecondsLeft: preferences.checkinGraceSeconds,
      reminderTriggered: false,
      reminderAtLabel: null,
      extendedMinutesTotal: 0,
      guardianIds: targetIds,
      excludedGuardianNames: excluded.map((g) => g.name),
      status: 'in_progress',
      startedAt: nowTimeLabel(),
      expectedArrivalAt: computeExpectedArrivalLabel(totalSec),
      startLocation: buildCurrentStartSnapshot(),
      alertDeliveryMode: 'none',
      smsDispatch: null,
      smsDispatchError: null,
    });
  };

  const handleStartSecondsDemo = (
    destination: string,
    mode: CheckInSession['transportMode'],
    seconds: number,
    destinationPlace: DestinationPlaceSelection | null = null
  ) => {
    if (
      preferences.autoRefreshGpsOnEmergency &&
      !location.isLoading &&
      location.permission !== 'denied'
    ) {
      refreshLocation();
    }
    const { primary, secondary, excluded } = resolveEscalationGuardians(guardians);
    const targetIds = [primary, secondary]
      .filter((g): g is GuardianContact => Boolean(g))
      .map((g) => g.id);
    const totalSec = Math.max(5, Math.round(seconds));

    setCheckIn({
      id: `checkin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      active: true,
      destination,
      destinationPlace,
      transportMode: mode,
      totalSeconds: totalSec,
      remainingSeconds: totalSec,
      responseSecondsLeft: preferences.checkinGraceSeconds,
      reminderTriggered: false,
      reminderAtLabel: null,
      extendedMinutesTotal: 0,
      guardianIds: targetIds,
      excludedGuardianNames: excluded.map((g) => g.name),
      status: 'in_progress',
      startedAt: nowTimeLabel(),
      expectedArrivalAt: computeExpectedArrivalLabel(totalSec),
      startLocation: buildCurrentStartSnapshot(),
      alertDeliveryMode: 'none',
      smsDispatch: null,
      smsDispatchError: null,
    });
  };

  const handleExtendCheckIn = (extraMinutes: number) => {
    const addSeconds = Math.max(60, Math.round(extraMinutes * 60));
    setCheckIn((prev) => {
      if (prev.status !== 'in_progress' && prev.status !== 'awaiting_response') {
        return prev;
      }
      const nextRemaining = prev.remainingSeconds + addSeconds;
      const nextTotal = Math.max(prev.totalSeconds + addSeconds, nextRemaining);
      return {
        ...prev,
        active: true,
        status: 'in_progress',
        remainingSeconds: nextRemaining,
        totalSeconds: nextTotal,
        responseSecondsLeft: preferences.checkinGraceSeconds,
        reminderTriggered: false,
        reminderAtLabel: null,
        extendedMinutesTotal: prev.extendedMinutesTotal + extraMinutes,
        expectedArrivalAt: computeExpectedArrivalLabel(nextRemaining),
      };
    });
  };

  const handleCancelCheckIn = () => {
    const gpsSummary =
      location.latitude !== null && location.longitude !== null
        ? formatLocationSummary(location, preferences.shareLiveCoordinatesInSos)
        : checkIn.startLocation
          ? `${checkIn.startLocation.latitude.toFixed(5)}, ${checkIn.startLocation.longitude.toFixed(5)}`
          : null;
    const mapsUrl =
      preferences.shareLiveCoordinatesInSos &&
      location.latitude !== null &&
      location.longitude !== null
        ? buildGoogleMapsUrl(location.latitude, location.longitude)
        : null;

    if (checkIn.destination) {
      appendCheckInHistory(
        checkIn,
        'cancelled',
        'none',
        [],
        gpsSummary,
        mapsUrl
      );
    }

    setCheckIn((prev) => ({
      ...prev,
      active: false,
      status: 'cancelled',
      remainingSeconds: 0,
      responseSecondsLeft: preferences.checkinGraceSeconds,
    }));

    setGuardians((prev) =>
      prev.map((g) => ({
        ...g,
        ackStatus: 'standby',
        alertStatus: 'Ready for instant alert',
        lastUpdated: nowTimeLabel(),
      }))
    );
  };

  const handleStartCheckInResponseCountdown = () => {
    if (preferences.arrivalReminderSoundEnabled) {
      playArrivalReminderChime(true);
    }
    setCheckIn((prev) => {
      if (prev.status !== 'in_progress') return prev;
      return {
        ...prev,
        active: true,
        status: 'awaiting_response',
        remainingSeconds: 0,
        responseSecondsLeft: preferences.checkinGraceSeconds,
        reminderTriggered: true,
        reminderAtLabel: prev.reminderAtLabel || nowTimeLabel(),
      };
    });
  };

  const handleSimulateMissedCheckIn = () => {
    void triggerMissedCheckInEscalation();
  };

  const handleRefreshCheckInSmsStatus = useCallback(async () => {
    const dispatchId = checkIn.smsDispatch?.dispatchId;
    if (!dispatchId || dispatchId === 'pending') return;
    setIsRefreshingCheckInSms(true);
    try {
      const response = await fetch(
        `/api/emergency-sms/status/${encodeURIComponent(dispatchId)}`
      );
      if (response.ok) {
        const updated = (await response.json()) as SmsDispatchRecord;
        setCheckIn((prev) => ({
          ...prev,
          smsDispatch: updated,
        }));
      }
    } finally {
      setIsRefreshingCheckInSms(false);
    }
  }, [checkIn.smsDispatch?.dispatchId]);

  const handleMarkSafeCheckIn = () => {
    const gpsSummary =
      location.latitude !== null && location.longitude !== null
        ? formatLocationSummary(location, preferences.shareLiveCoordinatesInSos)
        : checkIn.startLocation
          ? `${checkIn.startLocation.latitude.toFixed(5)}, ${checkIn.startLocation.longitude.toFixed(5)}`
          : null;
    const mapsUrl =
      preferences.shareLiveCoordinatesInSos &&
      location.latitude !== null &&
      location.longitude !== null
        ? buildGoogleMapsUrl(location.latitude, location.longitude)
        : null;

    if (checkIn.destination) {
      appendCheckInHistory(
        checkIn,
        'safe',
        checkIn.alertDeliveryMode,
        [],
        gpsSummary,
        mapsUrl
      );
    }

    setCheckIn((prev) => ({
      ...prev,
      active: false,
      status: 'safe',
      remainingSeconds: 0,
      responseSecondsLeft: 30,
    }));
    setGuardians((prev) =>
      prev.map((g) => ({
        ...g,
        ackStatus: 'standby',
        alertStatus: 'Ready for instant alert',
        lastUpdated: nowTimeLabel(),
      }))
    );
  };

  const handleShareSafeZoneSim = (place: SafeZonePlace) => {
    const mapsUrl =
      place.directionsUri ||
      place.googleMapsUri ||
      (place.latitude !== null && place.longitude !== null
        ? buildGoogleMapsUrl(place.latitude, place.longitude)
        : null);
    appendLogs([
      {
        channel: 'Simulated Push',
        recipient: 'Guardian Circle (Local Demo)',
        message: `[SIMULATED SAFEZONE SHARE - LOCAL DEMO] ${profile.name} selected verified SafeZone destination: ${place.name}${place.address ? ` (${place.address})` : ''}.`,
        mapsUrl,
      },
    ]);
  };

  const applyGuardianRole = useCallback(
    (
      list: GuardianContact[],
      targetId: string,
      role: 'Primary' | 'Secondary'
    ): GuardianContact[] => {
      const target = list.find((g) => g.id === targetId);
      if (!target) return list;
      const stamp = nowTimeLabel();
      const { primary: prevPrimary, secondary: prevSecondary } =
        resolveEscalationGuardians(list);

      if (role === 'Primary') {
        if (prevPrimary?.id === targetId) return list;
        const newPrimary: GuardianContact = {
          ...target,
          tier: 'Primary',
          lastUpdated: stamp,
        };
        const keptSecondary =
          prevSecondary?.id === targetId
            ? prevPrimary
              ? { ...prevPrimary, tier: 'Secondary' as const, lastUpdated: stamp }
              : null
            : prevSecondary
              ? { ...prevSecondary, tier: 'Secondary' as const }
              : prevPrimary
                ? { ...prevPrimary, tier: 'Secondary' as const, lastUpdated: stamp }
                : null;
        const rest = list
          .filter((g) => g.id !== targetId && g.id !== keptSecondary?.id)
          .map((g) => ({ ...g, tier: 'Secondary' as const }));
        return [newPrimary, ...(keptSecondary ? [keptSecondary] : []), ...rest];
      }

      if (prevSecondary?.id === targetId) return list;
      const newSecondary: GuardianContact = {
        ...target,
        tier: 'Secondary',
        lastUpdated: stamp,
      };
      if (prevPrimary?.id === targetId) {
        const promotedPrimary = prevSecondary
          ? { ...prevSecondary, tier: 'Primary' as const, lastUpdated: stamp }
          : null;
        const rest = list
          .filter((g) => g.id !== targetId && g.id !== promotedPrimary?.id)
          .map((g) => ({ ...g, tier: 'Secondary' as const }));
        return [...(promotedPrimary ? [promotedPrimary] : []), newSecondary, ...rest];
      }

      const rest = list
        .filter((g) => g.id !== targetId && g.id !== prevPrimary?.id)
        .map((g) => ({ ...g, tier: 'Secondary' as const }));
      return [...(prevPrimary ? [prevPrimary] : []), newSecondary, ...rest];
    },
    []
  );

  const handleAddGuardian = (
    contact: Omit<GuardianContact, 'id' | 'alertStatus' | 'ackStatus' | 'lastUpdated'>,
    assignSlot?: 'Primary' | 'Secondary' | 'Standby'
  ) => {
    const newId = `g-${Date.now()}`;
    const slot = assignSlot ?? contact.tier;
    const newGuardian: GuardianContact = {
      ...contact,
      tier: slot === 'Primary' ? 'Primary' : 'Secondary',
      available: contact.available ?? true,
      id: newId,
      alertStatus:
        slot === 'Standby'
          ? 'Trusted circle contact (not called in SOS)'
          : 'Ready for instant alert',
      ackStatus: 'standby',
      lastUpdated: 'Just added',
    };

    setGuardians((prev) => {
      if (slot === 'Standby') {
        return [...prev, newGuardian];
      }
      return applyGuardianRole([...prev, newGuardian], newId, slot);
    });
  };

  const handleUpdateGuardian = (
    id: string,
    updates: {
      name: string;
      relationship: string;
      phone: string;
      roleSlot: 'Primary' | 'Secondary' | 'Standby';
      available: boolean;
      smsConsent: boolean;
    }
  ) => {
    const stamp = nowTimeLabel();
    setGuardians((prev) => {
      const updated = prev.map((g) =>
        g.id === id
          ? {
              ...g,
              name: updates.name,
              relationship: updates.relationship,
              phone: updates.phone,
              available: updates.available,
              smsConsent: updates.smsConsent,
              tier: updates.roleSlot === 'Primary' ? ('Primary' as const) : ('Secondary' as const),
              isDemo: false,
              lastUpdated: stamp,
            }
          : g
      );
      if (updates.roleSlot === 'Primary' || updates.roleSlot === 'Secondary') {
        return applyGuardianRole(updated, id, updates.roleSlot);
      }
      return updated;
    });
  };

  const handleAssignGuardianRole = (id: string, role: 'Primary' | 'Secondary') => {
    setGuardians((prev) => applyGuardianRole(prev, id, role));
  };

  const handleToggleGuardianAvailability = (id: string) => {
    const stamp = nowTimeLabel();
    setGuardians((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              available: g.available === false,
              lastUpdated: stamp,
            }
          : g
      )
    );
  };

  const handleSendSimulatedPing = (id: string) => {
    const contact = guardians.find((g) => g.id === id);
    if (!contact) return;
    const stamp = nowTimeLabel();
    setGuardians((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              ackStatus: 'alert_sent',
              alertStatus: 'Test ping simulated locally — awaiting ack',
              lastUpdated: stamp,
            }
          : g
      )
    );
    appendLogs([
      {
        channel: 'Simulated SMS',
        recipient: `${contact.name} (${contact.phone})`,
        message: `[SIMULATED PING - LOCAL DEMO] Test safety check ping logged in Guardian Circle.`,
        simulated: true,
      },
    ]);
  };

  const handleResetDemo = () => {
    stopEmergencySiren();
    if (escalationCallSession && escalationCallSession.autoCallingSupported) {
      const bridge = typeof window !== 'undefined' ? window.SafeHerAndroidCallBridge : undefined;
      if (bridge && typeof bridge.cancelCall === 'function') {
        if (escalationCallSession.primary) {
          try {
            void bridge.cancelCall(
              escalationCallSession.sessionId,
              escalationCallSession.primary.guardianId
            );
          } catch {
            // Ignore cleanup error
          }
        }
        if (escalationCallSession.secondary) {
          try {
            void bridge.cancelCall(
              escalationCallSession.sessionId,
              escalationCallSession.secondary.guardianId
            );
          } catch {
            // Ignore cleanup error
          }
        }
      }
    }
    const fresh = resetAllDemoData();
    setProfile(fresh.profile);
    setPreferences(fresh.preferences);
    setGuardians(fresh.guardians);
    setCheckInHistory([]);
    setAlertLogs([]);
    setEscalationCallSession(null);
    setSmsDispatch(null);
    setSmsDispatchError(null);
    setSosState({
      sessionId: null,
      status: 'idle',
      ackSecondsLeft: fresh.preferences.sosCountdownSeconds,
      silentMode: fresh.preferences.defaultSilentSos,
      sirenActive: false,
      activatedAt: null,
      cancelledAt: null,
      acknowledgedBy: null,
      shareOutcome: {
        status: 'none',
        method: null,
        sharedAt: null,
        recipientNames: [],
        detail: null,
      },
    });
    setCheckIn({
      ...INITIAL_CHECKIN_SESSION,
      responseSecondsLeft: fresh.preferences.checkinGraceSeconds,
    });
  };

  const isSosLive =
    sosState.status === 'active' || sosState.status === 'escalated';

  return (
    <div className="min-h-screen bg-[#2B0715] text-[#FFF4EF] flex flex-col relative overflow-x-hidden">
      <AmbientBackdrop />
      <CinematicLoader visible={showLoader} onDismiss={() => setShowLoader(false)} />

      {gmpQuotaExceeded && (
        <div className="bg-[#3D0B20] border-b border-[#E8C18A]/35 text-[#FFF4EF] px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-[#E8C18A] hover:text-[#FFF4EF]"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="relative z-10 flex-1 flex flex-col md:flex-row">
        <Navigation
          activeScreen={activeScreen}
          onNavigate={setActiveScreen}
          sosActive={isSosLive}
          checkInActive={checkIn.active}
          userName={profile.name}
          userPhotoUrl={profile.photoDataUrl}
        />

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeScreen}
              initial={{ opacity: 0, y: 12, scale: 0.994 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.996 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeScreen === 'home' && (
                <HomeScreen
                  userName={profile.name}
                  location={location}
                  guardians={guardians}
                  sosState={sosState}
                  checkIn={checkIn}
                  onTriggerSos={handleStartSos}
                  onRefreshLocation={refreshLocation}
                  onNavigate={setActiveScreen}
                />
              )}

              {activeScreen === 'sos' && (
                <SmartSosScreen
                  userName={profile.name}
                  sosState={sosState}
                  location={location}
                  guardians={guardians}
                  escalationCallSession={escalationCallSession}
                  sosCountdownTotalSeconds={preferences.sosCountdownSeconds}
                  callTimeoutSeconds={preferences.guardianCallTimeoutSeconds}
                  onUpdateCallTimeoutSeconds={(seconds) =>
                    setPreferences((prev) => ({
                      ...prev,
                      guardianCallTimeoutSeconds: seconds,
                    }))
                  }
                  onGuardianDiallerOpened={handleGuardianDiallerOpened}
                  onConfirmGuardianAnswered={(guardianId) =>
                    handleStopCallingGuardianAck(guardianId, 'answered')
                  }
                  smsConfig={smsConfig}
                  smsDispatch={smsDispatch}
                  smsDispatchError={smsDispatchError}
                  isRefreshingSmsStatus={isRefreshingSmsStatus}
                  onRefreshSmsStatus={handleRefreshSmsStatus}
                  alertLogs={alertLogs}
                  shareLocationEnabled={preferences.shareLiveCoordinatesInSos}
                  onStartSos={handleStartSos}
                  onCancelOrResolveSos={handleCancelOrResolveSos}
                  onToggleSilentMode={() =>
                    setSosState((prev) => ({ ...prev, silentMode: !prev.silentMode }))
                  }
                  onToggleSiren={handleToggleSiren}
                  onSimulateGuardianAck={handleSimulateGuardianAck}
                  onFastForwardEscalation={triggerEscalation}
                  onRefreshLocation={() => {
                    setSosState((prev) => ({
                      ...prev,
                      shareOutcome: {
                        status: 'none',
                        method: null,
                        sharedAt: null,
                        recipientNames: [],
                        detail: null,
                      },
                    }));
                    refreshLocation();
                  }}
                  onMarkSosShared={(outcome) =>
                    setSosState((prev) => ({
                      ...prev,
                      shareOutcome: {
                        ...outcome,
                        status: 'shared',
                      },
                    }))
                  }
                  onResetSosShare={() =>
                    setSosState((prev) => ({
                      ...prev,
                      shareOutcome: {
                        status: 'none',
                        method: null,
                        sharedAt: null,
                        recipientNames: [],
                        detail: null,
                      },
                    }))
                  }
                  onNavigateToGuardians={() => setActiveScreen('guardians')}
                />
              )}

              {activeScreen === 'checkin' && (
                <SmartCheckInScreen
                  checkIn={checkIn}
                  checkInHistory={checkInHistory}
                  guardians={guardians}
                  location={location}
                  shareLiveCoordinates={preferences.shareLiveCoordinatesInSos}
                  isRefreshingSmsStatus={isRefreshingCheckInSms}
                  onRefreshLocation={refreshLocation}
                  onStartCheckIn={handleStartCheckIn}
                  onStartSecondsDemo={handleStartSecondsDemo}
                  onExtendCheckIn={handleExtendCheckIn}
                  onCancelCheckIn={handleCancelCheckIn}
                  onMarkSafe={handleMarkSafeCheckIn}
                  onTriggerResponseCountdown={handleStartCheckInResponseCountdown}
                  onSimulateMissed={handleSimulateMissedCheckIn}
                  onRefreshSmsStatus={handleRefreshCheckInSmsStatus}
                  onClearHistory={() => setCheckInHistory([])}
                  onResetCheckIn={() =>
                    setCheckIn({
                      ...INITIAL_CHECKIN_SESSION,
                      responseSecondsLeft: preferences.checkinGraceSeconds,
                    })
                  }
                  onEscalateToSos={() => handleStartSos(false)}
                  onNavigateToGuardians={() => setActiveScreen('guardians')}
                  checkinGraceTotalSeconds={preferences.checkinGraceSeconds}
                />
              )}

              {activeScreen === 'safezone' && (
                <SafeZoneScreen
                  location={location}
                  onRefreshLocation={refreshLocation}
                  onShareSafeZoneSim={handleShareSafeZoneSim}
                />
              )}

              {activeScreen === 'guardians' && (
                <GuardianCircleScreen
                  guardians={guardians}
                  location={location}
                  shareCoordinatesEnabled={preferences.shareLiveCoordinatesInSos}
                  sosState={sosState}
                  escalationCallSession={escalationCallSession}
                  callTimeoutSeconds={preferences.guardianCallTimeoutSeconds}
                  onAddGuardian={handleAddGuardian}
                  onUpdateGuardian={handleUpdateGuardian}
                  onRemoveGuardian={(id) =>
                    setGuardians((prev) => prev.filter((g) => g.id !== id))
                  }
                  onAssignRole={handleAssignGuardianRole}
                  onToggleAvailability={handleToggleGuardianAvailability}
                  onToggleSmsConsent={(id) =>
                    setGuardians((prev) =>
                      prev.map((g) =>
                        g.id === id ? { ...g, smsConsent: !g.smsConsent } : g
                      )
                    )
                  }
                  onSendSimulatedPing={handleSendSimulatedPing}
                  onSimulateAck={handleSimulateGuardianAck}
                  onConfirmGuardianAnswered={(guardianId) =>
                    handleStopCallingGuardianAck(guardianId, 'answered')
                  }
                  onRefreshLocation={refreshLocation}
                  onNavigateToSos={() => setActiveScreen('sos')}
                />
              )}

              {activeScreen === 'assistant' && (
                <AiAssistantScreen
                  location={location}
                  activeCheckIn={checkIn.active}
                  guardianCount={guardians.length}
                  onNavigate={setActiveScreen}
                  onActivateSos={handleStartSos}
                  onRefreshLocation={refreshLocation}
                />
              )}

              {activeScreen === 'profile' && (
                <ProfileScreen
                  profile={profile}
                  preferences={preferences}
                  guardians={guardians}
                  location={location}
                  checkInHistoryCount={checkInHistory.length}
                  alertLogsCount={alertLogs.length}
                  onUpdateProfile={setProfile}
                  onUpdatePreferences={setPreferences}
                  onRefreshLocation={refreshLocation}
                  onClearCheckInHistory={() => setCheckInHistory([])}
                  onClearAlertLogs={() => setAlertLogs([])}
                  onResetDemoData={handleResetDemo}
                  onNavigate={setActiveScreen}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      </div>
    </div>
  );
}
