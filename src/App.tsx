import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Navigation } from './components/Navigation';
import { HomeScreen } from './screens/HomeScreen';
import { SmartSosScreen } from './screens/SmartSosScreen';
import { SmartCheckInScreen } from './screens/SmartCheckInScreen';
import { SafeZoneScreen } from './screens/SafeZoneScreen';
import { GuardianCircleScreen } from './screens/GuardianCircleScreen';
import { AiAssistantScreen } from './screens/AiAssistantScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SAMPLE_CENTER } from './data/safeZones';
import { startEmergencySiren, stopEmergencySiren } from './utils/siren';
import {
  loadGuardians,
  loadPreferences,
  loadProfile,
  resetAllDemoData,
  saveGuardians,
  savePreferences,
  saveProfile,
} from './utils/storage';
import {
  AlertLogEntry,
  CheckInSession,
  GuardianContact,
  LocationState,
  SafeZonePlace,
  SafetyPreferences,
  ScreenId,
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

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('home');
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [preferences, setPreferences] = useState<SafetyPreferences>(() => loadPreferences());
  const [guardians, setGuardians] = useState<GuardianContact[]>(() => loadGuardians());
  const [alertLogs, setAlertLogs] = useState<AlertLogEntry[]>([]);

  const [location, setLocation] = useState<LocationState>({
    latitude: SAMPLE_CENTER.latitude,
    longitude: SAMPLE_CENTER.longitude,
    accuracyMeters: null,
    label: SAMPLE_CENTER.label,
    isSampleFallback: true,
    permission: typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'prompt' : 'unavailable',
    lastUpdated: 'Sample',
  });

  const [sosState, setSosState] = useState<SosState>({
    status: 'idle',
    armingSecondsLeft: 3,
    ackSecondsLeft: 30,
    silentMode: preferences.defaultSilentSos,
    sirenActive: false,
    activatedAt: null,
    acknowledgedBy: null,
  });

  const [checkIn, setCheckIn] = useState<CheckInSession>({
    active: false,
    destination: '',
    transportMode: 'Walking',
    totalSeconds: 0,
    remainingSeconds: 0,
    guardianIds: [],
    status: 'idle',
    startedAt: null,
  });

  // Persist profile, preferences, and guardians locally
  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    saveGuardians(guardians);
  }, [guardians]);

  // Cleanup Web Audio siren on unmount
  useEffect(() => {
    return () => {
      stopEmergencySiren();
    };
  }, []);

  const appendLogs = useCallback((entries: Omit<AlertLogEntry, 'id' | 'timestamp' | 'simulated'>[]) => {
    const stamp = nowTimeLabel();
    setAlertLogs((prev) => [
      ...entries.map((entry, idx) => ({
        ...entry,
        id: `log-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: stamp,
        simulated: true as const,
      })),
      ...prev,
    ]);
  }, []);

  const refreshLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocation((prev) => ({
        ...prev,
        permission: 'unavailable',
        isSampleFallback: true,
        label: `${SAMPLE_CENTER.label} (Browser GPS unavailable)`,
      }));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy,
          label: 'Live Browser GPS',
          isSampleFallback: false,
          permission: 'granted',
          lastUpdated: nowTimeLabel(),
        });
      },
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        setLocation((prev) => ({
          ...prev,
          permission: denied ? 'denied' : 'unavailable',
          isSampleFallback: true,
          label: denied
            ? `${SAMPLE_CENTER.label} (GPS permission declined)`
            : `${SAMPLE_CENTER.label} (GPS signal unavailable)`,
          lastUpdated: nowTimeLabel(),
        }));
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 30000 }
    );
  }, []);

  // Check geolocation permission silently on mount (only auto-fetch if already granted)
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((result) => {
          setLocation((prev) => ({ ...prev, permission: result.state }));
          if (result.state === 'granted') {
            refreshLocation();
          }
        })
        .catch(() => {
          // Permissions API unsupported; keep prompt state gracefully
        });
    }
  }, [refreshLocation]);

  const dispatchActiveSos = useCallback(
    (silent: boolean) => {
      const stamp = nowTimeLabel();
      const coordText = preferences.shareLiveCoordinatesInSos
        ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
        : 'Coordinates withheld per privacy setting';

      setSosState((prev) => ({
        ...prev,
        status: 'active',
        armingSecondsLeft: 0,
        ackSecondsLeft: 30,
        silentMode: silent,
        activatedAt: stamp,
        acknowledgedBy: null,
      }));

      setGuardians((prev) =>
        prev.map((g) => ({
          ...g,
          ackStatus: 'alert_sent',
          alertStatus: silent
            ? 'Silent SOS alert sent (Simulated)'
            : 'Emergency SOS SMS sent (Simulated)',
          lastUpdated: stamp,
        }))
      );

      appendLogs(
        guardians.map((g) => ({
          channel: 'Simulated SMS',
          recipient: `${g.name} (${g.phone})`,
          message: `[SIMULATED ${silent ? 'SILENT ' : ''}SOS] ${profile.name} requested help near ${coordText}. 30s ack countdown started.`,
        }))
      );
    },
    [appendLogs, guardians, location.latitude, location.longitude, preferences.shareLiveCoordinatesInSos, profile.name]
  );

  const triggerEscalation = useCallback(() => {
    const stamp = nowTimeLabel();
    const shouldPlaySiren = preferences.autoSirenOnEscalation && !sosState.silentMode;
    let sirenOn = sosState.sirenActive;
    if (shouldPlaySiren && !sirenOn) {
      sirenOn = startEmergencySiren();
    }

    setSosState((prev) => ({
      ...prev,
      status: 'escalated',
      ackSecondsLeft: 0,
      sirenActive: sirenOn,
    }));

    setGuardians((prev) =>
      prev.map((g) =>
        g.ackStatus === 'acknowledged'
          ? g
          : {
              ...g,
              ackStatus: 'escalated',
              alertStatus: '30s Escalation triggered (Simulated)',
              lastUpdated: stamp,
            }
      )
    );

    appendLogs([
      {
        channel: 'Simulated Call',
        recipient: 'Secondary Guardians & Emergency Helpline Preview (112/911)',
        message: `[SIMULATED ESCALATION] No acknowledgement received within 30s. Prepared live location packet for ${profile.name}.`,
      },
    ]);
  }, [appendLogs, preferences.autoSirenOnEscalation, profile.name, sosState.silentMode, sosState.sirenActive]);

  // SOS Arming (3s) and Active Ack (30s) timers
  useEffect(() => {
    if (sosState.status !== 'arming' && sosState.status !== 'active') return;
    if (sosState.status === 'active' && sosState.acknowledgedBy) return;

    const timer = window.setInterval(() => {
      if (sosState.status === 'arming') {
        if (sosState.armingSecondsLeft <= 1) {
          dispatchActiveSos(sosState.silentMode);
        } else {
          setSosState((prev) => ({
            ...prev,
            armingSecondsLeft: prev.armingSecondsLeft - 1,
          }));
        }
      } else if (sosState.status === 'active') {
        if (sosState.ackSecondsLeft <= 1) {
          triggerEscalation();
        } else {
          setSosState((prev) => ({
            ...prev,
            ackSecondsLeft: prev.ackSecondsLeft - 1,
          }));
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    dispatchActiveSos,
    sosState.ackSecondsLeft,
    sosState.acknowledgedBy,
    sosState.armingSecondsLeft,
    sosState.silentMode,
    sosState.status,
    triggerEscalation,
  ]);

  // Smart Check-In 1-second Countdown Timer
  useEffect(() => {
    if (!checkIn.active || checkIn.status !== 'in_progress') return;

    const timer = window.setInterval(() => {
      setCheckIn((prev) => {
        if (!prev.active || prev.status !== 'in_progress') return prev;
        if (prev.remainingSeconds <= 1) {
          const stamp = nowTimeLabel();
          setGuardians((curr) =>
            curr.map((g) =>
              prev.guardianIds.includes(g.id)
                ? {
                    ...g,
                    ackStatus: 'alert_sent',
                    alertStatus: 'Missed Check-In alert sent (Simulated)',
                    lastUpdated: stamp,
                  }
                : g
            )
          );
          appendLogs([
            {
              channel: 'Simulated SMS',
              recipient: 'Check-In Guardians',
              message: `[SIMULATED MISSED CHECK-IN] ${profile.name} did not confirm arrival at "${prev.destination}" before the timer expired.`,
            },
          ]);
          return {
            ...prev,
            active: false,
            remainingSeconds: 0,
            status: 'missed',
          };
        }
        return {
          ...prev,
          remainingSeconds: prev.remainingSeconds - 1,
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [appendLogs, checkIn.active, checkIn.status, profile.name]);

  const handleStartSos = (silent?: boolean) => {
    setActiveScreen('sos');
    if (sosState.status === 'active' || sosState.status === 'escalated' || sosState.status === 'arming') {
      return;
    }
    const useSilent = silent ?? preferences.defaultSilentSos;
    setSosState({
      status: 'arming',
      armingSecondsLeft: 3,
      ackSecondsLeft: 30,
      silentMode: useSilent,
      sirenActive: false,
      activatedAt: null,
      acknowledgedBy: null,
    });
  };

  const handleCancelOrResolveSos = () => {
    stopEmergencySiren();
    const wasArming = sosState.status === 'arming';
    setSosState((prev) => ({
      ...prev,
      status: wasArming ? 'idle' : 'resolved',
      sirenActive: false,
      acknowledgedBy: null,
    }));
    setGuardians((prev) =>
      prev.map((g) => ({
        ...g,
        ackStatus: 'standby',
        alertStatus: 'Ready for instant alert',
        lastUpdated: nowTimeLabel(),
      }))
    );
    if (!wasArming) {
      appendLogs([
        {
          channel: 'System Demo',
          recipient: 'Guardian Circle',
          message: `${profile.name} marked safe and ended the SOS simulation.`,
        },
      ]);
    }
  };

  const handleToggleSiren = () => {
    if (sosState.sirenActive) {
      stopEmergencySiren();
      setSosState((prev) => ({ ...prev, sirenActive: false }));
    } else {
      const started = startEmergencySiren();
      setSosState((prev) => ({ ...prev, sirenActive: started, silentMode: started ? false : prev.silentMode }));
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
    const contact = guardians.find((g) => g.id === guardianId);
    if (!contact) return;
    const stamp = nowTimeLabel();

    stopEmergencySiren();
    setGuardians((prev) =>
      prev.map((g) =>
        g.id === guardianId
          ? {
              ...g,
              ackStatus: 'acknowledged',
              alertStatus: 'Confirmed alert receipt (Simulated)',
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
        channel: 'Simulated Push',
        recipient: profile.name,
        message: `[SIMULATED ACK] ${contact.name} acknowledged your alert. Escalation paused.`,
      },
    ]);
  };

  const handleStartCheckIn = (
    destination: string,
    mode: CheckInSession['transportMode'],
    minutes: number,
    guardianIds: string[]
  ) => {
    const totalSec = Math.max(10, Math.round(minutes * 60));
    setCheckIn({
      active: true,
      destination,
      transportMode: mode,
      totalSeconds: totalSec,
      remainingSeconds: totalSec,
      guardianIds,
      status: 'in_progress',
      startedAt: nowTimeLabel(),
    });
  };

  const handleStartSecondsDemo = (
    destination: string,
    mode: CheckInSession['transportMode'],
    seconds: number,
    guardianIds: string[]
  ) => {
    const totalSec = Math.max(5, Math.round(seconds));
    setCheckIn({
      active: true,
      destination,
      transportMode: mode,
      totalSeconds: totalSec,
      remainingSeconds: totalSec,
      guardianIds,
      status: 'in_progress',
      startedAt: nowTimeLabel(),
    });
  };

  const handleSimulateMissedCheckIn = () => {
    const stamp = nowTimeLabel();
    setCheckIn((prev) => ({
      ...prev,
      active: false,
      remainingSeconds: 0,
      status: 'missed',
    }));
    setGuardians((prev) =>
      prev.map((g) =>
        checkIn.guardianIds.includes(g.id)
          ? {
              ...g,
              ackStatus: 'alert_sent',
              alertStatus: 'Missed Check-In alert sent (Simulated)',
              lastUpdated: stamp,
            }
          : g
      )
    );
    appendLogs([
      {
        channel: 'Simulated SMS',
        recipient: 'Check-In Guardians',
        message: `[SIMULATED MISSED CHECK-IN] Demo triggered overdue check-in alert for "${checkIn.destination}".`,
      },
    ]);
  };

  const handleMarkSafeCheckIn = () => {
    setCheckIn((prev) => ({
      ...prev,
      active: false,
      status: 'safe',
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
    appendLogs([
      {
        channel: 'Simulated Push',
        recipient: 'Guardian Circle',
        message: `[SIMULATED SAFEZONE SHARE] ${profile.name} shared sample SafeZone destination: ${place.name}.`,
      },
    ]);
  };

  const handleAddGuardian = (
    contact: Omit<GuardianContact, 'id' | 'alertStatus' | 'ackStatus' | 'lastUpdated'>
  ) => {
    const newGuardian: GuardianContact = {
      ...contact,
      id: `g-${Date.now()}`,
      alertStatus: 'Ready for instant alert',
      ackStatus: 'standby',
      lastUpdated: 'Just added',
    };
    setGuardians((prev) => [newGuardian, ...prev]);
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
              alertStatus: 'Test ping sent — awaiting ack (Simulated)',
              lastUpdated: stamp,
            }
          : g
      )
    );
    appendLogs([
      {
        channel: 'Simulated SMS',
        recipient: `${contact.name} (${contact.phone})`,
        message: `[SIMULATED PING] Test safety check ping sent from Guardian Circle.`,
      },
    ]);
  };

  const handleResetDemo = () => {
    stopEmergencySiren();
    const fresh = resetAllDemoData();
    setProfile(fresh.profile);
    setPreferences(fresh.preferences);
    setGuardians(fresh.guardians);
    setAlertLogs([]);
    setSosState({
      status: 'idle',
      armingSecondsLeft: 3,
      ackSecondsLeft: 30,
      silentMode: fresh.preferences.defaultSilentSos,
      sirenActive: false,
      activatedAt: null,
      acknowledgedBy: null,
    });
    setCheckIn({
      active: false,
      destination: '',
      transportMode: 'Walking',
      totalSeconds: 0,
      remainingSeconds: 0,
      guardianIds: [],
      status: 'idle',
      startedAt: null,
    });
  };

  const isSosLive =
    sosState.status === 'arming' ||
    sosState.status === 'active' ||
    sosState.status === 'escalated';

  return (
    <div className="min-h-screen bg-[#070916] text-slate-100 flex flex-col md:flex-row">
      <Navigation
        activeScreen={activeScreen}
        onNavigate={setActiveScreen}
        sosActive={isSosLive}
        checkInActive={checkIn.active}
        userName={profile.name}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeScreen}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeScreen === 'home' && (
                <HomeScreen
                  userName={profile.name}
                  location={location}
                  guardians={guardians}
                  sosState={sosState}
                  checkIn={checkIn}
                  onTriggerSos={handleStartSos}
                  onNavigate={setActiveScreen}
                />
              )}

              {activeScreen === 'sos' && (
                <SmartSosScreen
                  sosState={sosState}
                  location={location}
                  guardians={guardians}
                  alertLogs={alertLogs}
                  onStartSos={handleStartSos}
                  onConfirmImmediateSos={() => dispatchActiveSos(sosState.silentMode)}
                  onCancelOrResolveSos={handleCancelOrResolveSos}
                  onToggleSilentMode={() =>
                    setSosState((prev) => ({ ...prev, silentMode: !prev.silentMode }))
                  }
                  onToggleSiren={handleToggleSiren}
                  onSimulateGuardianAck={handleSimulateGuardianAck}
                  onFastForwardEscalation={triggerEscalation}
                  onRefreshLocation={refreshLocation}
                />
              )}

              {activeScreen === 'checkin' && (
                <SmartCheckInScreen
                  checkIn={checkIn}
                  guardians={guardians}
                  onStartCheckIn={handleStartCheckIn}
                  onStartSecondsDemo={handleStartSecondsDemo}
                  onMarkSafe={handleMarkSafeCheckIn}
                  onSimulateMissed={handleSimulateMissedCheckIn}
                  onResetCheckIn={() =>
                    setCheckIn((prev) => ({ ...prev, status: 'idle', active: false }))
                  }
                  onEscalateToSos={() => handleStartSos(false)}
                />
              )}

              {activeScreen === 'safezone' && (
                <SafeZoneScreen
                  location={location}
                  onShareSafeZoneSim={handleShareSafeZoneSim}
                />
              )}

              {activeScreen === 'guardians' && (
                <GuardianCircleScreen
                  guardians={guardians}
                  onAddGuardian={handleAddGuardian}
                  onRemoveGuardian={(id) =>
                    setGuardians((prev) => prev.filter((g) => g.id !== id))
                  }
                  onToggleTier={(id) =>
                    setGuardians((prev) =>
                      prev.map((g) =>
                        g.id === id
                          ? { ...g, tier: g.tier === 'Primary' ? 'Secondary' : 'Primary' }
                          : g
                      )
                    )
                  }
                  onSendSimulatedPing={handleSendSimulatedPing}
                  onSimulateAck={handleSimulateGuardianAck}
                />
              )}

              {activeScreen === 'assistant' && (
                <AiAssistantScreen
                  location={location}
                  activeCheckIn={checkIn.active}
                  guardianCount={guardians.length}
                  onNavigate={setActiveScreen}
                />
              )}

              {activeScreen === 'profile' && (
                <ProfileScreen
                  profile={profile}
                  preferences={preferences}
                  guardians={guardians}
                  location={location}
                  onUpdateProfile={setProfile}
                  onUpdatePreferences={setPreferences}
                  onRefreshLocation={refreshLocation}
                  onResetDemoData={handleResetDemo}
                  onNavigate={setActiveScreen}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
