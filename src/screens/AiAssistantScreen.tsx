import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  ShieldAlert,
  MapPin,
  Clock,
  Users,
  AlertCircle,
  Loader2,
  Trash2,
} from 'lucide-react';
import { Mascot } from '../components/Mascot';
import {
  AssistantMessage,
  LocationState,
  MascotMood,
  ScreenId,
} from '../types/safety';

interface AiAssistantScreenProps {
  location: LocationState;
  activeCheckIn: boolean;
  guardianCount: number;
  onNavigate: (screen: ScreenId) => void;
}

const QUICK_SCENARIOS = [
  'I am walking alone at night and feel uneasy. What should I do right now?',
  'My rideshare driver took an unfamiliar route. How do I handle this safely?',
  'I think someone has been following me for two blocks.',
  'Waiting at a quiet transit stop late in the evening — give me quick safety tips.',
];

const INITIAL_MESSAGE: AssistantMessage = {
  id: 'welcome-msg',
  role: 'assistant',
  text: 'Hi! I am your SafeHer Safety Assistant. Tell me what is happening around you—whether you are commuting late, feeling uneasy in a cab, or planning a solo walk—and I will share calm, practical steps.',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  urgency: 'calm',
  steps: [
    'Pick a quick situation below or type your own scenario.',
    'If you are in immediate danger, tap Smart SOS right away or dial local emergency services (112 / 911).',
  ],
  recommendedAction: 'none',
};

