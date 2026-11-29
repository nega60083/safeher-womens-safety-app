import React, { useEffect, useState } from 'react';
import {
  User,
  MapPin,
  Shield,
  RotateCcw,
  Check,
  Users,
  Lock,
  RefreshCw,
} from 'lucide-react';
import {
  GuardianContact,
  LocationState,
  SafetyPreferences,
  ScreenId,
  UserProfile,
} from '../types/safety';

interface ProfileScreenProps {
  profile: UserProfile;
  preferences: SafetyPreferences;
  guardians: GuardianContact[];
  location: LocationState;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdatePreferences: (next: SafetyPreferences) => void;
  onRefreshLocation: () => void;
  onResetDemoData: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  preferences,
  guardians,
  location,
  onUpdateProfile,
  onUpdatePreferences,
  onRefreshLocation,
  onResetDemoData,
  onNavigate,
}) => {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleReset = () => {
    onResetDemoData();
    setSavedNotice(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-purple-300">
          Profile & Privacy · Saved Locally
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
          Personal Details & Safety Preferences
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Manage your medical emergency card, Guardian Circle summary, and location privacy controls.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: User Details Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-base font-display font-semibold text-white">
              <User className="w-5 h-5 text-pink-400" />
              <span>Safety Profile Card</span>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                <Check className="w-4 h-4" />
                Saved locally
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-name" className="block text-xs font-medium text-purple-200">
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-phone" className="block text-xs font-medium text-purple-200">
                Phone Number (Demo)
              </label>
              <input
                id="prof-phone"
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-blood" className="block text-xs font-medium text-purple-200">
                Blood Group
              </label>
              <input
                id="prof-blood"
                type="text"
                value={draft.bloodGroup}
                onChange={(e) => setDraft({ ...draft, bloodGroup: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-phrase" className="block text-xs font-medium text-purple-200">
                Trusted Safe Word
              </label>
              <input
                id="prof-phrase"
                type="text"
                value={draft.safetyPhrase}
                onChange={(e) => setDraft({ ...draft, safetyPhrase: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm focus:outline-none focus:border-pink-400"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-home" className="block text-xs font-medium text-purple-200">
              Home Neighborhood / District
            </label>
            <input
              id="prof-home"
              type="text"
              value={draft.homeArea}
              onChange={(e) => setDraft({ ...draft, homeArea: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm focus:outline-none focus:border-pink-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-med" className="block text-xs font-medium text-purple-200">
              Emergency Medical Notes
            </label>
            <textarea
              id="prof-med"
              rows={2}
              value={draft.medicalNotes}
              onChange={(e) => setDraft({ ...draft, medicalNotes: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm focus:outline-none focus:border-pink-400"
            />
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold text-sm cursor-pointer"
            >
              Save Profile Locally
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] text-xs font-medium text-slate-300 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          </div>
        </form>

        {/* Right: Privacy, Location & Emergency Contacts Summary */}
        <div className="lg:col-span-5 space-y-5">
          {/* Privacy Toggles */}
          <div className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 space-y-4">
            <div className="flex items-center gap-2 text-base font-display font-semibold text-white">
              <Lock className="w-4.5 h-4.5 text-purple-300" />
              <span>Privacy & Alert Settings</span>
            </div>

            <div className="space-y-3">
              {[
                {
                  key: 'defaultSilentSos' as const,
                  title: 'Default to Silent SOS Mode',
                  desc: 'Trigger discreet alerts without audible siren by default.',
                },
                {
                  key: 'autoSirenOnEscalation' as const,
                  title: 'Auto-Siren on 30s Escalation',
                  desc: 'Sound demo siren if unacknowledged after 30 seconds.',
                },
                {
                  key: 'shareLiveCoordinatesInSos' as const,
                  title: 'Include GPS Coordinates in SOS',
                  desc: 'Attach coordinates to simulated guardian messages.',
                },
              ].map((item) => {
                const enabled = preferences[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() =>
                      onUpdatePreferences({
                        ...preferences,
                        [item.key]: !enabled,
                      })
                    }
                    className="w-full text-left flex items-center justify-between gap-4 py-2 border-b border-purple-500/15 last:border-none"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">{item.title}</p>
                      <p className="text-xs text-slate-400">{item.desc}</p>
                    </div>
                    <span
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                        enabled ? 'bg-pink-600 justify-end' : 'bg-slate-700 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Location Permission Card */}
          <div className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <MapPin className="w-4 h-4 text-pink-400" />
                <span>Location Permission</span>
              </div>
              <span className="text-xs font-medium text-purple-200 capitalize">
                {location.permission}
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              {location.isSampleFallback
                ? 'Using clearly labelled sample district coordinates because live browser GPS is unavailable or not yet granted.'
                : `Live browser GPS active (${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}).`}
            </p>

            <button
              type="button"
              onClick={onRefreshLocation}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-purple-600/25 hover:bg-purple-600/35 border border-purple-400/35 text-xs font-semibold text-purple-100 flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Request / Refresh Browser Location</span>
            </button>
          </div>

          {/* Emergency Contacts Quick Summary */}
          <div className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Users className="w-4 h-4 text-purple-300" />
                <span>Emergency Contacts ({guardians.length})</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('guardians')}
                className="text-xs font-medium text-pink-300 hover:text-pink-200 underline underline-offset-2"
              >
                Manage Circle
              </button>
            </div>

            <div className="space-y-1.5 text-xs text-slate-300">
              {guardians.slice(0, 3).map((g) => (
                <div key={g.id} className="flex items-center justify-between py-1">
                  <span className="truncate">{g.name} · {g.relationship}</span>
                  <span className="text-slate-400 font-mono-tabular shrink-0 ml-2">{g.tier}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-purple-500/15 flex items-start gap-2 text-[11px] text-slate-400">
              <Shield className="w-3.5 h-3.5 text-purple-300 shrink-0 mt-0.5" />
              <span>
                All data stays in browser localStorage. Simulated alerts do not contact carriers or emergency services.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
