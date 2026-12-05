import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Send,
  ShieldAlert,
  MapPin,
  Clock,
  Users,
  ShieldCheck,
  Trash2,
  Compass,
  Navigation as NavIcon,
  RefreshCw,
  ExternalLink,
  MessageSquareHeart,
  AlertTriangle,
} from 'lucide-react';
import {
  buildBuiltInSafetyGuidance,
  formatPlaceDistance,
} from '../utils/safetyGuidance';
import {
  AssistantMessage,
  LocationState,
  SafeZonePlace,
  ScreenId,
} from '../types/safety';

interface AiAssistantScreenProps {
  location: LocationState;
  activeCheckIn: boolean;
  guardianCount: number;
  onNavigate: (screen: ScreenId) => void;
  onActivateSos: (silent?: boolean) => void;
  onRefreshLocation: () => void;
}

const EMERGENCY_QUICK_GUIDE = [
  {
    id: 'followed',
    title: 'Being followed',
    subtitle: 'Immediate steps to reach safety',
    prompt: 'Someone is following me right now. Give me immediate step-by-step guidance.',
  },
  {
    id: 'travelling',
    title: 'Unsafe while travelling',
    subtitle: 'Transit & rideshare precautions',
    prompt: 'I feel unsafe while travelling alone right now. What steps should I take?',
  },
  {
    id: 'stranded',
    title: 'Stranded at night',
    subtitle: 'Find light, shelter & safe transport',
    prompt: 'I am stranded at night. How do I stay safe and find help nearby?',
  },
  {
    id: 'unfamiliar',
    title: 'Help in unfamiliar area',
    subtitle: 'Locate staffed places & routes',
    prompt: 'I need help in an unfamiliar area. Where can I go safely nearby?',
  },
];

const SUGGESTED_QUESTIONS = [
  'My cab took an unfamiliar route',
  'Nearest safe places around me',
  'Solo travel tips for late evening',
  'What should I check before entering a rideshare?',
];

function nowShortTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function shouldAttachNearbyPlaces(
  query: string,
  recommendedAction?: AssistantMessage['recommendedAction']
): boolean {
  if (recommendedAction === 'safezone' || recommendedAction === 'sos') return true;
  return /\b(near|nearby|safe ?place|safezone|police|hospital|pharmacy|shelter|stranded|follow|unfamiliar|lost|area|help|night)\b/i.test(
    query
  );
}

interface TypedTextProps {
  text: string;
  animateReveal: boolean;
}

const SmoothTypedText: React.FC<TypedTextProps> = ({ text, animateReveal }) => {
  const [visibleWordCount, setVisibleWordCount] = useState<number>(() => {
    if (!animateReveal) return Number.MAX_SAFE_INTEGER;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return Number.MAX_SAFE_INTEGER;
    }
    return 4;
  });

  const words = useMemo(() => text.split(/(\s+)/), [text]);

  useEffect(() => {
    if (!animateReveal || visibleWordCount >= words.length) return;
    const timer = window.setInterval(() => {
      setVisibleWordCount((prev) => {
        const next = prev + 4;
        if (next >= words.length) {
          window.clearInterval(timer);
          return words.length;
        }
        return next;
      });
    }, 28);
    return () => window.clearInterval(timer);
  }, [animateReveal, visibleWordCount, words.length]);

  const displayed =
    visibleWordCount >= words.length ? text : words.slice(0, visibleWordCount).join('');

  return <p className="leading-relaxed">{displayed}</p>;
};

