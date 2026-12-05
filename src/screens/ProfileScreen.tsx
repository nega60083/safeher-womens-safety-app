import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Database,
  Download,
  HeartPulse,
  Lock,
  MapPin,
  Phone,
  Radar,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sliders,
  Trash2,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { EmergencyCallTestPanel } from '../components/EmergencyCallTestPanel';
import { resolveEscalationGuardians } from '../utils/guardianCalling';
import {
  GuardianContact,
  LocationPermissionState,
  LocationState,
  SafetyPreferences,
  ScreenId,
  UserProfile,
} from '../types/safety';

type NotificationPermissionUIState = NotificationPermission | 'unsupported';
type ProfileSectionFilter = 'all' | 'profile' | 'permissions' | 'settings' | 'privacy';

interface ProfileScreenProps {
  profile: UserProfile;
  preferences: SafetyPreferences;
  guardians: GuardianContact[];
  location: LocationState;
  checkInHistoryCount: number;
  alertLogsCount: number;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdatePreferences: (next: SafetyPreferences) => void;
  onRefreshLocation: () => void;
  onClearCheckInHistory: () => void;
  onClearAlertLogs: () => void;
  onResetDemoData: () => void;
  onNavigate: (screen: ScreenId) => void;
}

const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const SOS_COUNTDOWN_OPTIONS = [15, 30, 45, 60];
const CHECKIN_GRACE_OPTIONS = [15, 30, 45, 60];
const CALL_TIMEOUT_OPTIONS = [10, 15, 20, 30, 45];
const REMINDER_LEAD_OPTIONS = [1, 2, 5];

function readNotificationPermission(): NotificationPermissionUIState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function getLocationPermissionCopy(permission: LocationPermissionState) {
  switch (permission) {
    case 'granted':
      return {
        label: 'Enabled',
        tone: 'text-emerald-200',
        detail: 'Live GPS is permitted for SOS alerts, Smart Check-In, and SafeZone discovery.',
      };
    case 'denied':
      return {
        label: 'Blocked in Browser',
        tone: 'text-rose-200',
        detail:
          'Location access is blocked. Re-enable Location in your browser site settings, then tap Retry.',
      };
    case 'unavailable':
      return {
        label: 'Unavailable',
        tone: 'text-[#E8C18A]',
        detail: 'Device geolocation is unavailable on this browser or hardware.',
      };
    default:
      return {
        label: 'Not Granted Yet',
        tone: 'text-[#E8C18A]',
        detail: 'SafeHer will not access GPS until you grant browser location permission.',
      };
  }
}

function getNotificationPermissionCopy(state: NotificationPermissionUIState) {
  switch (state) {
    case 'granted':
      return {
        label: 'Enabled',
        tone: 'text-emerald-200',
        detail: 'Browser alerts can notify you when Smart Check-In arrival reminders trigger.',
      };
    case 'denied':
      return {
        label: 'Blocked in Browser',
        tone: 'text-rose-200',
        detail:
          'Notifications are blocked in site settings. Allow notifications in your browser settings to re-enable.',
      };
    case 'unsupported':
      return {
        label: 'Not Supported',
        tone: 'text-[#D8BFC5]',
        detail: 'This browser does not support Web Notifications; in-app alerts and sound chimes still work.',
      };
    default:
      return {
        label: 'Not Granted Yet',
        tone: 'text-[#E8C18A]',
        detail: 'Allow notification permission to receive Smart Check-In arrival alerts while the tab is open.',
      };
  }
}

