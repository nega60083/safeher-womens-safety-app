import React from 'react';
import {
  MapPin,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  LocateFixed,
  Loader2,
} from 'lucide-react';
import { LocationState } from '../types/safety';

interface LocationPanelProps {
  location: LocationState;
  onRequestOrRefresh: () => void;
  title?: string;
  mapButtonLabel?: string;
  compact?: boolean;
}

export function buildGoogleMapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${latitude.toFixed(6)},${longitude.toFixed(6)}`
  )}`;
}

export const LocationPanel: React.FC<LocationPanelProps> = ({
  location,
  onRequestOrRefresh,
  title = 'Live GPS Location',
  mapButtonLabel = 'View on Map',
  compact = false,
}) => {
  const hasCoordinates = location.latitude !== null && location.longitude !== null;
  const isFetching = location.isLoading || location.addressStatus === 'loading';
  const mapsUrl =
    hasCoordinates && location.latitude !== null && location.longitude !== null
      ? buildGoogleMapsUrl(location.latitude, location.longitude)
      : null;

  return (
    <div
      className={`glass-card rounded-3xl ${
        compact ? 'p-4 sm:p-5 space-y-3' : 'p-5 sm:p-6 space-y-3.5'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-[#FFF4EF]">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D6A0A5]/25 to-[#E8C18A]/20 border border-[#D6A0A5]/30 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4 text-[#E8C18A]" />
          </span>
          <span className="font-display tracking-tight">{title}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRequestOrRefresh}
            disabled={location.isLoading}
            className="btn-burgundy-glass min-h-[40px] px-3.5 py-1.5 rounded-xl disabled:opacity-60 text-xs font-medium flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin text-[#E8C18A]' : 'text-[#D6A0A5]'}`} />
            <span>
              {location.isLoading
                ? 'Locating...'
                : location.error
                  ? 'Retry Location'
                  : hasCoordinates
                    ? 'Refresh Location'
                    : 'Enable Location'}
            </span>
          </button>

          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-champagne min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <span>{mapButtonLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Body State */}
      {location.isLoading && !hasCoordinates && (
        <div className="flex items-center gap-2.5 text-xs text-[#D8BFC5] py-1">
          <Loader2 className="w-4 h-4 animate-spin text-[#E8C18A] shrink-0" />
          <span>Requesting device GPS coordinates...</span>
        </div>
      )}

      {location.error && (
        <div className="rounded-2xl bg-[#E8C18A]/10 border border-[#E8C18A]/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#FFF4EF] leading-relaxed">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#E8C18A] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium">{location.error}</p>
              {location.errorCode === 'denied' && (
                <p className="text-[#D8BFC5]">
                  Allow location access in your browser&apos;s site settings, then tap Retry Location.
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestOrRefresh}
            disabled={location.isLoading}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E8C18A]/20 hover:bg-[#E8C18A]/30 border border-[#E8C18A]/45 text-xs font-semibold text-[#FFF4EF] flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${location.isLoading ? 'animate-spin' : ''}`} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {!hasCoordinates && !location.isLoading && !location.error && (
        <div className="glass-subpanel rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-[#FFF4EF]">
              Location access has not been granted yet
            </p>
            <p className="text-xs text-[#D8BFC5] leading-relaxed">
              Allow browser location permission to view your exact GPS coordinates, street address, and Google Maps link.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequestOrRefresh}
            className="btn-champagne min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-all active:scale-[0.98]"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>Allow Location</span>
          </button>
        </div>
      )}

      {hasCoordinates && location.latitude !== null && location.longitude !== null && (
        <div className="space-y-2 pt-0.5">
          {/* Street Address */}
          <div className="text-sm font-medium text-[#FFF4EF] leading-snug">
            {location.addressStatus === 'loading' ? (
              <span className="inline-flex items-center gap-2 text-xs text-[#D8BFC5]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E8C18A]" />
                Looking up street address...
              </span>
            ) : location.address ? (
              <span>{location.address}</span>
            ) : (
              <span className="text-xs text-[#E8C18A]">
                {location.addressError || 'Street address unavailable for these coordinates.'}
              </span>
            )}
          </div>

          {/* Exact Coordinates & Accuracy */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#D8BFC5]">
            <span className="font-mono-tabular text-[#FFF4EF]">
              Lat {location.latitude.toFixed(5)} · Lng {location.longitude.toFixed(5)}
            </span>
            {location.accuracyMeters !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#D8BFC5]">
                  ±{Math.round(location.accuracyMeters)}m accuracy
                </span>
              </>
            )}
            {location.lastUpdated && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#D8BFC5]/80">
                  Updated {location.lastUpdated}
                </span>
              </>
            )}
          </div>

          {location.address && location.addressError && (
            <p className="text-[11px] text-[#E8C18A]">{location.addressError}</p>
          )}
        </div>
      )}
    </div>
  );
};
