import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Shield,
  Hospital,
  Pill,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Navigation,
  Phone,
  Clock,
  Share2,
} from 'lucide-react';
import { SAMPLE_SAFE_ZONES } from '../data/safeZones';
import { LocationState, SafeZoneCategory, SafeZonePlace } from '../types/safety';

interface SafeZoneScreenProps {
  location: LocationState;
  onShareSafeZoneSim: (place: SafeZonePlace) => void;
}

const CATEGORY_TABS: { id: SafeZoneCategory; label: string }[] = [
  { id: 'all', label: 'All Zones' },
  { id: 'police', label: 'Police' },
  { id: 'hospital', label: 'Hospitals' },
  { id: 'pharmacy', label: 'Pharmacies' },
  { id: 'haven', label: 'Safe Havens' },
];

export const SafeZoneScreen: React.FC<SafeZoneScreenProps> = ({
  location,
  onShareSafeZoneSim,
}) => {
  const [filter, setFilter] = useState<SafeZoneCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_SAFE_ZONES[0].id);
  const [zoom, setZoom] = useState<number>(1);
  const [sharedToast, setSharedToast] = useState<string | null>(null);

  const filteredPlaces = useMemo(() => {
    if (filter === 'all') return SAMPLE_SAFE_ZONES;
    return SAMPLE_SAFE_ZONES.filter((place) => place.category === filter);
  }, [filter]);

  const selectedPlace =
    filteredPlaces.find((p) => p.id === selectedId) ?? filteredPlaces[0] ?? SAMPLE_SAFE_ZONES[0];

  const getPinStyle = (category: SafeZonePlace['category']) => {
    switch (category) {
      case 'police':
        return {
          bg: 'bg-sky-500',
          ring: 'ring-sky-300/60',
          text: 'text-sky-300',
          label: 'Police Station',
          Icon: Shield,
        };
      case 'hospital':
        return {
          bg: 'bg-rose-500',
          ring: 'ring-rose-300/60',
          text: 'text-rose-300',
          label: 'Hospital',
          Icon: Hospital,
        };
      case 'pharmacy':
        return {
          bg: 'bg-emerald-500',
          ring: 'ring-emerald-300/60',
          text: 'text-emerald-300',
          label: '24/7 Pharmacy',
          Icon: Pill,
        };
      case 'haven':
        return {
          bg: 'bg-purple-500',
          ring: 'ring-purple-300/60',
          text: 'text-purple-300',
          label: 'Safe Haven',
          Icon: Sparkles,
        };
    }
  };

  const handleShare = (place: SafeZonePlace) => {
    onShareSafeZoneSim(place);
    setSharedToast(`Simulated SafeZone route shared: ${place.name}`);
    window.setTimeout(() => setSharedToast(null), 3200);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-pink-300">
            SafeZone · Clearly Labelled Sample Locations
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Nearby Safe Havens & Help Centers
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Interactive sample map around{' '}
            <span className="text-purple-200 font-medium">{location.label}</span>. All markers are sample demonstration entries.
          </p>
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#10142A] border border-purple-500/20 w-full sm:w-fit">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
              filter === tab.id
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Map + Details Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Stylized Map Viewport */}
        <div className="lg:col-span-7 relative rounded-3xl bg-[#0B0F23] border border-purple-500/25 overflow-hidden min-h-[340px] sm:min-h-[420px] flex flex-col">
          {/* Map Top Overlay Label */}
          <div className="relative z-20 p-3.5 flex items-center justify-between pointer-events-none">
            <div className="pointer-events-auto px-3 py-1.5 rounded-xl bg-[#090C1D]/85 backdrop-blur-md border border-purple-400/25 text-xs text-purple-100">
              Sample District Map · Centered near {location.latitude.toFixed(3)}, {location.longitude.toFixed(3)}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Zoom out map"
                onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                className="w-10 h-10 rounded-xl bg-[#090C1D]/90 border border-purple-400/25 text-slate-200 hover:text-white flex items-center justify-center"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom in map"
                onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
                className="w-10 h-10 rounded-xl bg-[#090C1D]/90 border border-purple-400/25 text-slate-200 hover:text-white flex items-center justify-center"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Vector City Canvas */}
          <div className="relative flex-1 overflow-hidden">
            <div
              className="absolute inset-0 transition-transform duration-200 ease-out"
              style={{ transform: `scale(${zoom})`, transformOrigin: '50% 50%' }}
            >
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="w-full h-full"
                aria-hidden="true"
              >
                {/* City Blocks */}
                <rect width="100" height="100" fill="#0B0F23" />
                <g stroke="#1E254B" strokeWidth="0.35">
                  <line x1="0" y1="20" x2="100" y2="20" />
                  <line x1="0" y1="40" x2="100" y2="40" />
                  <line x1="0" y1="60" x2="100" y2="60" />
                  <line x1="0" y1="80" x2="100" y2="80" />
                  <line x1="20" y1="0" x2="20" y2="100" />
                  <line x1="40" y1="0" x2="40" y2="100" />
                  <line x1="60" y1="0" x2="60" y2="100" />
                  <line x1="80" y1="0" x2="80" y2="100" />
                </g>

                {/* Primary Avenues */}
                <path d="M0 48 Q 48 45, 100 52" stroke="#2D356B" strokeWidth="1.8" fill="none" />
                <path d="M48 0 Q 52 50, 44 100" stroke="#2D356B" strokeWidth="1.8" fill="none" />
                <path d="M12 12 L 88 86" stroke="#232955" strokeWidth="1" fill="none" />

                {/* Distance Radar Rings from User */}
                <circle cx="50" cy="50" r="18" fill="none" stroke="#EC4899" strokeOpacity="0.22" strokeWidth="0.4" strokeDasharray="1.5 1.5" />
                <circle cx="50" cy="50" r="34" fill="none" stroke="#8B5CF6" strokeOpacity="0.2" strokeWidth="0.4" strokeDasharray="1.5 1.5" />

                {/* Route line to selected SafeZone */}
                {selectedPlace && (
                  <line
                    x1="50"
                    y1="50"
                    x2={selectedPlace.mapX}
                    y2={selectedPlace.mapY}
                    stroke="#F472B6"
                    strokeWidth="0.9"
                    strokeDasharray="2 1.5"
                  />
                )}
              </svg>

              {/* Center User Marker */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
                style={{ left: '50%', top: '50%' }}
              >
                <div className="w-8 h-8 rounded-full bg-pink-500/25 flex items-center justify-center">
                  <div className="w-3.5 h-3.5 rounded-full bg-pink-400 border-2 border-white shadow-[0_0_12px_#F472B6]" />
                </div>
                <span className="mt-1 block text-[10px] font-medium text-pink-200 text-center whitespace-nowrap">
                  You
                </span>
              </div>

              {/* SafeZone Interactive Pins */}
              {filteredPlaces.map((place) => {
                const style = getPinStyle(place.category);
                const PinIcon = style.Icon;
                const isSelected = selectedPlace?.id === place.id;

                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => setSelectedId(place.id)}
                    aria-label={`Select ${place.name}`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-20 group focus:outline-none"
                    style={{ left: `${place.mapX}%`, top: `${place.mapY}%` }}
                  >
                    <div
                      className={`w-9 h-9 rounded-full ${style.bg} flex items-center justify-center text-white shadow-lg transition-transform ${
                        isSelected ? `scale-120 ring-4 ${style.ring}` : 'hover:scale-110 opacity-90'
                      }`}
                    >
                      <PinIcon className="w-4 h-4" />
                    </div>
                    <span
                      className={`mt-1 px-2 py-0.5 rounded-md text-[10px] font-medium whitespace-nowrap block transition-opacity ${
                        isSelected
                          ? 'bg-[#090C1D]/95 text-white border border-purple-400/40'
                          : 'bg-[#090C1D]/75 text-slate-200 opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {place.walkMinutes} min
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Zone Quick Footer Strip */}
          {selectedPlace && (
            <div className="relative z-20 p-4 bg-[#090C1D]/95 border-t border-purple-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-purple-300 font-medium">
                  {getPinStyle(selectedPlace.category).label} · Sample Location ·{' '}
                  <span className="font-mono-tabular">{selectedPlace.distanceMeters}m ({selectedPlace.walkMinutes} min walk)</span>
                </p>
                <p className="text-sm font-semibold text-white truncate">{selectedPlace.name}</p>
              </div>
              <button
                type="button"
                onClick={() => handleShare(selectedPlace)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share SafeZone (Demo)</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Detailed Sample SafeZone Directory */}
        <div className="lg:col-span-5 flex flex-col gap-3 max-h-[480px] overflow-y-auto pr-1">
          {sharedToast && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-2.5 text-xs text-emerald-200">
              {sharedToast} (Simulated guardian notification logged)
            </div>
          )}

          {filteredPlaces.map((place) => {
            const style = getPinStyle(place.category);
            const Icon = style.Icon;
            const isSelected = selectedPlace?.id === place.id;

            return (
              <button
                key={place.id}
                type="button"
                onClick={() => setSelectedId(place.id)}
                className={`text-left rounded-2xl p-4 border transition-all ${
                  isSelected
                    ? 'bg-[#171B3A] border-pink-400/50'
                    : 'bg-[#10142A] hover:bg-[#141935] border-purple-500/20'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className={`w-9 h-9 rounded-xl ${style.bg}/20 ${style.text} flex items-center justify-center shrink-0 mt-0.5`}>
                      <Icon className="w-4.5 h-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-purple-300">
                        {style.label} · Sample Location
                      </p>
                      <h2 className="text-sm font-semibold text-white mt-0.5 leading-snug">
                        {place.name}
                      </h2>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-pink-300 shrink-0">
                    {place.walkMinutes} min
                  </span>
                </div>

                <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">{place.address}</span>
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-purple-300" />
                    {place.hours}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                    <Phone className="w-3 h-3 text-purple-300" />
                    {place.phone}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-purple-200">
                    <Navigation className="w-3 h-3" />
                    {place.distanceMeters}m
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