async function compressAvatarFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image'));
      el.src = objectUrl;
    });

    const maxEdge = 256;
    const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || maxEdge) * scale));
    const height = Math.max(1, Math.round((img.height || maxEdge) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable');
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.84);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface ToggleSwitchProps {
  checked: boolean;
  label: string;
  description: string;
  onToggle: () => void;
}

const ToggleSwitchRow: React.FC<ToggleSwitchProps> = ({
  checked,
  label,
  description,
  onToggle,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className="w-full min-h-[52px] text-left flex items-center justify-between gap-4 py-3 border-b border-[#D6A0A5]/18 last:border-none cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C18A] rounded-lg"
  >
    <div className="space-y-0.5 pr-2">
      <p className="text-sm font-medium text-[#FFF4EF] group-hover:text-[#E8C18A] transition-colors">
        {label}
      </p>
      <p className="text-xs text-[#D8BFC5] leading-relaxed">{description}</p>
    </div>
    <span
      className={`w-11 h-6 rounded-full p-0.5 transition-all shrink-0 flex items-center ${
        checked
          ? 'bg-gradient-to-r from-[#E8C18A] to-[#D6A0A5] justify-end shadow-[0_0_12px_rgba(232,193,138,0.38)]'
          : 'bg-[#2B0715] border border-[#D6A0A5]/35 justify-start'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        className={`w-5 h-5 rounded-full shadow ${checked ? 'bg-[#2B0715]' : 'bg-[#FFF4EF]'}`}
      />
    </span>
  </button>
);

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  preferences,
  guardians,
  location,
  checkInHistoryCount,
  alertLogsCount,
  onUpdateProfile,
  onUpdatePreferences,
  onRefreshLocation,
  onClearCheckInHistory,
  onClearAlertLogs,
  onResetDemoData,
  onNavigate,
}) => {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [sectionFilter, setSectionFilter] = useState<ProfileSectionFilter>('all');
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionUIState>(() =>
    readNotificationPermission()
  );
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [testResetCount, setTestResetCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    setNotifPermission(readNotificationPermission());
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let active = true;
    let statusObj: PermissionStatus | null = null;
    navigator.permissions
      .query({ name: 'notifications' })
      .then((res) => {
        if (!active) return;
        statusObj = res;
        res.onchange = () => {
          if (active) {
            setNotifPermission(readNotificationPermission());
          }
        };
      })
      .catch(() => {
        // Ignore unsupported query
      });
    return () => {
      active = false;
      if (statusObj) statusObj.onchange = null;
    };
  }, []);

  const { primary, secondary, excluded } = useMemo(
    () => resolveEscalationGuardians(guardians),
    [guardians]
  );

  const initials = useMemo(() => {
    const parts = draft.name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'SH';
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  }, [draft.name]);

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file (PNG, JPG, or WebP).');
      return;
    }
    try {
      setPhotoError(null);
      const compressed = await compressAvatarFile(file);
      const next = { ...draft, photoDataUrl: compressed };
      setDraft(next);
      onUpdateProfile(next);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      setPhotoError('Could not process the selected photo. Try another image.');
    }
  };

  const handleRemovePhoto = () => {
    setPhotoError(null);
    const next = { ...draft, photoDataUrl: null };
    setDraft(next);
    onUpdateProfile(next);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: UserProfile = {
      ...draft,
      name: draft.name.trim() || 'SafeHer User',
      phone: draft.phone.trim(),
      email: (draft.email || '').trim(),
      bloodGroup: draft.bloodGroup.trim() || 'Not set',
      homeArea: draft.homeArea.trim(),
      medicalNotes: draft.medicalNotes.trim(),
      safetyPhrase: draft.safetyPhrase.trim(),
    };
    setDraft(cleaned);
    onUpdateProfile(cleaned);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleRequestNotifications = async () => {
    setNotifFeedback(null);
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      setNotifFeedback('Web Notifications are not supported by this browser.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        onUpdatePreferences({ ...preferences, browserNotificationsEnabled: true });
        setNotifFeedback('Browser notifications granted.');
      } else if (result === 'denied') {
        setNotifFeedback('Blocked by browser. Enable notifications in your browser site settings.');
      } else {
        setNotifFeedback('Notification prompt dismissed. Permission has not been granted.');
      }
    } catch {
      setNotifFeedback('Unable to request notification permission in this browser context.');
    }
  };

  const handleExportSafetyBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: {
        name: profile.name,
        phone: profile.phone,
        email: profile.email || '',
        bloodGroup: profile.bloodGroup,
        homeArea: profile.homeArea,
        medicalNotes: profile.medicalNotes,
        safetyPhrase: profile.safetyPhrase,
      },
      preferences,
      guardians: guardians.map((g) => ({
        name: g.name,
        relationship: g.relationship,
        phone: g.phone,
        tier: g.tier,
        available: g.available !== false,
        smsConsent: Boolean(g.smsConsent),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `safeher-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDataNotice('Exported safety backup JSON.');
    window.setTimeout(() => setDataNotice(null), 3000);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4500);
      return;
    }
    onResetDemoData();
    setConfirmReset(false);
    setTestResetCount((c) => c + 1);
    setSavedNotice(false);
    setDataNotice('Restored default SafeHer profile and settings.');
    window.setTimeout(() => setDataNotice(null), 3000);
  };

  const locMeta = getLocationPermissionCopy(location.permission);
  const notifMeta = getNotificationPermissionCopy(notifPermission);
  const hasCoordinates = location.latitude !== null && location.longitude !== null;

  const showProfileSection = sectionFilter === 'all' || sectionFilter === 'profile';
  const showPermissionsSection = sectionFilter === 'all' || sectionFilter === 'permissions';
  const showSettingsSection = sectionFilter === 'all' || sectionFilter === 'settings';
  const showPrivacySection = sectionFilter === 'all' || sectionFilter === 'privacy';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#E8C18A]">
            Profile &amp; Safety Settings ·{' '}
            {preferences.localPersistenceEnabled ? 'Saved on This Device' : 'Session Only'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-[#FFF4EF] via-[#FFF4EF] to-[#E8C18A] bg-clip-text text-transparent mt-1">
            Personal Profile &amp; Safety Preferences
          </h1>
          <p className="text-sm text-[#D8BFC5] mt-1 max-w-2xl">
            Update your emergency details, review Primary and Secondary Guardians, verify real permissions, and tailor countdowns and privacy.
          </p>
        </div>

        {/* Clean Segmented Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter Profile and Settings Sections"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#3D0B20]/90 border border-[#D6A0A5]/25 self-start lg:self-auto"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'profile', label: 'Profile' },
              { id: 'permissions', label: 'Permissions' },
              { id: 'settings', label: 'Safety' },
              { id: 'privacy', label: 'Privacy' },
            ] as const
          ).map((tab) => {
            const active = sectionFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSectionFilter(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#E8C18A] to-[#D6A0A5] text-[#2B0715] font-semibold shadow-sm'
                    : 'text-[#D8BFC5] hover:text-[#FFF4EF]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Profile Card, Personal Details, Emergency Info & Saved Guardians */}
        {showProfileSection && (
          <div
            className={`${
              sectionFilter === 'profile' ? 'lg:col-span-12' : 'lg:col-span-7'
            } space-y-6`}
          >
            {/* Elegant User Profile Identity + Photo Card */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl glass-card p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#D6A0A5]/20">
                <div className="flex items-center gap-4">
                  <div className="relative shrink-0">
                    {draft.photoDataUrl ? (
                      <img
                        src={draft.photoDataUrl}
                        alt={draft.name || 'Profile portrait'}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-2xl object-cover border-2 border-[#E8C18A]/70 shadow-[0_10px_28px_rgba(18,2,8,0.45)]"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#6A1636] via-[#4D1027] to-[#2B0715] border border-[#E8C18A]/55 flex items-center justify-center shadow-[0_10px_28px_rgba(18,2,8,0.45)]">
                        <span className="font-display text-2xl font-bold text-[#E8C18A]">
                          {initials}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFF4EF] truncate">
                      {draft.name || 'SafeHer User'}
                    </h2>
                    <p className="text-xs text-[#D8BFC5] truncate">
                      {draft.homeArea || 'No neighborhood set'}
                    </p>
                    <p className="text-xs text-[#E8C18A] font-medium">
                      Blood {draft.bloodGroup || 'Not set'} · Safe Word: {draft.safetyPhrase || 'Not set'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoSelected(e)}
                    className="hidden"
                    aria-label="Upload profile photo"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-burgundy-glass min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#E8C18A]" />
                    <span>{draft.photoDataUrl ? 'Change Photo' : 'Add Photo'}</span>
                  </button>
                  {draft.photoDataUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-[#D6A0A5]/25 text-xs text-[#D8BFC5] hover:text-[#FFF4EF] hover:border-[#D6A0A5]/50 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {photoError && (
                <p className="text-xs text-rose-200">{photoError}</p>
              )}

              {/* Personal Details & Emergency Info Form */}
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-display font-semibold text-[#FFF4EF]">
                      <User className="w-4 h-4 text-[#E8C18A]" />
                      <span>Personal Details</span>
                    </div>
                    {savedNotice && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                        <Check className="w-4 h-4" />
                        <span>
                          {preferences.localPersistenceEnabled
                            ? 'Saved on device'
                            : 'Saved for session'}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="prof-name" className="block text-xs font-medium text-[#D8BFC5]">
                        Full / Display Name
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel text-[#FFF4EF] text-sm focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="prof-phone" className="block text-xs font-medium text-[#D8BFC5]">
                        Phone Number
                      </label>
                      <input
                        id="prof-phone"
                        type="tel"
                        value={draft.phone}
                        onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel text-[#FFF4EF] text-sm focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="prof-email" className="block text-xs font-medium text-[#D8BFC5]">
                        Email (Optional)
                      </label>
                      <input
                        id="prof-email"
                        type="email"
                        placeholder="you@example.com"
                        value={draft.email ?? ''}
                        onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel text-[#FFF4EF] placeholder:text-[#D8BFC5]/45 text-sm focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="prof-home" className="block text-xs font-medium text-[#D8BFC5]">
                        Home Neighborhood / Area
                      </label>
                      <input
                        id="prof-home"
                        type="text"
                        value={draft.homeArea}
                        onChange={(e) => setDraft({ ...draft, homeArea: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel text-[#FFF4EF] text-sm focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {/* Emergency Information */}
                <div className="pt-5 border-t border-[#D6A0A5]/20 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-display font-semibold text-[#FFF4EF]">
                    <HeartPulse className="w-4 h-4 text-[#E8C18A]" />
                    <span>Emergency Information</span>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-[#D8BFC5]">Blood Group</span>
                    <div className="flex flex-wrap gap-1.5">
                      {BLOOD_GROUPS.map((bg) => (
                        <button
                          key={bg}
                          type="button"
                          onClick={() => setDraft({ ...draft, bloodGroup: bg })}
                          className={`min-h-[38px] min-w-[44px] px-3 py-1 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            draft.bloodGroup === bg
                              ? 'bg-[#E8C18A]/24 border-[#E8C18A]/75 text-[#FFF4EF] font-semibold'
                              : 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5] hover:text-[#FFF4EF]'
                          }`}
                        >
                          {bg}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="prof-phrase" className="block text-xs font-medium text-[#D8BFC5]">
                        Trusted Safe Word
                      </label>
                      <input
                        id="prof-phrase"
                        type="text"
                        value={draft.safetyPhrase}
                        onChange={(e) => setDraft({ ...draft, safetyPhrase: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel text-[#FFF4EF] text-sm focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="prof-blood-custom" className="block text-xs font-medium text-[#D8BFC5]">
                        Custom Blood Type Label
                      </label>
                      <input
                        id="prof-blood-custom"
                        type="text"
                        value={draft.bloodGroup}
                        onChange={(e) => setDraft({ ...draft, bloodGroup: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-subpanel text-[#FFF4EF] text-sm focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="prof-med" className="block text-xs font-medium text-[#D8BFC5]">
                      Allergies, Medications &amp; Medical Notes
                    </label>
                    <textarea
                      id="prof-med"
                      rows={2}
                      value={draft.medicalNotes}
                      onChange={(e) => setDraft({ ...draft, medicalNotes: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-subpanel text-[#FFF4EF] text-sm focus:outline-none focus:border-[#E8C18A]/70 transition-colors"
                    />
                  </div>
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.985 }}
                    className="btn-champagne min-h-[44px] px-6 py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
                  >
                    Save Profile &amp; Emergency Info
                  </motion.button>
                  <span className="text-xs text-[#D8BFC5]">
                    Only visible to you on this device
                  </span>
                </div>
              </form>
            </motion.section>

            {/* Saved Guardian Details Card (Primary & Secondary Preserved) */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl glass-card p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D6A0A5]/25 to-[#E8C18A]/20 border border-[#D6A0A5]/35 flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4 text-[#E8C18A]" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#FFF4EF]">
                      Saved Emergency Guardians
                    </h2>
                    <p className="text-xs text-[#D8BFC5]">
                      Escalation calls and GPS alerts target only these two guardians
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('guardians')}
                  className="btn-burgundy-glass min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#E8C18A] hover:text-[#FFF4EF] cursor-pointer whitespace-nowrap"
                >
                  Edit Guardian Circle
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Primary Guardian */}
                <div className="glass-subpanel rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#E8C18A]">Primary · 1st Call</span>
                    {primary && (
                      <span
                        className={
                          primary.available !== false ? 'text-emerald-300' : 'text-[#D8BFC5]'
                        }
                      >
                        {primary.available !== false ? 'Available' : 'Unavailable'}
                      </span>
                    )}
                  </div>
                  {primary ? (
                    <>
                      <p className="font-display font-semibold text-base text-[#FFF4EF] truncate">
                        {primary.name}
                      </p>
                      <p className="text-xs text-[#D8BFC5]">
                        {primary.relationship} ·{' '}
                        <span className="font-mono-tabular text-[#FFF4EF]">{primary.phone}</span>
                      </p>
                      <p className="text-[11px] text-[#D8BFC5]/80">
                        SMS Consent: {primary.smsConsent ? 'Confirmed' : 'Not confirmed'}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-[#E8C18A]">
                      No Primary Guardian assigned. Add one in Guardian Circle.
                    </p>
                  )}
                </div>

                {/* Secondary Guardian */}
                <div className="glass-subpanel rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#D6A0A5]">Secondary · Fallback Call</span>
                    {secondary && (
                      <span
                        className={
                          secondary.available !== false ? 'text-emerald-300' : 'text-[#D8BFC5]'
                        }
                      >
                        {secondary.available !== false ? 'Available' : 'Unavailable'}
                      </span>
                    )}
                  </div>
                  {secondary ? (
                    <>
                      <p className="font-display font-semibold text-base text-[#FFF4EF] truncate">
                        {secondary.name}
                      </p>
                      <p className="text-xs text-[#D8BFC5]">
                        {secondary.relationship} ·{' '}
                        <span className="font-mono-tabular text-[#FFF4EF]">{secondary.phone}</span>
                      </p>
                      <p className="text-[11px] text-[#D8BFC5]/80">
                        SMS Consent: {secondary.smsConsent ? 'Confirmed' : 'Not confirmed'}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-[#D8BFC5]">
                      No Secondary Guardian assigned yet.
                    </p>
                  )}
                </div>
              </div>

              {excluded.length > 0 && (
                <p className="text-xs text-[#D8BFC5]">
                  Standby contacts ({excluded.map((c) => c.name).join(', ')}) are not called or notified during SOS.
                </p>
              )}

              <div className="pt-2 border-t border-[#D6A0A5]/18 flex items-start gap-2 text-xs text-[#D8BFC5]">
                <Phone className="w-3.5 h-3.5 text-[#E8C18A] shrink-0 mt-0.5" />
                <span>
                  Automatic emergency calling targets only Primary then Secondary Guardians (never 112 or other contacts). Browser tabs open your phone dialler manually.
                </span>
              </div>
            </motion.section>
          </div>
        )}

        {/* RIGHT COLUMN: Permissions, Safety Settings, Countdowns, Detection, Privacy & Data */}
        {(showPermissionsSection || showSettingsSection || showPrivacySection) && (
          <div
            className={`${
              sectionFilter === 'all' ? 'lg:col-span-5' : 'lg:col-span-12'
            } space-y-5`}
          >
          {/* PERMISSIONS SECTION */}
          {showPermissionsSection && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl glass-card p-5 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D6A0A5]/25 to-[#E8C18A]/20 border border-[#D6A0A5]/35 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#E8C18A]" />
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#FFF4EF]">
                    Device Permissions
                  </h2>
                  <p className="text-xs text-[#D8BFC5]">
                    Live browser permission state — never simulated as granted
                  </p>
                </div>
              </div>

              {/* Location Permission Card */}
              <div className="glass-subpanel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#FFF4EF]">
                    <MapPin className="w-4 h-4 text-[#E8C18A]" />
                    <span>Location Access</span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${locMeta.tone}`}>
                    {location.permission === 'granted' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : location.permission === 'denied' ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    <span>{locMeta.label}</span>
                  </span>
                </div>

                <p className="text-xs text-[#D8BFC5] leading-relaxed">
                  <strong className="text-[#FFF4EF] font-medium">Why it is needed:</strong> Attaches your real GPS coordinates and map link to Primary &amp; Secondary Guardian alerts and finds nearby SafeZone locations.
                </p>

                <p className="text-[11px] text-[#D8BFC5]/90 leading-relaxed">
                  {locMeta.detail}
                </p>

                {hasCoordinates && location.latitude !== null && location.longitude !== null && (
                  <p className="text-[11px] font-mono-tabular text-[#FFF4EF] pt-1 border-t border-[#D6A0A5]/18">
                    {location.address ? `${location.address} · ` : ''}
                    {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={onRefreshLocation}
                    disabled={location.isLoading}
                    className="btn-burgundy-glass min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[#E8C18A] ${
                        location.isLoading ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {location.isLoading
                        ? 'Checking GPS...'
                        : location.permission === 'granted'
                          ? 'Refresh Location'
                          : location.permission === 'denied'
                            ? 'Retry Permission'
                            : 'Allow Location Access'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Notification Permission Card */}
              <div className="glass-subpanel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#FFF4EF]">
                    <Bell className="w-4 h-4 text-[#E8C18A]" />
                    <span>Notifications</span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${notifMeta.tone}`}>
                    {notifPermission === 'granted' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : notifPermission === 'denied' ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    <span>{notifMeta.label}</span>
                  </span>
                </div>

                <p className="text-xs text-[#D8BFC5] leading-relaxed">
                  <strong className="text-[#FFF4EF] font-medium">Why it is needed:</strong> Displays Smart Check-In arrival reminders and countdown prompts even if you switch browser tabs.
                </p>

                <p className="text-[11px] text-[#D8BFC5]/90 leading-relaxed">
                  {notifMeta.detail}
                </p>

                {notifFeedback && (
                  <p className="text-[11px] text-[#E8C18A]">{notifFeedback}</p>
                )}

                {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={() => void handleRequestNotifications()}
                    className="btn-burgundy-glass min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5 text-[#E8C18A]" />
                    <span>
                      {notifPermission === 'denied'
                        ? 'Recheck Permission'
                        : 'Allow Notifications'}
                    </span>
                  </button>
                )}
              </div>
            </motion.section>
          )}

          {/* SAFETY SETTINGS, REMINDERS, COUNTDOWNS & DETECTION */}
          {showSettingsSection && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl glass-card p-5 space-y-5"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D6A0A5]/25 to-[#E8C18A]/20 border border-[#D6A0A5]/35 flex items-center justify-center shrink-0">
                  <Sliders className="w-4 h-4 text-[#E8C18A]" />
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#FFF4EF]">
                    Safety Settings
                  </h2>
                  <p className="text-xs text-[#D8BFC5]">
                    Optional features, Check-In reminders, and countdown timers
                  </p>
                </div>
              </div>

              {/* Optional Safety Features */}
              <div className="glass-subpanel rounded-2xl px-4 py-1">
                <ToggleSwitchRow
                  checked={preferences.defaultSilentSos}
                  label="Default to Silent SOS"
                  description="Start SOS countdown discreetly without sounding the emergency siren."
                  onToggle={() =>
                    onUpdatePreferences({
                      ...preferences,
                      defaultSilentSos: !preferences.defaultSilentSos,
                    })
                  }
                />
                <ToggleSwitchRow
                  checked={preferences.autoSirenOnEscalation}
                  label="Auto-Siren on SOS Escalation"
                  description="Play local siren audio when countdown expires unless Silent SOS is active."
                  onToggle={() =>
                    onUpdatePreferences({
                      ...preferences,
                      autoSirenOnEscalation: !preferences.autoSirenOnEscalation,
                    })
                  }
                />
              </div>

              {/* Smart Check-In Reminders */}
              <div className="glass-subpanel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#FFF4EF]">
                    <Clock className="w-4 h-4 text-[#E8C18A]" />
                    <span>Smart Check-In Reminders</span>
                  </div>
                  <span className="text-xs font-mono-tabular text-[#E8C18A]">
                    {preferences.checkinReminderLeadMinutes} min before ETA
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {REMINDER_LEAD_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        onUpdatePreferences({
                          ...preferences,
                          checkinReminderLeadMinutes: mins,
                        })
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-mono-tabular border transition-colors cursor-pointer ${
                        preferences.checkinReminderLeadMinutes === mins
                          ? 'bg-[#E8C18A]/22 border-[#E8C18A]/75 text-[#FFF4EF] font-semibold'
                          : 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5] hover:text-[#FFF4EF]'
                      }`}
                    >
                      {mins} min early
                    </button>
                  ))}
                </div>

                <div className="pt-1 border-t border-[#D6A0A5]/18">
                  <ToggleSwitchRow
                    checked={preferences.arrivalReminderSoundEnabled}
                    label="Arrival Reminder Chime"
                    description="Play a gentle chime when your expected arrival reminder triggers."
                    onToggle={() =>
                      onUpdatePreferences({
                        ...preferences,
                        arrivalReminderSoundEnabled: !preferences.arrivalReminderSoundEnabled,
                      })
                    }
                  />
                  <ToggleSwitchRow
                    checked={preferences.browserNotificationsEnabled}
                    label="Browser Arrival Notifications"
                    description={
                      notifPermission === 'granted'
                        ? 'Permission granted: sends browser reminders when Smart Check-In arrives.'
                        : 'Requires browser Notification permission above before alerts can appear.'
                    }
                    onToggle={() =>
                      onUpdatePreferences({
                        ...preferences,
                        browserNotificationsEnabled: !preferences.browserNotificationsEnabled,
                      })
                    }
                  />
                </div>
              </div>

              {/* Emergency Countdown Preferences */}
              <div className="glass-subpanel rounded-2xl p-4 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FFF4EF]">
                  <Shield className="w-4 h-4 text-[#E8C18A]" />
                  <span>Emergency Countdown Preferences</span>
                </div>

                {/* SOS Countdown */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#FFF4EF]">SOS Response Countdown</span>
                    <span className="font-mono-tabular text-[#E8C18A]">
                      {preferences.sosCountdownSeconds}s
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SOS_COUNTDOWN_OPTIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          onUpdatePreferences({
                            ...preferences,
                            sosCountdownSeconds: sec,
                          })
                        }
                        className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-mono-tabular border transition-colors cursor-pointer ${
                          preferences.sosCountdownSeconds === sec
                            ? 'bg-[#E8C18A]/22 border-[#E8C18A]/75 text-[#FFF4EF] font-semibold'
                            : 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5] hover:text-[#FFF4EF]'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                {/* Check-In Grace Countdown */}
                <div className="space-y-1.5 pt-2 border-t border-[#D6A0A5]/18">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#FFF4EF]">Check-In Arrival Grace Timer</span>
                    <span className="font-mono-tabular text-[#E8C18A]">
                      {preferences.checkinGraceSeconds}s
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CHECKIN_GRACE_OPTIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          onUpdatePreferences({
                            ...preferences,
                            checkinGraceSeconds: sec,
                          })
                        }
                        className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-mono-tabular border transition-colors cursor-pointer ${
                          preferences.checkinGraceSeconds === sec
                            ? 'bg-[#E8C18A]/22 border-[#E8C18A]/75 text-[#FFF4EF] font-semibold'
                            : 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5] hover:text-[#FFF4EF]'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                {/* Primary-to-Secondary Call Timeout */}
                <div className="space-y-1.5 pt-2 border-t border-[#D6A0A5]/18">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#FFF4EF]">
                      Primary-to-Secondary Call Timeout
                    </span>
                    <span className="font-mono-tabular text-[#E8C18A]">
                      {preferences.guardianCallTimeoutSeconds}s
                    </span>
                  </div>
                  <p className="text-[11px] text-[#D8BFC5]">
                    Wait time on Android before escalating from Primary Guardian to Secondary Guardian.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CALL_TIMEOUT_OPTIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          onUpdatePreferences({
                            ...preferences,
                            guardianCallTimeoutSeconds: sec,
                          })
                        }
                        className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-mono-tabular border transition-colors cursor-pointer ${
                          preferences.guardianCallTimeoutSeconds === sec
                            ? 'bg-[#E8C18A]/22 border-[#E8C18A]/75 text-[#FFF4EF] font-semibold'
                            : 'bg-[#2B0715]/60 border-[#D6A0A5]/25 text-[#D8BFC5] hover:text-[#FFF4EF]'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preserved Safe Emergency Calling Test Flow */}
                <EmergencyCallTestPanel
                  key={testResetCount}
                  guardians={guardians}
                  callTimeoutSeconds={preferences.guardianCallTimeoutSeconds}
                />
              </div>

              {/* Optional Automatic Safety Detection */}
              <div className="glass-subpanel rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FFF4EF]">
                  <Radar className="w-4 h-4 text-[#E8C18A]" />
                  <span>Optional Automatic Safety Detection</span>
                </div>
                <p className="text-[11px] text-[#D8BFC5] leading-relaxed">
                  Active only while SafeHer is open in your browser. Automatic emergency checks escalate strictly to your Primary and Secondary Guardians.
                </p>

                <div className="pt-1">
                  <ToggleSwitchRow
                    checked={preferences.autoEscalateMissedCheckIn}
                    label="Auto-Escalate Overdue Check-Ins"
                    description="Automatically alert Primary & Secondary Guardians if arrival confirmation times out."
                    onToggle={() =>
                      onUpdatePreferences({
                        ...preferences,
                        autoEscalateMissedCheckIn: !preferences.autoEscalateMissedCheckIn,
                      })
                    }
                  />
                  <ToggleSwitchRow
                    checked={preferences.autoArrivalReminderEnabled}
                    label="Automatic Pre-Arrival Prompt"
                    description="Automatically surface an arrival check before your expected Smart Check-In time."
                    onToggle={() =>
                      onUpdatePreferences({
                        ...preferences,
                        autoArrivalReminderEnabled: !preferences.autoArrivalReminderEnabled,
                      })
                    }
                  />
                  <ToggleSwitchRow
                    checked={preferences.autoRefreshGpsOnEmergency}
                    label="Auto-Refresh GPS on SOS & Check-In"
                    description="Automatically fetch fresh coordinates during SOS or Check-In when location is permitted."
                    onToggle={() =>
                      onUpdatePreferences({
                        ...preferences,
                        autoRefreshGpsOnEmergency: !preferences.autoRefreshGpsOnEmergency,
                      })
                    }
                  />
                </div>
              </div>
            </motion.section>
          )}

          {/* PRIVACY & DATA CONTROLS */}
          {showPrivacySection && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl glass-card p-5 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#51152E] border border-[#D6A0A5]/30 flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4 text-[#D6A0A5]" />
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#FFF4EF]">
                    Privacy &amp; Data Controls
                  </h2>
                  <p className="text-xs text-[#D8BFC5]">
                    Control location sharing and browser-stored safety records
                  </p>
                </div>
              </div>

              <div className="glass-subpanel rounded-2xl px-4 py-1">
                <ToggleSwitchRow
                  checked={preferences.shareLiveCoordinatesInSos}
                  label="Include GPS Coordinates in Alerts"
                  description="Attach latest coordinates and Google Maps link when escalating to Primary & Secondary Guardians."
                  onToggle={() =>
                    onUpdatePreferences({
                      ...preferences,
                      shareLiveCoordinatesInSos: !preferences.shareLiveCoordinatesInSos,
                    })
                  }
                />
                <ToggleSwitchRow
                  checked={preferences.localPersistenceEnabled}
                  label="Save Profile & History Locally"
                  description="Store profile, guardians, and journey history in browser localStorage across reloads."
                  onToggle={() =>
                    onUpdatePreferences({
                      ...preferences,
                      localPersistenceEnabled: !preferences.localPersistenceEnabled,
                    })
                  }
                />
              </div>

              {/* Local Data Summary */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D8BFC5] px-1">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-[#E8C18A]" />
                  <span className="font-mono-tabular text-[#FFF4EF]">{guardians.length}</span> Guardians
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-mono-tabular text-[#FFF4EF]">{checkInHistoryCount}</span> Journeys
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-mono-tabular text-[#FFF4EF]">{alertLogsCount}</span> Session Logs
                </span>
              </div>

              {dataNotice && (
                <p className="text-xs text-emerald-300 font-medium px-1">{dataNotice}</p>
              )}

              {/* Data Management Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleExportSafetyBackup}
                  className="btn-burgundy-glass min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#E8C18A]" />
                  <span>Export JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClearCheckInHistory();
                    setDataNotice('Cleared Check-In journey history.');
                    window.setTimeout(() => setDataNotice(null), 2500);
                  }}
                  disabled={checkInHistoryCount === 0}
                  className="btn-burgundy-glass min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[#D8BFC5] hover:text-[#FFF4EF] disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear History</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClearAlertLogs();
                    setDataNotice('Cleared session alert logs.');
                    window.setTimeout(() => setDataNotice(null), 2500);
                  }}
                  disabled={alertLogsCount === 0}
                  className="btn-burgundy-glass min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[#D8BFC5] hover:text-[#FFF4EF] disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Logs</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    confirmReset
                      ? 'bg-[#A61C40]/60 border-[#E8C18A]/75 text-[#FFF4EF]'
                      : 'btn-burgundy-glass text-[#D8BFC5] hover:text-[#FFF4EF]'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{confirmReset ? 'Tap Again to Reset' : 'Reset Local Data'}</span>
                </button>
              </div>
            </motion.section>
          )}
          </div>
        )}
      </div>
    </div>
  );
};
