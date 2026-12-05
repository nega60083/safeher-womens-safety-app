import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapCameraChangedEvent,
  MapCameraProps,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Car,
  Clock,
  Compass,
  ExternalLink,
  Footprints,
  Hospital,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Pill,
  RefreshCw,
  Route as RouteIcon,
  Share2,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LocationPanel } from '../components/LocationPanel';
import { SafeZoneOsmMap } from '../components/SafeZoneOsmMap';
import {
  LocationState,
  SafeZoneCategory,
  SafeZonePlace,
  SafeZoneRouteInfo,
  SafeZoneRouteStep,
} from '../types/safety';

interface SafeZoneScreenProps {
  location: LocationState;
  onRefreshLocation: () => void;
  onShareSafeZoneSim: (place: SafeZonePlace) => void;
}

const MAPS_JS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || '';
const HAS_BROWSER_GOOGLE_MAPS_KEY =
  Boolean(MAPS_JS_API_KEY) && MAPS_JS_API_KEY !== 'MY_GOOGLE_MAPS_API_KEY';
const PLACE_SEARCH_RADIUS_METERS = 5000;

type ConcreteCategory = Exclude<SafeZoneCategory, 'all'>;

const CATEGORY_TABS: {
  id: SafeZoneCategory;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'all', label: 'All', Icon: Compass },
  { id: 'police', label: 'Police', Icon: Shield },
  { id: 'hospital', label: 'Hospitals', Icon: Hospital },
  { id: 'pharmacy', label: 'Pharmacies', Icon: Pill },
  { id: 'haven', label: 'Public Safety', Icon: ShieldCheck },
];

const CATEGORY_CONFIG: Record<
  ConcreteCategory,
  {
    code: string;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    includedTypes: string[];
    maxResultCount: number;
  }
> = {
  police: {
    code: 'P',
    label: 'Police Station',
    Icon: Shield,
    includedTypes: ['police'],
    maxResultCount: 6,
  },
  hospital: {
    code: 'H',
    label: 'Hospital',
    Icon: Hospital,
    includedTypes: ['hospital'],
    maxResultCount: 6,
  },
  pharmacy: {
    code: 'Rx',
    label: 'Pharmacy',
    Icon: Pill,
    includedTypes: ['pharmacy', 'drugstore'],
    maxResultCount: 6,
  },
  haven: {
    code: 'S',
    label: 'Public Safety',
    Icon: ShieldCheck,
    includedTypes: [
      'fire_station',
      'train_station',
      'subway_station',
      'transit_station',
      'library',
      'local_government_office',
    ],
    maxResultCount: 6,
  },
};

function classifyTypes(
  primaryType: string | null | undefined,
  types: string[] | undefined,
  fallback: ConcreteCategory
): ConcreteCategory {
  const all = new Set([...(primaryType ? [primaryType] : []), ...(types ?? [])]);
  if (all.has('police')) return 'police';
  if (all.has('hospital')) return 'hospital';
  if (all.has('pharmacy') || all.has('drugstore')) return 'pharmacy';
  if (
    all.has('fire_station') ||
    all.has('train_station') ||
    all.has('subway_station') ||
    all.has('transit_station') ||
    all.has('bus_station') ||
    all.has('library') ||
    all.has('local_government_office')
  ) {
    return 'haven';
  }
  return fallback;
}

