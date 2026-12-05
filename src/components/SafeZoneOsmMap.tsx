import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Layers } from 'lucide-react';
import { SafeZonePlace, SafeZoneRouteInfo } from '../types/safety';

interface SafeZoneOsmMapProps {
  userLat: number;
  userLng: number;
  places: SafeZonePlace[];
  selectedPlaceId: string | null;
  activeRoute: SafeZoneRouteInfo | null;
  onSelectPlace: (placeId: string) => void;
  onNavigatePlace: (place: SafeZonePlace) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDist(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return '';
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

const CATEGORY_GLYPH: Record<SafeZonePlace['category'], { code: string; ring: string; fill: string }> = {
  police: { code: 'P', ring: '#E8C18A', fill: '#6E1733' },
  hospital: { code: '+', ring: '#F4A6B8', fill: '#8B1A3B' },
  pharmacy: { code: 'Rx', ring: '#D6A0A5', fill: '#59142B' },
  haven: { code: 'S', ring: '#E8C18A', fill: '#4A1026' },
};

export const SafeZoneOsmMap: React.FC<SafeZoneOsmMapProps> = ({
  userLat,
  userLng,
  places,
  selectedPlaceId,
  activeRoute,
  onSelectPlace,
  onNavigatePlace,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Record<string, L.Marker>>({});
  const onSelectRef = useRef(onSelectPlace);
  const onNavRef = useRef(onNavigatePlace);
  const [tileIssue, setTileIssue] = useState(false);

  onSelectRef.current = onSelectPlace;
  onNavRef.current = onNavigatePlace;

  // Initialize Leaflet map instance once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [userLat, userLng],
      zoom: 14,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    const tileLayer = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      {
        subdomains: 'abcd',
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap &copy; CARTO',
      }
    );

    tileLayer.on('tileerror', () => {
      setTileIssue(true);
    });
    tileLayer.on('tileload', () => {
      setTileIssue(false);
    });
    tileLayer.addTo(map);

    userLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      userLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      markerByIdRef.current = {};
    };
  }, []);

  // Update User GPS marker and center when coordinates move
  useEffect(() => {
    const map = mapRef.current;
    const userLayer = userLayerRef.current;
    if (!map || !userLayer) return;

    userLayer.clearLayers();

    const userIcon = L.divIcon({
      className: 'safeher-user-pin',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      html: `
        <div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(232,193,138,0.28);border:1px solid rgba(232,193,138,0.65);"></span>
          <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:linear-gradient(135deg,#FFF4EF,#E8C18A);border:2.5px solid #2B0715;box-shadow:0 0 14px rgba(232,193,138,0.9);"></span>
        </div>
      `,
    });

    L.marker([userLat, userLng], {
      icon: userIcon,
      zIndexOffset: 900,
      title: 'Your Location',
    })
      .bindTooltip('Your Location', { direction: 'top', offset: [0, -12] })
      .addTo(userLayer);

    if (!activeRoute) {
      map.setView([userLat, userLng], Math.max(map.getZoom(), 14), { animate: true });
    }
  }, [userLat, userLng, activeRoute]);

  // Render Rose-Gold SafeZone markers
  useEffect(() => {
    const markersLayer = markersLayerRef.current;
    if (!markersLayer) return;

    markersLayer.clearLayers();
    markerByIdRef.current = {};

    places.forEach((place) => {
      if (place.latitude === null || place.longitude === null) return;
      const isSelected = place.id === selectedPlaceId;
      const style = CATEGORY_GLYPH[place.category];
      const dist = formatDist(place.distanceMeters);

      const size = isSelected ? 38 : 30;
      const icon = L.divIcon({
        className: 'safeher-rosegold-marker',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2],
        html: `
          <div style="
            width:${size}px;
            height:${size}px;
            border-radius:9999px;
            display:flex;
            align-items:center;
            justify-content:center;
            font-family:'Plus Jakarta Sans',sans-serif;
            font-size:${isSelected ? '12px' : '10px'};
            font-weight:700;
            color:${isSelected ? '#2B0715' : '#FFF4EF'};
            background:${
              isSelected
                ? 'linear-gradient(135deg,#E8C18A 0%,#D6A0A5 100%)'
                : `linear-gradient(145deg,${style.fill} 0%,#2B0715 100%)`
            };
            border:${isSelected ? '2.5px solid #FFF4EF' : `2px solid ${style.ring}`};
            box-shadow:${
              isSelected
                ? '0 0 22px rgba(232,193,138,0.85), 0 6px 16px rgba(14,2,7,0.7)'
                : '0 0 12px rgba(214,160,165,0.45), 0 4px 12px rgba(14,2,7,0.65)'
            };
            transform:${isSelected ? 'scale(1.06)' : 'scale(1)'};
            transition:transform 160ms ease;
            cursor:pointer;
          ">${escapeHtml(style.code)}</div>
        `,
      });

      const popupEl = document.createElement('div');
      popupEl.style.cssText =
        'min-width:190px;max-width:240px;color:#2B0715;font-family:"Plus Jakarta Sans",sans-serif;';
      popupEl.innerHTML = `
        <div style="font-size:10px;font-weight:700;color:#7A1431;text-transform:uppercase;letter-spacing:0.04em;">
          ${escapeHtml(place.primaryTypeLabel || place.category)}
          ${dist ? ` · ${escapeHtml(dist)}` : ''}
        </div>
        <div style="font-size:13px;font-weight:700;color:#2B0715;margin-top:2px;line-height:1.25;">
          ${escapeHtml(place.name)}
        </div>
        ${
          place.address
            ? `<div style="font-size:11px;color:#51152E;margin-top:4px;line-height:1.3;">${escapeHtml(
                place.address
              )}</div>`
            : ''
        }
      `;

      const routeBtn = document.createElement('button');
      routeBtn.type = 'button';
      routeBtn.textContent = 'Show Route & Directions';
      routeBtn.style.cssText =
        'margin-top:8px;width:100%;padding:6px 10px;border-radius:8px;border:none;background:linear-gradient(135deg,#7A1431,#4D1229);color:#FFF4EF;font-size:11px;font-weight:600;cursor:pointer;';
      routeBtn.onclick = () => onNavRef.current(place);
      popupEl.appendChild(routeBtn);

      const marker = L.marker([place.latitude, place.longitude], {
        icon,
        zIndexOffset: isSelected ? 650 : 100,
        title: place.name,
      })
        .bindPopup(popupEl)
        .on('click', () => {
          onSelectRef.current(place.id);
        })
        .addTo(markersLayer);

      markerByIdRef.current[place.id] = marker;
    });
  }, [places, selectedPlaceId]);

  // Center gently when selectedPlaceId changes (without active route overriding)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPlaceId) return;
    const selected = places.find((p) => p.id === selectedPlaceId);
    if (!selected || selected.latitude === null || selected.longitude === null) return;

    if (!activeRoute || activeRoute.placeId !== selectedPlaceId) {
      map.panTo([selected.latitude, selected.longitude], { animate: true });
    }
    const marker = markerByIdRef.current[selectedPlaceId];
    if (marker && !marker.isPopupOpen()) {
      marker.openPopup();
    }
  }, [selectedPlaceId, places, activeRoute]);

  // Draw active OSRM route polyline on Leaflet map
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    routeLayer.clearLayers();
    if (!activeRoute || activeRoute.path.length < 2) return;

    const latLngs: L.LatLngExpression[] = activeRoute.path.map((pt) => [pt.lat, pt.lng]);

    // Soft champagne outer glow stroke
    L.polyline(latLngs, {
      color: '#E8C18A',
      weight: 8,
      opacity: 0.36,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer);

    // Crisp rose-gold route stroke
    const mainLine = L.polyline(latLngs, {
      color: '#D6A0A5',
      weight: 4.5,
      opacity: 0.96,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer);

    map.fitBounds(mainLine.getBounds(), { padding: [46, 46], maxZoom: 16 });
  }, [activeRoute]);

  const handleRecenter = () => {
    mapRef.current?.setView([userLat, userLng], 15, { animate: true });
  };

  return (
    <div className="relative w-full h-[360px] sm:h-[460px] bg-[#230612]">
      <div
        ref={containerRef}
        className="w-full h-full [&_.leaflet-tile-pane]:sepia-[0.3] [&_.leaflet-tile-pane]:hue-rotate-[305deg] [&_.leaflet-tile-pane]:saturate-[1.15] [&_.leaflet-control-attribution]:!bg-[#2B0715]/85 [&_.leaflet-control-attribution]:!text-[#D8BFC5] [&_.leaflet-control-attribution_a]:!text-[#E8C18A]"
      />

      {/* Map Legend Strip */}
      <div className="absolute top-3 left-3 z-[400] px-3 py-1.5 rounded-xl bg-[#2B0715]/90 backdrop-blur-md border border-[#D6A0A5]/30 text-[11px] text-[#D8BFC5] flex items-center gap-2 pointer-events-none">
        <Layers className="w-3.5 h-3.5 text-[#E8C18A]" />
        <span>Live OpenStreetMap · Rose-Gold Safety Pins</span>
      </div>

      {tileIssue && (
        <div className="absolute top-12 left-3 z-[400] px-3 py-1.5 rounded-xl bg-[#3D0B20]/95 border border-[#E8C18A]/45 text-[11px] text-[#E8C18A]">
          Map tiles slow to load — markers and route coordinates remain active.
        </div>
      )}

      <button
        type="button"
        onClick={handleRecenter}
        className="absolute bottom-3 left-3 z-[400] min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2B0715]/92 hover:bg-[#3D0B20] backdrop-blur-md border border-[#D6A0A5]/35 text-xs font-medium text-[#FFF4EF] inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
      >
        <LocateFixed className="w-3.5 h-3.5 text-[#E8C18A]" />
        <span>Recenter on Me</span>
      </button>
    </div>
  );
};