export const AiAssistantScreen: React.FC<AiAssistantScreenProps> = ({
  location,
  activeCheckIn,
  guardianCount,
  onNavigate,
  onActivateSos,
  onRefreshLocation,
}) => {
  const initialWelcome = useMemo<AssistantMessage>(
    () => ({
      id: 'welcome-msg',
      role: 'assistant',
      source: 'builtin',
      text: 'I am here with you. Whether you are travelling alone at night, navigating an unfamiliar area, or just want calm reassurance, ask anything or pick a situation for immediate step-by-step guidance.',
      timestamp: nowShortTime(),
      urgency: 'calm',
      steps: [
        'Choose an urgent situation or suggested question whenever you want quick guidance.',
        'If you feel unsafe right now, tap Activate Smart SOS at any time to start your 30-second Guardian escalation.',
      ],
      recommendedAction: 'none',
    }),
    []
  );

  const [messages, setMessages] = useState<AssistantMessage[]>([initialWelcome]);
  const [latestAnimatedId, setLatestAnimatedId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Live SafeZone data synced when GPS is available
  const [nearbyPlaces, setNearbyPlaces] = useState<SafeZonePlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesProvider, setPlacesProvider] = useState<string | null>(null);
  const lastFetchedCoordKey = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const hasRealGps = location.latitude !== null && location.longitude !== null;

  useEffect(() => {
    if (!hasRealGps || location.latitude === null || location.longitude === null) {
      return;
    }
    const coordKey = `${location.latitude.toFixed(3)},${location.longitude.toFixed(3)}`;
    if (lastFetchedCoordKey.current === coordKey) return;

    let cancelled = false;
    setPlacesLoading(true);
    fetch(
      `/api/nearby-places?lat=${encodeURIComponent(
        location.latitude.toFixed(6)
      )}&lng=${encodeURIComponent(location.longitude.toFixed(6))}&category=all`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            places?: SafeZonePlace[];
            provider?: string;
          } | null
        ) => {
          if (cancelled || !data) return;
          lastFetchedCoordKey.current = coordKey;
          setNearbyPlaces(Array.isArray(data.places) ? data.places : []);
          setPlacesProvider(data.provider ?? null);
        }
      )
      .catch(() => {
        // Silent failure: assistant remains available without blocking UI
      })
      .finally(() => {
        if (!cancelled) setPlacesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hasRealGps, location.latitude, location.longitude]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || isLoading) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: nowShortTime(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    const safeZoneContext = nearbyPlaces.slice(0, 4).map((p) => ({
      name: p.name,
      category: p.primaryTypeLabel || p.category,
      address: p.address,
      distance: formatPlaceDistance(p.distanceMeters),
    }));

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: nextMessages
            .filter((m) => !m.isError)
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
          context: {
            locationLabel:
              location.address ||
              (location.latitude !== null && location.longitude !== null
                ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
                : 'Location permission not granted'),
            activeCheckIn,
            guardianCount,
            nearbySafeZones: safeZoneContext,
          },
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        source?: 'ai';
        urgency?: 'calm' | 'caution' | 'urgent';
        reply?: string;
        steps?: string[];
        recommendedAction?: 'none' | 'sos' | 'checkin' | 'safezone' | 'guardians';
      };

      if (!response.ok || !data.reply) {
        const builtin = buildBuiltInSafetyGuidance(clean, {
          hasRealGps,
          nearbyPlaces,
          guardianCount,
        });
        const fallbackId = `builtin-${Date.now()}`;
        setLatestAnimatedId(fallbackId);
        setMessages((prev) => [
          ...prev,
          {
            id: fallbackId,
            role: 'assistant',
            source: 'builtin',
            notice: 'Live AI is unavailable right now — sharing SafeHer’s built-in guidance.',
            text: builtin.reply,
            timestamp: nowShortTime(),
            urgency: builtin.urgency,
            steps: builtin.steps,
            recommendedAction: builtin.recommendedAction,
            suggestedPlaces:
              builtin.includeSafeZones && nearbyPlaces.length > 0
                ? nearbyPlaces.slice(0, 3)
                : undefined,
          },
        ]);
        return;
      }

      const aiId = `ai-${Date.now()}`;
      setLatestAnimatedId(aiId);
      const action = data.recommendedAction ?? 'none';
      const attachPlaces =
        shouldAttachNearbyPlaces(clean, action) && nearbyPlaces.length > 0;

      setMessages((prev) => [
        ...prev,
        {
          id: aiId,
          role: 'assistant',
          source: 'ai',
          text: data.reply || 'Stay calm and move toward a bright, populated safe location.',
          timestamp: nowShortTime(),
          urgency: data.urgency ?? 'caution',
          steps: Array.isArray(data.steps) ? data.steps : [],
          recommendedAction: action,
          suggestedPlaces: attachPlaces ? nearbyPlaces.slice(0, 3) : undefined,
        },
      ]);
    } catch {
      const builtin = buildBuiltInSafetyGuidance(clean, {
        hasRealGps,
        nearbyPlaces,
        guardianCount,
      });
      const offlineId = `builtin-${Date.now()}`;
      setLatestAnimatedId(offlineId);
      setMessages((prev) => [
        ...prev,
        {
          id: offlineId,
          role: 'assistant',
          source: 'builtin',
          notice: 'Network connection unavailable — sharing SafeHer’s built-in offline guidance.',
          text: builtin.reply,
          timestamp: nowShortTime(),
          urgency: builtin.urgency,
          steps: builtin.steps,
          recommendedAction: builtin.recommendedAction,
          suggestedPlaces:
            builtin.includeSafeZones && nearbyPlaces.length > 0
              ? nearbyPlaces.slice(0, 3)
              : undefined,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const renderMessageActions = (msg: AssistantMessage) => {
    const action = msg.recommendedAction;
    const showSos = action === 'sos' || msg.urgency === 'urgent';
    const showSafeZone =
      action === 'safezone' || (msg.suggestedPlaces && msg.suggestedPlaces.length > 0);
    const showCheckIn = action === 'checkin';
    const showGuardians = action === 'guardians';

    if (!showSos && !showSafeZone && !showCheckIn && !showGuardians) {
      return null;
    }

    return (
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {showSos && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => onActivateSos(false)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#A61C40] to-[#7A1431] hover:from-[#BA234A] hover:to-[#8C1838] text-[#FFF4EF] border border-[#E8C18A]/55 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-[0_6px_20px_rgba(214,160,165,0.26)]"
          >
            <ShieldAlert className="w-4 h-4 text-[#E8C18A]" />
            <span>Activate Smart SOS</span>
          </motion.button>
        )}

        {showSafeZone && (
          <button
            type="button"
            onClick={() => onNavigate('safezone')}
            className="btn-champagne min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-4 h-4" />
            <span>Open SafeZone Map</span>
          </button>
        )}

        {showCheckIn && (
          <button
            type="button"
            onClick={() => onNavigate('checkin')}
            className="btn-champagne min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Clock className="w-4 h-4" />
            <span>Start Smart Check-In</span>
          </button>
        )}

        {showGuardians && (
          <button
            type="button"
            onClick={() => onNavigate('guardians')}
            className="btn-burgundy-glass min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-[#E8C18A]" />
            <span>Open Guardian Circle</span>
          </button>
        )}

        {!hasRealGps && showSafeZone && (
          <button
            type="button"
            onClick={onRefreshLocation}
            className="btn-burgundy-glass min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#E8C18A] ${location.isLoading ? 'animate-spin' : ''}`} />
            <span>Detect Location</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#E8C18A]">
            SafeHer Companion · Personal Safety &amp; Solo Travel Support
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-[#FFF4EF] via-[#FFF4EF] to-[#E8C18A] bg-clip-text text-transparent mt-1">
            AI Safety Assistant
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => onActivateSos(false)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#A61C40] to-[#7A1431] hover:from-[#BA234A] hover:to-[#8C1838] border border-[#E8C18A]/55 text-xs sm:text-sm font-semibold text-[#FFF4EF] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-[0_8px_24px_rgba(166,28,64,0.35)]"
          >
            <ShieldAlert className="w-4 h-4 text-[#E8C18A]" />
            <span>Activate Smart SOS</span>
          </motion.button>

          <button
            type="button"
            onClick={() => {
              setMessages([initialWelcome]);
              setLatestAnimatedId(null);
            }}
            className="btn-burgundy-glass min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#D6A0A5]" />
            <span>New Chat</span>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Companion Presence, Quick Emergency Situations & Nearby SafeZones */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Companion Context Card */}
          <div className="rounded-3xl glass-card p-5 space-y-3.5">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/aistudio/image_54883a68.png"
                alt="SafeHer Safety Companion"
                className="w-16 h-20 object-contain shrink-0 select-none drop-shadow-[0_10px_20px_rgba(14,2,7,0.65)]"
              />
              <div className="min-w-0 space-y-1">
                <p className="font-display text-base font-bold text-[#FFF4EF]">
                  Your Safety Companion
                </p>
                <p className="text-xs text-[#D8BFC5] leading-relaxed">
                  Calm, practical steps for travelling alone. Guidance only — never contacts emergency services for you.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#D6A0A5]/20 flex flex-wrap items-center justify-between gap-2 text-xs text-[#D8BFC5]">
              <span>
                {hasRealGps
                  ? location.address || 'Live GPS active'
                  : 'GPS not enabled'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{guardianCount} Guardians</span>
              {!hasRealGps && (
                <button
                  type="button"
                  onClick={onRefreshLocation}
                  className="text-[#E8C18A] hover:text-[#FFF4EF] underline underline-offset-2 font-medium cursor-pointer"
                >
                  {location.isLoading ? 'Locating...' : 'Detect GPS'}
                </button>
              )}
            </div>
          </div>

          {/* Quick Emergency Situations */}
          <div className="rounded-3xl glass-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#E8C18A]">
                Quick Emergency Guidance
              </p>
              <Compass className="w-4 h-4 text-[#D6A0A5]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {EMERGENCY_QUICK_GUIDE.map((item) => (
                <motion.button
                  key={item.id}
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.985 }}
                  disabled={isLoading}
                  onClick={() => void sendMessage(item.prompt)}
                  className="w-full min-h-[48px] text-left px-3.5 py-2.5 rounded-2xl glass-subpanel hover:border-[#E8C18A]/50 hover:bg-[#51152E]/85 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#FFF4EF]">{item.title}</p>
                  <p className="text-[11px] text-[#D8BFC5] mt-0.5">{item.subtitle}</p>
                </motion.button>
              ))}
            </div>
          </div>

          {/* Live Nearby SafeZones Preview */}
          <div className="rounded-3xl glass-card p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#E8C18A]">
                Nearby SafeZones
              </p>
              <button
                type="button"
                onClick={() => onNavigate('safezone')}
                className="text-[11px] font-medium text-[#D6A0A5] hover:text-[#FFF4EF] underline underline-offset-2 cursor-pointer"
              >
                Open Map
              </button>
            </div>

            {!hasRealGps ? (
              <div className="space-y-2 text-xs text-[#D8BFC5]">
                <p>Enable GPS to include real nearby police, hospitals, and pharmacies in safety advice.</p>
                <button
                  type="button"
                  onClick={onRefreshLocation}
                  disabled={location.isLoading}
                  className="btn-burgundy-glass min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#E8C18A]" />
                  <span>{location.isLoading ? 'Detecting...' : 'Detect Location'}</span>
                </button>
              </div>
            ) : placesLoading ? (
              <p className="text-xs text-[#D8BFC5]">Checking nearby SafeZones...</p>
            ) : nearbyPlaces.length === 0 ? (
              <p className="text-xs text-[#D8BFC5]">
                No nearby SafeZones loaded yet. Open SafeZone Map to search around your position.
              </p>
            ) : (
              <div className="space-y-2">
                {nearbyPlaces.slice(0, 3).map((place) => {
                  const dist = formatPlaceDistance(place.distanceMeters);
                  return (
                    <div
                      key={place.id}
                      className="rounded-xl glass-subpanel px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#FFF4EF] truncate">{place.name}</p>
                        <p className="text-[11px] text-[#D8BFC5] truncate">
                          {place.primaryTypeLabel || place.category}
                          {dist ? ` · ${dist}` : ''}
                        </p>
                      </div>
                      {place.directionsUri && (
                        <a
                          href={place.directionsUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Directions to ${place.name}`}
                          className="min-h-[34px] min-w-[34px] rounded-lg bg-[#51152E] border border-[#D6A0A5]/30 flex items-center justify-center text-[#E8C18A] hover:text-[#FFF4EF] shrink-0"
                        >
                          <NavIcon className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  );
                })}
                {placesProvider && (
                  <p className="text-[10px] text-[#D8BFC5]/75">
                    Source: {placesProvider === 'google_places' ? 'Google Places' : 'OpenStreetMap'}
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Right: Chat Feed, Suggested Questions & Composer */}
        <section className="lg:col-span-8 rounded-3xl glass-card flex flex-col h-[620px] overflow-hidden">
          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isAiSource = msg.source === 'ai';
              const shouldAnimateTyping = !isUser && msg.id === latestAnimatedId;

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[84%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-br from-[#E8C18A] to-[#D6A0A5] text-[#2B0715] font-medium rounded-br-sm shadow-[0_8px_24px_rgba(18,2,8,0.45)]'
                        : 'bg-[#3D0B20]/92 border border-[#D6A0A5]/30 text-[#FFF4EF] rounded-bl-sm shadow-[inset_0_1px_0_rgba(232,193,138,0.1)]'
                    }`}
                  >
                    {/* Clear Source & Urgency Header on Assistant Bubbles */}
                    {!isUser && (
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pb-1.5 border-b border-[#D6A0A5]/20 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1.5 font-semibold ${
                            msg.urgency === 'urgent'
                              ? 'text-rose-200'
                              : msg.urgency === 'caution'
                                ? 'text-[#E8C18A]'
                                : 'text-[#D6A0A5]'
                          }`}
                        >
                          {msg.urgency === 'urgent' ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <MessageSquareHeart className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            {msg.urgency === 'urgent'
                              ? 'Urgent Safety Steps'
                              : msg.urgency === 'caution'
                                ? 'Travel Safety Precaution'
                                : 'Safety Support'}
                          </span>
                        </span>

                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            isAiSource ? 'text-[#E8C18A]' : 'text-[#D8BFC5]'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3 shrink-0" />
                          <span>
                            {isAiSource ? 'AI-Generated Advice' : 'Built-in Safety Guidance'}
                          </span>
                        </span>
                      </div>
                    )}

                    {msg.notice && (
                      <p className="text-[11px] text-[#E8C18A] mb-2">
                        {msg.notice}
                      </p>
                    )}

                    {isUser ? (
                      <p>{msg.text}</p>
                    ) : (
                      <SmoothTypedText
                        text={msg.text}
                        animateReveal={shouldAnimateTyping}
                      />
                    )}

                    {msg.steps && msg.steps.length > 0 && (
                      <motion.ol
                        initial={shouldAnimateTyping ? { opacity: 0, y: 4 } : false}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: shouldAnimateTyping ? 0.18 : 0 }}
                        className="mt-3 space-y-2 text-xs sm:text-sm text-[#FFF4EF]/95"
                      >
                        {msg.steps.map((step, i) => (
                          <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                            <span className="w-5 h-5 rounded-full bg-[#51152E] border border-[#E8C18A]/45 text-[11px] font-mono-tabular font-semibold text-[#E8C18A] flex items-center justify-center shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </motion.ol>
                    )}

                    {/* Inline Real Nearby SafeZone Suggestions */}
                    {msg.suggestedPlaces && msg.suggestedPlaces.length > 0 && (
                      <div className="mt-3.5 pt-3 border-t border-[#D6A0A5]/20 space-y-2">
                        <p className="text-[11px] font-semibold text-[#E8C18A]">
                          Closest SafeZone Locations Around You
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.suggestedPlaces.map((place) => {
                            const dist = formatPlaceDistance(place.distanceMeters);
                            return (
                              <div
                                key={place.id}
                                className="rounded-xl bg-[#2B0715]/80 border border-[#D6A0A5]/25 px-3 py-2 text-xs flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#FFF4EF] truncate">
                                    {place.name}
                                  </p>
                                  <p className="text-[11px] text-[#D8BFC5] truncate">
                                    {place.primaryTypeLabel || place.category}
                                    {dist ? ` · ${dist}` : ''}
                                  </p>
                                </div>
                                {place.directionsUri && (
                                  <a
                                    href={place.directionsUri}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] font-semibold text-[#E8C18A] hover:text-[#FFF4EF] inline-flex items-center gap-1 shrink-0"
                                  >
                                    <span>Go</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {renderMessageActions(msg)}
                  </div>

                  <span className="mt-1 text-[10px] font-mono-tabular text-[#D8BFC5]/65 px-1">
                    {msg.timestamp}
                  </span>
                </motion.div>
              );
            })}

            {/* Smooth Typing Indicator */}
            {isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl rounded-bl-sm bg-[#3D0B20]/90 border border-[#D6A0A5]/30 w-fit"
              >
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      animate={{ y: [0, -4, 0], opacity: [0.45, 1, 0.45] }}
                      transition={{
                        duration: 0.9,
                        delay: dot * 0.16,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="w-2 h-2 rounded-full bg-[#E8C18A]"
                    />
                  ))}
                </div>
                <span className="text-xs text-[#D8BFC5]">
                  Preparing calm safety guidance...
                </span>
              </motion.div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick-Access Suggested Questions Bar */}
          <div className="px-3 sm:px-4 pt-2.5 pb-2 border-t border-[#D6A0A5]/15 bg-[#2B0715]/60 flex items-center gap-2 overflow-x-auto">
            {SUGGESTED_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                disabled={isLoading}
                onClick={() => void sendMessage(question)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-[#51152E]/80 hover:bg-[#51152E] border border-[#D6A0A5]/25 hover:border-[#E8C18A]/50 text-[11px] text-[#FFF4EF] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {question}
              </button>
            ))}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 sm:p-4 border-t border-[#D6A0A5]/20 flex items-center gap-2.5 bg-[#2B0715]/90 backdrop-blur-xl"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for solo travel advice or describe what is happening..."
              aria-label="Ask the SafeHer Safety Assistant"
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl glass-subpanel text-[#FFF4EF] text-sm placeholder:text-[#D8BFC5]/45 focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              className="btn-champagne min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl disabled:opacity-45 font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Ask</span>
            </motion.button>
          </form>
        </section>
      </div>
    </div>
  );
};