function buildDirectionsUrl(
  originLat: number,
  originLng: number,
  place: Pick<SafeZonePlace, 'id' | 'name' | 'latitude' | 'longitude' | 'directionsUri' | 'googleMapsUri' | 'source'>,
  travelMode: 'WALKING' | 'DRIVING' = 'WALKING'
): string {
  const modeParam = travelMode === 'DRIVING' ? 'driving' : 'walking';
  if (place.latitude !== null && place.longitude !== null) {
    const base = `https://www.google.com/maps/dir/?api=1&origin=${originLat.toFixed(
      6
    )},${originLng.toFixed(6)}&destination=${place.latitude.toFixed(
      6
    )},${place.longitude.toFixed(6)}&travelmode=${modeParam}`;
    return place.source === 'google_places'
      ? `${base}&destination_place_id=${encodeURIComponent(place.id)}`
      : base;
  }
  if (place.directionsUri) return place.directionsUri;
  if (place.googleMapsUri) return place.googleMapsUri;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}`;
}

function formatDistanceLabel(distanceMeters: number | null): string | null {
  if (distanceMeters === null || !Number.isFinite(distanceMeters)) return null;
  if (distanceMeters < 1000) return `${Math.round(distanceMeters)} m`;
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

interface RoseGoldGoogleMarkerProps {
  place: SafeZonePlace;
  isSelected: boolean;
  originLat: number;
  originLng: number;
  travelMode: 'WALKING' | 'DRIVING';
  onSelect: (id: string) => void;
  onShowRoute: (place: SafeZonePlace) => void;
  onCloseInfo: () => void;
}

const RoseGoldGoogleMarker: React.FC<RoseGoldGoogleMarkerProps> = ({
  place,
  isSelected,
  originLat,
  originLng,
  travelMode,
  onSelect,
  onShowRoute,
  onCloseInfo,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  if (place.latitude === null || place.longitude === null) return null;

  const style = CATEGORY_CONFIG[place.category];
  const distanceLabel = formatDistanceLabel(place.distanceMeters);
  const navUrl = buildDirectionsUrl(originLat, originLng, place, travelMode);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.latitude, lng: place.longitude }}
        title={place.name}
        zIndex={isSelected ? 40 : 10}
        onClick={() => onSelect(place.id)}
      >
        <div
          className={`flex items-center justify-center rounded-full font-bold transition-transform duration-150 ${
            isSelected
              ? 'w-9 h-9 text-xs bg-gradient-to-br from-[#E8C18A] to-[#D6A0A5] text-[#2B0715] border-2 border-[#FFF4EF] shadow-[0_0_20px_rgba(232,193,138,0.85)] scale-110'
              : 'w-7 h-7 text-[10px] bg-gradient-to-br from-[#51152E] to-[#2B0715] text-[#FFF4EF] border-2 border-[#D6A0A5] shadow-[0_0_12px_rgba(214,160,165,0.5)]'
          }`}
        >
          {style.code}
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onCloseInfo}>
          <div className="text-[#2B0715] space-y-1.5 p-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7A1431]">
              {place.primaryTypeLabel || style.label}
              {distanceLabel ? ` · ${distanceLabel}` : ''}
            </p>
            <p className="text-sm font-bold leading-snug text-[#2B0715]">{place.name}</p>
            {place.address && (
              <p className="text-xs text-[#51152E] leading-snug">{place.address}</p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onShowRoute(place)}
                className="px-2.5 py-1 rounded-md bg-[#4D1229] text-[#FFF4EF] text-[11px] font-semibold cursor-pointer"
              >
                Show Route
              </button>
              <a
                href={navUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A1431] hover:text-[#2B0715] underline"
              >
                <span>Open Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface GoogleRouteRendererProps {
  origin: { lat: number; lng: number };
  destinationPlace: SafeZonePlace | null;
  travelMode: 'WALKING' | 'DRIVING';
  enabled: boolean;
  onRouteResolved: (route: SafeZoneRouteInfo | null) => void;
  onRouteError: (msg: string | null) => void;
}

interface PolylineLike {
  setMap: (map: unknown) => void;
  setOptions: (opts: Record<string, unknown>) => void;
}

const GoogleRouteRenderer: React.FC<GoogleRouteRendererProps> = ({
  origin,
  destinationPlace,
  travelMode,
  enabled,
  onRouteResolved,
  onRouteError,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<PolylineLike[]>([]);

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (
      !enabled ||
      !routesLib ||
      !map ||
      !destinationPlace ||
      destinationPlace.latitude === null ||
      destinationPlace.longitude === null
    ) {
      return;
    }

    let cancelled = false;
    const dest = { lat: destinationPlace.latitude, lng: destinationPlace.longitude };

    interface ComputedRouteLeg {
      steps?: Array<{
        navigationInstruction?: { instructions?: string };
        distanceMeters?: number;
      }>;
    }

    interface ComputedRouteResult {
      distanceMeters?: number;
      durationMillis?: number;
      viewport?: unknown;
      legs?: ComputedRouteLeg[];
      createPolylines: () => PolylineLike[];
    }

    const routeClass = (
      routesLib as unknown as {
        Route?: {
          computeRoutes: (req: unknown) => Promise<{ routes?: ComputedRouteResult[] }>;
        };
      }
    ).Route;

    if (!routeClass || typeof routeClass.computeRoutes !== 'function') {
      return;
    }

    routeClass
      .computeRoutes({
        origin,
        destination: dest,
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      })
      .then(({ routes }) => {
        if (cancelled) return;
        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onRouteError('No route found to this location.');
          onRouteResolved(null);
          return;
        }

        const created = primaryRoute.createPolylines();
        created.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#E8C18A',
            strokeOpacity: 0.95,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = created;

        if (primaryRoute.viewport) {
          (map as unknown as { fitBounds?: (bounds: unknown) => void }).fitBounds?.(
            primaryRoute.viewport
          );
        }

        const mins = Math.max(1, Math.round((primaryRoute.durationMillis ?? 60000) / 60000));
        const rawSteps = primaryRoute.legs?.[0]?.steps ?? [];
        const steps: SafeZoneRouteStep[] = rawSteps
          .map((s) => ({
            instruction: s.navigationInstruction?.instructions?.trim() || '',
            distanceText:
              typeof s.distanceMeters === 'number' && s.distanceMeters > 0
                ? formatDistanceLabel(s.distanceMeters)
                : null,
          }))
          .filter((s) => Boolean(s.instruction))
          .slice(0, 14);

        onRouteError(null);
        onRouteResolved({
          placeId: destinationPlace.id,
          provider: 'google_routes',
          travelMode,
          distanceMeters: primaryRoute.distanceMeters ?? destinationPlace.distanceMeters ?? 0,
          durationText: travelMode === 'DRIVING' ? `${mins} min drive` : `${mins} min walk`,
          path: [],
          steps,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Unable to compute Google Maps route.';
        if (msg.includes('OVER_QUERY_LIMIT') || msg.includes('RESOURCE_EXHAUSTED')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteError(msg);
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [
    destinationPlace,
    enabled,
    map,
    onRouteError,
    onRouteResolved,
    origin.lat,
    origin.lng,
    routesLib,
    travelMode,
  ]);

  return null;
};

interface SdkPlaceResult {
  id?: string;
  displayName?: string | null;
  formattedAddress?: string | null;
  shortFormattedAddress?: string | null;
  location?: { lat: () => number; lng: () => number } | null;
  primaryType?: string | null;
  primaryTypeDisplayName?: string | null;
  types?: string[];
  nationalPhoneNumber?: string | null;
  internationalPhoneNumber?: string | null;
  regularOpeningHours?: { weekdayDescriptions?: string[] } | null;
  googleMapsURI?: string | null;
}

interface ClientSdkPlacesBridgeProps {
  active: boolean;
  lat: number | null;
  lng: number | null;
  filter: SafeZoneCategory;
  refreshTick: number;
  onResults: (places: SafeZonePlace[]) => void;
  onError: (message: string) => void;
}

const ClientSdkPlacesBridge: React.FC<ClientSdkPlacesBridgeProps> = ({
  active,
  lat,
  lng,
  filter,
  refreshTick,
  onResults,
  onError,
}) => {
  const placesLibrary = useMapsLibrary('places');

  useEffect(() => {
    if (!active || !placesLibrary || lat === null || lng === null) return;
    let cancelled = false;

    const runClientSearch = async () => {
      try {
        const categories: ConcreteCategory[] =
          filter === 'all' ? ['police', 'hospital', 'pharmacy', 'haven'] : [filter];

        const batches = await Promise.all(
          categories.map(async (cat) => {
            const cfg = CATEGORY_CONFIG[cat];
            const response = await placesLibrary.Place.searchNearby({
              fields: [
                'id',
                'displayName',
                'formattedAddress',
                'shortFormattedAddress',
                'location',
                'primaryType',
                'primaryTypeDisplayName',
                'types',
                'nationalPhoneNumber',
                'internationalPhoneNumber',
                'regularOpeningHours',
                'googleMapsURI',
              ],
              locationRestriction: {
                center: { lat, lng },
                radius: PLACE_SEARCH_RADIUS_METERS,
              },
              includedTypes: cfg.includedTypes,
              maxResultCount: filter === 'all' ? cfg.maxResultCount : 12,
              rankPreference: 'DISTANCE',
              internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
            });

            const rawPlaces = (response.places ?? []) as SdkPlaceResult[];
            return rawPlaces
              .map((place: SdkPlaceResult): SafeZonePlace | null => {
                const name = place.displayName?.trim();
                if (!name || !place.id) return null;
                const pos = place.location;
                const pLat = pos ? pos.lat() : null;
                const pLng = pos ? pos.lng() : null;

                const weekdayDescriptions: string[] =
                  place.regularOpeningHours?.weekdayDescriptions ?? [];
                const todayIndex = new Date().getDay();
                const weekdayNames = [
                  'Sunday',
                  'Monday',
                  'Tuesday',
                  'Wednesday',
                  'Thursday',
                  'Friday',
                  'Saturday',
                ];
                const todayLabel = weekdayDescriptions.find((line: string) =>
                  line.toLowerCase().startsWith(weekdayNames[todayIndex].toLowerCase())
                );
                const hours = todayLabel || weekdayDescriptions[0] || null;

                return {
                  id: place.id,
                  name,
                  category: classifyTypes(place.primaryType, place.types, cat),
                  primaryTypeLabel: place.primaryTypeDisplayName?.trim() || null,
                  address:
                    place.formattedAddress?.trim() ||
                    place.shortFormattedAddress?.trim() ||
                    null,
                  phone:
                    place.nationalPhoneNumber?.trim() ||
                    place.internationalPhoneNumber?.trim() ||
                    null,
                  hours,
                  openNow: null,
                  distanceMeters: null,
                  durationText: null,
                  latitude: pLat,
                  longitude: pLng,
                  googleMapsUri: place.googleMapsURI || null,
                  directionsUri:
                    pLat !== null && pLng !== null
                      ? `https://www.google.com/maps/dir/?api=1&origin=${lat.toFixed(
                          6
                        )},${lng.toFixed(6)}&destination=${pLat.toFixed(6)},${pLng.toFixed(
                          6
                        )}&destination_place_id=${encodeURIComponent(
                          place.id
                        )}&travelmode=walking`
                      : null,
                  source: 'google_places',
                };
              })
              .filter((p): p is SafeZonePlace => p !== null);
          })
        );

        if (cancelled) return;
        const seen = new Set<string>();
        const merged = batches.flat().filter((place: SafeZonePlace) => {
          if (seen.has(place.id)) return false;
          seen.add(place.id);
          return true;
        });
        onResults(merged);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('Quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onError(msg || 'Unable to query nearby places right now.');
      }
    };

    void runClientSearch();
    return () => {
      cancelled = true;
    };
  }, [active, filter, lat, lng, onError, onResults, placesLibrary, refreshTick]);

  return null;
};

export const SafeZoneScreen: React.FC<SafeZoneScreenProps> = ({
  location,
  onRefreshLocation,
  onShareSafeZoneSim,
}) => {
  const [filter, setFilter] = useState<SafeZoneCategory>('all');
  const [places, setPlaces] = useState<SafeZonePlace[]>([]);
  const [placesProvider, setPlacesProvider] = useState<'google_places' | 'openstreetmap' | null>(
    null
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [useClientFallback, setUseClientFallback] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [sharedToast, setSharedToast] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  const [routeTargetId, setRouteTargetId] = useState<string | null>(null);
  const [routeTravelMode, setRouteTravelMode] = useState<'WALKING' | 'DRIVING'>('WALKING');
  const [activeRoute, setActiveRoute] = useState<SafeZoneRouteInfo | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const hasRealGps = location.latitude !== null && location.longitude !== null;
  const currentLat = location.latitude;
  const currentLng = location.longitude;

  const [camera, setCamera] = useState<MapCameraProps>({
    center: {
      lat: currentLat ?? 0,
      lng: currentLng ?? 0,
    },
    zoom: 14,
  });

  const abortRef = useRef<AbortController | null>(null);
  const routeAbortRef = useRef<AbortController | null>(null);
  const autoLocationCheckedRef = useRef<boolean>(false);

  // Detect location automatically when permission is already granted (or prompt once on entry)
  useEffect(() => {
    if (autoLocationCheckedRef.current || hasRealGps || location.isLoading) return;
    autoLocationCheckedRef.current = true;

    if (location.permission === 'denied' || location.permission === 'unavailable') return;
    onRefreshLocation();
  }, [hasRealGps, location.isLoading, location.permission, onRefreshLocation]);

  useEffect(() => {
    if (currentLat !== null && currentLng !== null) {
      setCamera((prev) => ({
        ...prev,
        center: { lat: currentLat, lng: currentLng },
      }));
    }
  }, [currentLat, currentLng]);

  const fetchNearbyPlaces = useCallback(
    async (lat: number, lng: number, category: SafeZoneCategory) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setPlacesError(null);
      setUseClientFallback(false);

      try {
        const res = await fetch(
          `/api/nearby-places?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(
            String(lng)
          )}&category=${encodeURIComponent(category)}`,
          { signal: controller.signal }
        );

        const data = (await res.json().catch(() => ({}))) as {
          places?: SafeZonePlace[];
          provider?: 'google_places' | 'openstreetmap';
          source?: 'google_places' | 'openstreetmap';
          configured?: boolean;
          quotaExceeded?: boolean;
          referrerBlocked?: boolean;
          error?: string;
        };

        if (controller.signal.aborted) return;

        if (res.status === 429 || data.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }

        if (!res.ok) {
          if ((data.configured === false || data.referrerBlocked) && HAS_BROWSER_GOOGLE_MAPS_KEY) {
            setUseClientFallback(true);
            return;
          }
          setPlaces([]);
          setPlacesProvider(data.provider ?? null);
          setSelectedId(null);
          setActiveRoute(null);
          setRouteTargetId(null);
          setPlacesError(
            data.error || 'Nearby places service is currently unavailable. Please refresh to retry.'
          );
          setIsLoading(false);
          return;
        }

        const verified = Array.isArray(data.places) ? data.places : [];
        const provider = data.provider || data.source || verified[0]?.source || null;
        setPlaces(verified);
        setPlacesProvider(provider);
        setSelectedId((prev) =>
          prev && verified.some((p) => p.id === prev) ? prev : verified[0]?.id ?? null
        );
        setInfoOpen(true);
        setLastUpdated(
          new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
        setIsLoading(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        setPlaces([]);
        setSelectedId(null);
        setPlacesError(
          error instanceof Error
            ? error.message
            : 'Network error while fetching nearby places. Please try refreshing.'
        );
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (currentLat === null || currentLng === null) {
      setPlaces([]);
      setSelectedId(null);
      setActiveRoute(null);
      setRouteTargetId(null);
      setPlacesError(null);
      setIsLoading(false);
      return;
    }
    void fetchNearbyPlaces(currentLat, currentLng, filter);
    return () => {
      abortRef.current?.abort();
    };
  }, [currentLat, currentLng, filter, fetchNearbyPlaces, refreshTick]);

  const handleClientSdkResults = useCallback((verified: SafeZonePlace[]) => {
    setUseClientFallback(false);
    setPlaces(verified);
    setPlacesProvider('google_places');
    setSelectedId((prev) =>
      prev && verified.some((p) => p.id === prev) ? prev : verified[0]?.id ?? null
    );
    setInfoOpen(true);
    setPlacesError(null);
    setLastUpdated(
      new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    );
    setIsLoading(false);
  }, []);

  const handleClientSdkError = useCallback((message: string) => {
    setUseClientFallback(false);
    setPlaces([]);
    setSelectedId(null);
    setPlacesError(message);
    setIsLoading(false);
  }, []);

  const handleRefreshNearbyPlaces = () => {
    setActiveRoute(null);
    setRouteTargetId(null);
    setRouteError(null);
    if (currentLat === null || currentLng === null) {
      onRefreshLocation();
      return;
    }
    setRefreshTick((n) => n + 1);
  };

  const selectedPlace = useMemo(
    () => places.find((p) => p.id === selectedId) ?? places[0] ?? null,
    [places, selectedId]
  );

  const routeTargetPlace = useMemo(
    () => (routeTargetId ? places.find((p) => p.id === routeTargetId) ?? null : null),
    [places, routeTargetId]
  );

  const shouldUseGoogleMapEngine =
    HAS_BROWSER_GOOGLE_MAPS_KEY &&
    placesProvider !== 'openstreetmap' &&
    selectedPlace?.source !== 'openstreetmap';

  const loadOsmDirections = useCallback(
    async (
      lat: number,
      lng: number,
      place: SafeZonePlace,
      mode: 'WALKING' | 'DRIVING'
    ) => {
      if (place.latitude === null || place.longitude === null) {
        setRouteError('Coordinates unavailable for this place.');
        return;
      }

      routeAbortRef.current?.abort();
      const controller = new AbortController();
      routeAbortRef.current = controller;

      setIsLoadingRoute(true);
      setRouteError(null);

      try {
        const res = await fetch(
          `/api/safezone-directions?originLat=${encodeURIComponent(
            String(lat)
          )}&originLng=${encodeURIComponent(String(lng))}&destLat=${encodeURIComponent(
            String(place.latitude)
          )}&destLng=${encodeURIComponent(String(place.longitude))}&mode=${mode}`,
          { signal: controller.signal }
        );
        const data = (await res.json().catch(() => ({}))) as {
          provider?: 'osrm';
          travelMode?: 'WALKING' | 'DRIVING';
          distanceMeters?: number;
          durationText?: string;
          path?: Array<{ lat: number; lng: number }>;
          steps?: SafeZoneRouteStep[];
          error?: string;
        };

        if (controller.signal.aborted) return;
        if (!res.ok || !Array.isArray(data.path)) {
          setActiveRoute(null);
          setRouteError(data.error || 'Unable to load street directions right now.');
          setIsLoadingRoute(false);
          return;
        }

        setActiveRoute({
          placeId: place.id,
          provider: 'osrm',
          travelMode: data.travelMode || mode,
          distanceMeters: data.distanceMeters ?? place.distanceMeters ?? 0,
          durationText: data.durationText || place.durationText || '',
          path: data.path,
          steps: Array.isArray(data.steps) ? data.steps : [],
        });
        setIsLoadingRoute(false);
      } catch {
        if (controller.signal.aborted) return;
        setActiveRoute(null);
        setRouteError('Network error while loading directions.');
        setIsLoadingRoute(false);
      }
    },
    []
  );

  const handleSelectPlace = (placeId: string) => {
    setSelectedId(placeId);
    setInfoOpen(true);
    const chosen = places.find((p) => p.id === placeId);
    if (chosen && chosen.latitude !== null && chosen.longitude !== null) {
      setCamera((prev) => ({
        ...prev,
        center: { lat: chosen.latitude!, lng: chosen.longitude! },
      }));
    }
  };

  const handleShowRoute = useCallback(
    (place: SafeZonePlace, overrideMode?: 'WALKING' | 'DRIVING') => {
      const mode = overrideMode ?? routeTravelMode;
      setSelectedId(place.id);
      setRouteTargetId(place.id);
      setRouteError(null);
      if (currentLat === null || currentLng === null) return;

      if (!shouldUseGoogleMapEngine) {
        void loadOsmDirections(currentLat, currentLng, place, mode);
      } else {
        setIsLoadingRoute(true);
      }
    },
    [currentLat, currentLng, loadOsmDirections, routeTravelMode, shouldUseGoogleMapEngine]
  );

  const handleSwitchRouteMode = (mode: 'WALKING' | 'DRIVING') => {
    setRouteTravelMode(mode);
    if (routeTargetPlace && currentLat !== null && currentLng !== null) {
      if (!shouldUseGoogleMapEngine) {
        void loadOsmDirections(currentLat, currentLng, routeTargetPlace, mode);
      } else {
        setIsLoadingRoute(true);
      }
    }
  };

  const handleClearRoute = () => {
    routeAbortRef.current?.abort();
    setRouteTargetId(null);
    setActiveRoute(null);
    setRouteError(null);
    setIsLoadingRoute(false);
  };

  const handleShare = (place: SafeZonePlace) => {
    onShareSafeZoneSim(place);
    setSharedToast(`Simulated SafeZone share logged: ${place.name}`);
    window.setTimeout(() => setSharedToast(null), 3200);
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<SafeZoneCategory, number> = {
      all: places.length,
      police: 0,
      hospital: 0,
      pharmacy: 0,
      haven: 0,
    };
    for (const p of places) {
      counts[p.category] += 1;
    }
    return counts;
  }, [places]);

  const nearbyQueryMap: Record<SafeZoneCategory, string> = {
    all: 'police station or hospital or pharmacy near',
    police: 'police station near',
    hospital: 'hospital near',
    pharmacy: 'pharmacy near',
    haven: 'fire station or transit station or public safety near',
  };

  const googleMapsNearbyUrl =
    hasRealGps && currentLat !== null && currentLng !== null
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${nearbyQueryMap[filter]} ${currentLat.toFixed(5)},${currentLng.toFixed(5)}`
        )}`
      : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#E8C18A]">
            SafeZone · Live Nearby Help Locations
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF4EF] mt-1">
            Nearby Safe Places &amp; Directions
          </h1>
          <p className="text-sm text-[#D8BFC5] mt-1">
            Real police stations, hospitals, pharmacies, and public safety hubs around your location.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={handleRefreshNearbyPlaces}
            disabled={isLoading || location.isLoading}
            className="btn-burgundy-glass min-h-[44px] px-4 py-2 rounded-xl disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#E8C18A]' : 'text-[#D6A0A5]'}`}
            />
            <span>{isLoading ? 'Refreshing...' : 'Refresh Nearby Places'}</span>
          </button>

          {googleMapsNearbyUrl && (
            <a
              href={googleMapsNearbyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-champagne min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span>Open Maps App</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Real Device Location Panel */}
      <LocationPanel
        location={location}
        onRequestOrRefresh={onRefreshLocation}
        title="Current Location"
        compact
      />

      {/* Quick Category Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter nearby SafeZone categories"
          className="glass-card flex items-center gap-1.5 p-1.5 rounded-2xl overflow-x-auto max-w-full"
        >
          {CATEGORY_TABS.map((tab) => {
            const Icon = tab.Icon;
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setFilter(tab.id);
                  handleClearRoute();
                }}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'btn-champagne font-semibold'
                    : 'text-[#D8BFC5] hover:text-[#FFF4EF] hover:bg-[#51152E]/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#2B0715]' : 'text-[#D6A0A5]'}`} />
                <span>{tab.label}</span>
                {filter === 'all' && places.length > 0 && (
                  <span
                    className={`font-mono-tabular text-[11px] ${
                      isActive ? 'text-[#2B0715]/80' : 'text-[#D8BFC5]/70'
                    }`}
                  >
                    {categoryCounts[tab.id]}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hasRealGps && !placesError && (
          <div className="text-xs text-[#D8BFC5] flex items-center gap-2 font-mono-tabular">
            <span>
              {places.length} {places.length === 1 ? 'place' : 'places'}
            </span>
            {placesProvider && (
              <>
                <span aria-hidden="true" className="text-[#D6A0A5]/50">·</span>
                <span>
                  {placesProvider === 'google_places' ? 'Google Places' : 'OpenStreetMap'}
                </span>
              </>
            )}
            {lastUpdated && (
              <>
                <span aria-hidden="true" className="text-[#D6A0A5]/50">·</span>
                <span>{lastUpdated}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Main Split: Interactive Map + Nearby Places List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Map + Active Route Directions */}
        <div className="lg:col-span-7 space-y-4">
          <div className="glass-card rounded-3xl overflow-hidden flex flex-col">
            {hasRealGps && currentLat !== null && currentLng !== null ? (
              shouldUseGoogleMapEngine ? (
                <APIProvider apiKey={MAPS_JS_API_KEY} libraries={['places', 'marker', 'routes']}>
                  <ClientSdkPlacesBridge
                    active={useClientFallback}
                    lat={currentLat}
                    lng={currentLng}
                    filter={filter}
                    refreshTick={refreshTick}
                    onResults={handleClientSdkResults}
                    onError={handleClientSdkError}
                  />

                  <div className="relative w-full h-[360px] sm:h-[460px]">
                    <GoogleMap
                      mapId="DEMO_MAP_ID"
                      colorScheme="DARK"
                      center={camera.center}
                      zoom={camera.zoom}
                      gestureHandling="greedy"
                      onCameraChanged={(ev: MapCameraChangedEvent) => setCamera(ev.detail)}
                      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <AdvancedMarker
                        position={{ lat: currentLat, lng: currentLng }}
                        title="Your Location"
                        zIndex={50}
                      >
                        <div className="relative flex items-center justify-center">
                          <span className="absolute w-7 h-7 rounded-full bg-[#E8C18A]/40 animate-ping" />
                          <span className="relative w-4 h-4 rounded-full bg-[#E8C18A] border-2 border-[#2B0715] shadow-lg" />
                        </div>
                      </AdvancedMarker>

                      {places.map((place) => (
                        <RoseGoldGoogleMarker
                          key={place.id}
                          place={place}
                          isSelected={selectedPlace?.id === place.id && infoOpen}
                          originLat={currentLat}
                          originLng={currentLng}
                          travelMode={routeTravelMode}
                          onSelect={handleSelectPlace}
                          onShowRoute={(p) => handleShowRoute(p)}
                          onCloseInfo={() => setInfoOpen(false)}
                        />
                      ))}

                      <GoogleRouteRenderer
                        origin={{ lat: currentLat, lng: currentLng }}
                        destinationPlace={routeTargetPlace}
                        travelMode={routeTravelMode}
                        enabled={Boolean(routeTargetPlace)}
                        onRouteResolved={(resolved) => {
                          setActiveRoute(resolved);
                          setIsLoadingRoute(false);
                        }}
                        onRouteError={(err) => {
                          setRouteError(err);
                          setIsLoadingRoute(false);
                        }}
                      />
                    </GoogleMap>

                    <button
                      type="button"
                      onClick={() =>
                        setCamera({
                          center: { lat: currentLat, lng: currentLng },
                          zoom: 14,
                        })
                      }
                      className="absolute bottom-3 left-3 z-10 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2B0715]/92 hover:bg-[#3D0B20] backdrop-blur-md border border-[#D6A0A5]/35 text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
                    >
                      <LocateFixed className="w-3.5 h-3.5 text-[#E8C18A]" />
                      <span>Recenter on Me</span>
                    </button>
                  </div>
                </APIProvider>
              ) : (
                <SafeZoneOsmMap
                  userLat={currentLat}
                  userLng={currentLng}
                  places={places}
                  selectedPlaceId={selectedPlace?.id ?? null}
                  activeRoute={activeRoute}
                  onSelectPlace={handleSelectPlace}
                  onNavigatePlace={(p) => handleShowRoute(p)}
                />
              )
            ) : (
              <div className="h-[360px] sm:h-[440px] p-6 flex flex-col items-center justify-center text-center bg-gradient-to-b from-[#3D0B20]/90 to-[#2B0715]/95">
                <div className="w-12 h-12 rounded-2xl bg-[#51152E] border border-[#D6A0A5]/35 flex items-center justify-center text-[#E8C18A] mb-3 shadow-lg">
                  <LocateFixed className="w-6 h-6" />
                </div>
                <h2 className="text-base font-semibold text-[#FFF4EF]">
                  {location.permission === 'denied'
                    ? 'Location Permission Needed'
                    : 'Enable Location for Nearby Safe Places'}
                </h2>
                <p className="text-xs text-[#D8BFC5] max-w-sm mt-1.5 leading-relaxed">
                  {location.permission === 'denied'
                    ? 'Location access is currently blocked in your browser. Allow location permission and tap retry to map real police stations, hospitals, pharmacies, and public safety locations near you.'
                    : 'Grant location access so SafeHer can map real nearby safety locations with live distances and directions.'}
                </p>
                <button
                  type="button"
                  onClick={onRefreshLocation}
                  disabled={location.isLoading}
                  className="btn-champagne mt-4 min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <LocateFixed className="w-4 h-4" />
                  <span>{location.isLoading ? 'Detecting Location...' : 'Detect My Location'}</span>
                </button>
              </div>
            )}

            {/* Selected Place Quick Action Footer */}
            {selectedPlace && currentLat !== null && currentLng !== null && (
              <div className="p-4 bg-[#2B0715]/92 backdrop-blur-xl border-t border-[#D6A0A5]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#E8C18A] font-medium">
                    {selectedPlace.primaryTypeLabel || CATEGORY_CONFIG[selectedPlace.category].label}
                    {formatDistanceLabel(selectedPlace.distanceMeters) && (
                      <>
                        {' · '}
                        <span className="font-mono-tabular">
                          {formatDistanceLabel(selectedPlace.distanceMeters)}
                        </span>
                      </>
                    )}
                    {selectedPlace.durationText && (
                      <>
                        {' · '}
                        <span className="font-mono-tabular">{selectedPlace.durationText}</span>
                      </>
                    )}
                  </p>
                  <p className="text-sm font-semibold text-[#FFF4EF] truncate">
                    {selectedPlace.name}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleShowRoute(selectedPlace)}
                    className="btn-burgundy-glass min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RouteIcon className="w-3.5 h-3.5 text-[#E8C18A]" />
                    <span>Show Route</span>
                  </button>

                  <a
                    href={buildDirectionsUrl(currentLat, currentLng, selectedPlace, routeTravelMode)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-champagne min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Navigate</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <button
                    type="button"
                    onClick={() => handleShare(selectedPlace)}
                    className="btn-burgundy-glass min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    aria-label={`Share ${selectedPlace.name}`}
                  >
                    <Share2 className="w-3.5 h-3.5 text-[#D6A0A5]" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* In-App Directions & Turn-by-Turn Panel */}
          <AnimatePresence>
            {(routeTargetPlace || isLoadingRoute || routeError) && currentLat !== null && currentLng !== null && (
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="glass-card rounded-3xl p-5 space-y-4 border-[#E8C18A]/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#E8C18A]">
                      Directions to {routeTargetPlace?.name || selectedPlace?.name}
                    </p>
                    {activeRoute && (
                      <p className="text-sm font-semibold text-[#FFF4EF] font-mono-tabular mt-0.5">
                        {formatDistanceLabel(activeRoute.distanceMeters)} · {activeRoute.durationText}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-xl border border-[#D6A0A5]/25 bg-[#230612] p-0.5">
                      <button
                        type="button"
                        onClick={() => handleSwitchRouteMode('WALKING')}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                          routeTravelMode === 'WALKING'
                            ? 'bg-[#51152E] text-[#FFF4EF]'
                            : 'text-[#D8BFC5] hover:text-[#FFF4EF]'
                        }`}
                      >
                        <Footprints className="w-3.5 h-3.5 text-[#E8C18A]" />
                        <span>Walk</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchRouteMode('DRIVING')}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                          routeTravelMode === 'DRIVING'
                            ? 'bg-[#51152E] text-[#FFF4EF]'
                            : 'text-[#D8BFC5] hover:text-[#FFF4EF]'
                        }`}
                      >
                        <Car className="w-3.5 h-3.5 text-[#E8C18A]" />
                        <span>Drive</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleClearRoute}
                      aria-label="Close directions panel"
                      className="min-h-[36px] min-w-[36px] rounded-xl glass-subpanel flex items-center justify-center text-[#D8BFC5] hover:text-[#FFF4EF] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isLoadingRoute && (
                  <div className="flex items-center gap-2.5 text-xs text-[#D8BFC5]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#E8C18A]" />
                    <span>Calculating street route...</span>
                  </div>
                )}

                {routeError && (
                  <p className="text-xs text-[#E8C18A]">{routeError}</p>
                )}

                {!isLoadingRoute && activeRoute && activeRoute.steps.length > 0 && (
                  <ol className="space-y-2 max-h-48 overflow-y-auto pr-1 text-xs">
                    {activeRoute.steps.map((step, idx) => (
                      <li
                        key={`${idx}-${step.instruction}`}
                        className="glass-subpanel rounded-xl px-3.5 py-2 flex items-center justify-between gap-3"
                      >
                        <span className="text-[#FFF4EF]">
                          <span className="text-[#E8C18A] font-mono-tabular mr-2">
                            {idx + 1}.
                          </span>
                          {step.instruction}
                        </span>
                        {step.distanceText && (
                          <span className="font-mono-tabular text-[#D8BFC5] shrink-0">
                            {step.distanceText}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Clean Nearby Place Cards */}
        <div className="lg:col-span-5 flex flex-col gap-3 max-h-[620px] overflow-y-auto pr-1">
          {sharedToast && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-2.5 text-xs text-emerald-200">
              {sharedToast}
            </div>
          )}

          {!hasRealGps && (
            <div className="glass-card rounded-2xl p-5 text-xs text-[#D8BFC5] space-y-2 leading-relaxed">
              <p className="font-semibold text-[#FFF4EF] text-sm">Waiting for device location</p>
              <p>
                SafeHer never shows invented or hardcoded locations. Grant location access to search within 5 km for real police stations, hospitals, pharmacies, and public safety locations.
              </p>
            </div>
          )}

          {hasRealGps && isLoading && (
            <div className="glass-card rounded-2xl p-6 flex items-center gap-3 text-xs text-[#FFF4EF]">
              <Loader2 className="w-4 h-4 animate-spin text-[#E8C18A] shrink-0" />
              <span>Finding nearby safe locations around your coordinates...</span>
            </div>
          )}

          {hasRealGps && !isLoading && placesError && (
            <div className="glass-card rounded-2xl border-[#E8C18A]/40 p-4 space-y-3 text-xs text-[#FFF4EF] leading-relaxed">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#E8C18A] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-[#FFF4EF]">Nearby Places Unavailable</p>
                  <p className="text-[#D8BFC5]">{placesError}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshNearbyPlaces}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E8C18A]/20 hover:bg-[#E8C18A]/30 border border-[#E8C18A]/40 text-xs font-semibold text-[#FFF4EF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Nearby Places</span>
                </button>
                {googleMapsNearbyUrl && (
                  <a
                    href={googleMapsNearbyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-burgundy-glass min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Search in Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {hasRealGps && !isLoading && !placesError && places.length === 0 && (
            <div className="glass-card rounded-2xl p-5 text-xs text-[#D8BFC5] space-y-3">
              <p className="font-semibold text-[#FFF4EF] text-sm">No matching locations within 5 km</p>
              <p className="leading-relaxed">
                No verified results were returned for this filter near your current coordinates. Switch to All, refresh, or open Maps directly.
              </p>
              <button
                type="button"
                onClick={handleRefreshNearbyPlaces}
                className="btn-burgundy-glass min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#E8C18A]" />
                <span>Refresh Nearby Places</span>
              </button>
            </div>
          )}

          {hasRealGps &&
            !isLoading &&
            currentLat !== null &&
            currentLng !== null &&
            places.map((place, index) => {
              const style = CATEGORY_CONFIG[place.category];
              const Icon = style.Icon;
              const isSelected = selectedPlace?.id === place.id;
              const distanceLabel = formatDistanceLabel(place.distanceMeters);
              const navUrl = buildDirectionsUrl(currentLat, currentLng, place, routeTravelMode);

              return (
                <motion.div
                  key={place.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.24) }}
                  className={`rounded-2xl p-4 transition-all ${
                    isSelected
                      ? 'glass-card border-[#E8C18A]/65 shadow-[0_0_26px_rgba(232,193,138,0.2)]'
                      : 'glass-card-interactive'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectPlace(place.id)}
                    className="w-full text-left cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D6A0A5]/25 to-[#E8C18A]/15 text-[#E8C18A] border border-[#D6A0A5]/35 flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#D8BFC5]">
                            <span className="font-medium text-[#E8C18A]">
                              {place.primaryTypeLabel || style.label}
                            </span>
                            {place.openNow === true && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-emerald-300">Open now</span>
                              </>
                            )}
                            {place.openNow === false && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-rose-300">Closed</span>
                              </>
                            )}
                            {place.durationText && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">{place.durationText}</span>
                              </>
                            )}
                          </div>
                          <h2 className="text-sm font-semibold text-[#FFF4EF] mt-0.5 leading-snug">
                            {place.name}
                          </h2>
                        </div>
                      </div>

                      {distanceLabel && (
                        <span className="font-mono-tabular text-xs font-semibold text-[#E8C18A] shrink-0">
                          {distanceLabel}
                        </span>
                      )}
                    </div>

                    {place.address ? (
                      <p className="text-xs text-[#D8BFC5] mt-2 flex items-start gap-1.5 leading-snug">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#D6A0A5] mt-0.5" />
                        <span>{place.address}</span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#D8BFC5]/65 mt-2 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#D6A0A5]/70" />
                        <span>
                          {place.latitude !== null && place.longitude !== null
                            ? `${place.latitude.toFixed(4)}, ${place.longitude.toFixed(4)} (street address unlisted)`
                            : 'Street address not listed'}
                        </span>
                      </p>
                    )}

                    {place.hours && (
                      <p className="text-[11px] text-[#D8BFC5] mt-1.5 flex items-start gap-1.5 leading-snug">
                        <Clock className="w-3 h-3 shrink-0 text-[#E8C18A] mt-0.5" />
                        <span>{place.hours}</span>
                      </p>
                    )}
                  </button>

                  <div className="mt-3 pt-2.5 border-t border-[#D6A0A5]/20 flex flex-wrap items-center justify-between gap-2">
                    {place.phone ? (
                      <a
                        href={`tel:${place.phone}`}
                        className="text-xs font-mono-tabular text-[#D8BFC5] hover:text-[#FFF4EF] inline-flex items-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#E8C18A]" />
                        <span>{place.phone}</span>
                      </a>
                    ) : (
                      <span className="text-[11px] text-[#D8BFC5]/60">Phone unlisted</span>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleShowRoute(place)}
                        className="btn-burgundy-glass min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RouteIcon className="w-3.5 h-3.5 text-[#E8C18A]" />
                        <span>Directions</span>
                      </button>

                      <a
                        href={navUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-champagne min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>Navigate</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </motion.div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