export const AiAssistantScreen: React.FC<AiAssistantScreenProps> = ({
  location,
  activeCheckIn,
  guardianCount,
  onNavigate,
}) => {
  const [messages, setMessages] = useState<AssistantMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const latestAssistant = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant' && !m.isError);

  const mascotMood: MascotMood =
    latestAssistant?.urgency === 'urgent'
      ? 'concerned'
      : latestAssistant?.urgency === 'calm'
        ? 'happy'
        : 'waving';

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || isLoading) return;

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: nowLabel,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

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
            locationLabel: location.label,
            activeCheckIn,
            guardianCount,
          },
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        urgency?: 'calm' | 'caution' | 'urgent';
        reply?: string;
        steps?: string[];
        recommendedAction?: 'none' | 'sos' | 'checkin' | 'safezone' | 'guardians';
      };

      if (!response.ok || data.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              'Unable to connect to the AI Safety Assistant right now. If you feel unsafe, use Smart SOS or call local emergency services.',
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
            isError: true,
            recommendedAction: 'sos',
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'Stay calm and move toward a well-lit public space.',
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          urgency: data.urgency ?? 'caution',
          steps: Array.isArray(data.steps) ? data.steps : [],
          recommendedAction: data.recommendedAction ?? 'none',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Network error reaching the AI Safety Assistant. If you are in immediate danger, please open Smart SOS or call 112 / 911.',
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          isError: true,
          recommendedAction: 'sos',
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

  const renderActionShortcut = (action?: AssistantMessage['recommendedAction']) => {
    if (!action || action === 'none') return null;

    const map: Record<
      Exclude<NonNullable<AssistantMessage['recommendedAction']>, 'none'>,
      { label: string; screen: ScreenId; Icon: React.ComponentType<{ className?: string }>; tone: string }
    > = {
      sos: {
        label: 'Open Smart SOS',
        screen: 'sos',
        Icon: ShieldAlert,
        tone: 'bg-rose-600 hover:bg-rose-500 text-white',
      },
      safezone: {
        label: 'View Nearby SafeZones',
        screen: 'safezone',
        Icon: MapPin,
        tone: 'bg-purple-600 hover:bg-purple-500 text-white',
      },
      checkin: {
        label: 'Start Smart Check-In',
        screen: 'checkin',
        Icon: Clock,
        tone: 'bg-purple-600 hover:bg-purple-500 text-white',
      },
      guardians: {
        label: 'Open Guardian Circle',
        screen: 'guardians',
        Icon: Users,
        tone: 'bg-indigo-600 hover:bg-indigo-500 text-white',
      },
    };

    const cfg = map[action];
    const ActionIcon = cfg.Icon;

    return (
      <button
        type="button"
        onClick={() => onNavigate(cfg.screen)}
        className={`mt-3 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${cfg.tone}`}
      >
        <ActionIcon className="w-4 h-4" />
        <span>{cfg.label}</span>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-pink-300">
            AI Safety Assistant · Situation-Based Guidance
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Calm, Actionable Safety Support
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setMessages([INITIAL_MESSAGE])}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#10142A] hover:bg-[#171B38] border border-purple-500/20 text-xs font-medium text-slate-300 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Reset Chat</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Context Mascot & Quick Situation Starters */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 flex flex-col items-center text-center space-y-2">
            <Mascot mood={mascotMood} size="md" />
            <p className="text-xs font-medium text-purple-200">
              Aria · {mascotMood === 'concerned' ? 'Alert & Focused' : 'Listening'}
            </p>
            <p className="text-xs text-slate-400">
              Guidance adapts to your active context ({guardianCount} guardians · {location.isSampleFallback ? 'Sample GPS' : 'Live GPS'}).
            </p>
          </div>

          <div className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-purple-200 px-1">
              Common Situations
            </p>
            <div className="space-y-2">
              {QUICK_SCENARIOS.map((scenario) => (
                <button
                  key={scenario}
                  type="button"
                  disabled={isLoading}
                  onClick={() => void sendMessage(scenario)}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#090D1F] hover:bg-[#151A36] border border-purple-500/15 hover:border-pink-400/40 text-xs text-slate-200 leading-relaxed transition-colors disabled:opacity-50"
                >
                  {scenario}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Chat Feed & Composer */}
        <div className="lg:col-span-8 rounded-3xl bg-[#10142A] border border-purple-500/20 flex flex-col h-[560px]">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-br from-purple-600 to-pink-600 text-white rounded-br-sm'
                        : msg.isError
                          ? 'bg-rose-500/10 border border-rose-400/35 text-rose-100 rounded-bl-sm'
                          : 'bg-[#171B38] border border-purple-500/20 text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    {msg.isError && (
                      <div className="flex items-center gap-1.5 text-rose-300 font-semibold text-xs mb-1">
                        <AlertCircle className="w-4 h-4" />
                        <span>Assistant Unavailable</span>
                      </div>
                    )}

                    {!isUser && msg.urgency && !msg.isError && (
                      <p
                        className={`text-[11px] font-semibold mb-1 ${
                          msg.urgency === 'urgent'
                            ? 'text-rose-300'
                            : msg.urgency === 'caution'
                              ? 'text-amber-300'
                              : 'text-purple-300'
                        }`}
                      >
                        {msg.urgency === 'urgent'
                          ? 'High-Priority Safety Guidance'
                          : msg.urgency === 'caution'
                            ? 'Situational Precaution'
                            : 'Safety Guidance'}
                      </p>
                    )}

                    <p>{msg.text}</p>

                    {msg.steps && msg.steps.length > 0 && (
                      <ol className="mt-3 space-y-1.5 text-xs sm:text-sm text-purple-100 list-decimal list-inside">
                        {msg.steps.map((step, i) => (
                          <li key={i} className="leading-relaxed">
                            {step}
                          </li>
                        ))}
                      </ol>
                    )}

                    {renderActionShortcut(msg.recommendedAction)}
                  </div>
                  <span className="mt-1 text-[10px] font-mono-tabular text-slate-500 px-1">
                    {msg.timestamp}
                  </span>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-purple-200 px-3 py-2 rounded-xl bg-[#171B38] w-fit">
                <Loader2 className="w-4 h-4 animate-spin text-pink-400" />
                <span>Preparing safety guidance...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 sm:p-4 border-t border-purple-500/20 flex items-center gap-2.5 bg-[#0C1022] rounded-b-3xl"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe your situation or ask for safety guidance..."
              aria-label="Describe your safety situation"
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#070A16] border border-purple-500/25 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-pink-400"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              className="min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 disabled:opacity-45 text-white font-semibold text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
