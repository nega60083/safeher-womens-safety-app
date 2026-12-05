import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  applyMsg91DeliveryReport,
  getSmsConfigSummary,
  getSmsDispatchStatus,
  IncomingSmsRecipient,
  triggerEmergencySmsDispatch,
  validateMapsUrl,
  verifyWebhookSecret,
} from './server/emergencySmsService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantRequestBody {
  message?: unknown;
  history?: unknown;
  context?: {
    locationLabel?: unknown;
    activeCheckIn?: unknown;
    guardianCount?: unknown;
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/emergency-sms/config', (_req, res) => {
    res.json(getSmsConfigSummary());
  });

  app.post('/api/emergency-sms/trigger', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const idempotencyKey =
        typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';
      const sosSessionId =
        typeof body.sosSessionId === 'string' ? body.sosSessionId.trim() : '';
      const userName =
        typeof body.userName === 'string' ? body.userName.trim().slice(0, 80) : '';
      const silentMode = Boolean(body.silentMode);
      const triggeredAt =
        typeof body.triggeredAt === 'string' && body.triggeredAt.trim()
          ? body.triggeredAt.trim().slice(0, 64)
          : new Date().toLocaleTimeString();

      if (!idempotencyKey || idempotencyKey.length > 128) {
        return res.status(400).json({ error: 'Valid idempotencyKey is required.' });
      }
      if (!sosSessionId || sosSessionId.length > 128) {
        return res.status(400).json({ error: 'Valid sosSessionId is required.' });
      }
      if (!userName) {
        return res.status(400).json({ error: 'User name is required for emergency SMS.' });
      }

      const rawLocation = (body.location ?? {}) as Record<string, unknown>;
      const lat =
        typeof rawLocation.latitude === 'number' &&
        Number.isFinite(rawLocation.latitude) &&
        rawLocation.latitude >= -90 &&
        rawLocation.latitude <= 90
          ? rawLocation.latitude
          : null;
      const lng =
        typeof rawLocation.longitude === 'number' &&
        Number.isFinite(rawLocation.longitude) &&
        rawLocation.longitude >= -180 &&
        rawLocation.longitude <= 180
          ? rawLocation.longitude
          : null;
      const address =
        typeof rawLocation.address === 'string' && rawLocation.address.trim()
          ? rawLocation.address.trim().slice(0, 240)
          : null;
      const mapsUrl =
        typeof rawLocation.mapsUrl === 'string'
          ? validateMapsUrl(rawLocation.mapsUrl)
          : null;

      if (!Array.isArray(body.recipients) || body.recipients.length === 0) {
        return res.status(400).json({
          error: 'At least one selected Guardian Circle recipient is required.',
        });
      }

      const seenIds = new Set<string>();
      const validRecipients: IncomingSmsRecipient[] = [];
      for (const item of body.recipients.slice(0, 10)) {
        if (!item || typeof item !== 'object') continue;
        const r = item as Record<string, unknown>;
        const guardianId =
          typeof r.guardianId === 'string' ? r.guardianId.trim().slice(0, 64) : '';
        const name = typeof r.name === 'string' ? r.name.trim().slice(0, 80) : '';
        const relationship =
          typeof r.relationship === 'string'
            ? r.relationship.trim().slice(0, 40)
            : 'Guardian';
        const phone = typeof r.phone === 'string' ? r.phone.trim().slice(0, 32) : '';
        const tier = r.tier === 'Secondary' ? 'Secondary' : 'Primary';
        const smsConsent = Boolean(r.smsConsent);
        const isDemo = Boolean(r.isDemo);

        if (!guardianId || !name || seenIds.has(guardianId)) continue;
        seenIds.add(guardianId);
        validRecipients.push({
          guardianId,
          name,
          relationship,
          phone,
          tier,
          smsConsent,
          isDemo,
        });
      }

      if (validRecipients.length === 0) {
        return res.status(400).json({ error: 'No valid recipient records supplied.' });
      }

      const record = await triggerEmergencySmsDispatch({
        idempotencyKey,
        sosSessionId,
        userName,
        silentMode,
        triggeredAt,
        location: {
          latitude: lat,
          longitude: lng,
          address,
          mapsUrl,
        },
        recipients: validRecipients,
      });

      return res.json(record);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to process emergency SMS dispatch.';
      return res.status(500).json({ error: msg });
    }
  });

  app.get('/api/emergency-sms/status/:dispatchId', (req, res) => {
    const dispatchId =
      typeof req.params.dispatchId === 'string' ? req.params.dispatchId.trim() : '';
    if (!dispatchId || dispatchId.length > 100) {
      return res.status(400).json({ error: 'Valid dispatchId is required.' });
    }
    const record = getSmsDispatchStatus(dispatchId);
    if (!record) {
      return res.status(404).json({ error: 'Dispatch record not found.' });
    }
    return res.json(record);
  });

  app.post('/api/emergency-sms/webhook/msg91', (req, res) => {
    const secretHeader = req.header('x-msg91-webhook-secret');
    if (!verifyWebhookSecret(secretHeader)) {
      return res.status(401).json({ error: 'Unauthorized webhook request.' });
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const requestId =
      typeof body.requestId === 'string'
        ? body.requestId.trim()
        : typeof body.request_id === 'string'
          ? body.request_id.trim()
          : '';
    const rawStatus =
      typeof body.status === 'string' ? body.status.trim().toLowerCase() : '';
    const detail = typeof body.description === 'string' ? body.description.slice(0, 180) : undefined;

    if (!requestId) {
      return res.status(400).json({ error: 'requestId is required.' });
    }

    const deliveryStatus: 'Delivered' | 'Failed' | null =
      rawStatus === 'delivered' || rawStatus === '1' || rawStatus === 'delivrd'
        ? 'Delivered'
        : rawStatus === 'failed' || rawStatus === 'undelivered' || rawStatus === '2' || rawStatus === 'rejected'
          ? 'Failed'
          : null;

    if (!deliveryStatus) {
      return res.status(400).json({ error: 'Unrecognized DLR status.' });
    }

    const updated = applyMsg91DeliveryReport({
      requestId,
      deliveryStatus,
      detail,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Matching SMS dispatch not found.' });
    }
    return res.json({ ok: true, dispatchId: updated.dispatchId });
  });

  app.get('/api/reverse-geocode', async (req, res) => {
    const latRaw = typeof req.query.lat === 'string' ? req.query.lat : '';
    const lngRaw = typeof req.query.lng === 'string' ? req.query.lng : '';

    const lat = Number(latRaw);
    const lng = Number(lngRaw);

    if (
      !latRaw ||
      !lngRaw ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    try {
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('lat', lat.toFixed(6));
      url.searchParams.set('lon', lng.toFixed(6));
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('zoom', '18');

      const upstream = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'SafeHer-PersonalSafetyApp/1.0',
        },
        signal: controller.signal,
      });

      if (!upstream.ok) {
        return res.status(502).json({
          error: `Address lookup service returned status ${upstream.status}. Your exact coordinates are still available.`,
        });
      }

      const data = (await upstream.json()) as {
        display_name?: string;
        address?: Record<string, string | undefined>;
        error?: string;
      };

      if (data.error) {
        return res.status(404).json({
          error: 'No street address found for these coordinates.',
        });
      }

      const addr = data.address ?? {};
      const streetPart = [addr.house_number, addr.road || addr.pedestrian || addr.footway]
        .filter(Boolean)
        .join(' ');
      const areaPart = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district;
      const cityPart = addr.city || addr.town || addr.village || addr.county;
      const regionPart = [addr.state, addr.postcode].filter(Boolean).join(' ');

      const compactParts = [streetPart, areaPart, cityPart, regionPart].filter(
        (part): part is string => Boolean(part && part.trim())
      );

      const formattedAddress =
        compactParts.length > 0
          ? compactParts.join(', ')
          : data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

      return res.json({
        address: formattedAddress,
        fullAddress: data.display_name || formattedAddress,
      });
    } catch (error) {
      const isAbort = error instanceof Error && error.name === 'AbortError';
      return res.status(504).json({
        error: isAbort
          ? 'Address lookup timed out. Check your network connection and try refreshing.'
          : 'Network error during street address lookup. Your exact coordinates are still available.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  type SafeZoneServerCategory = 'police' | 'hospital' | 'pharmacy' | 'haven';

  interface GooglePlaceRaw {
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    shortFormattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
    primaryType?: string;
    primaryTypeDisplayName?: { text?: string };
    types?: string[];
    nationalPhoneNumber?: string;
    internationalPhoneNumber?: string;
    currentOpeningHours?: {
      openNow?: boolean;
      weekdayDescriptions?: string[];
    };
    regularOpeningHours?: {
      openNow?: boolean;
      weekdayDescriptions?: string[];
    };
    googleMapsUri?: string;
    googleMapsLinks?: {
      placeUri?: string;
      directionsUri?: string;
    };
  }

  interface GoogleRoutingSummaryRaw {
    legs?: Array<{
      duration?: string;
      distanceMeters?: number;
    }>;
    directionsUri?: string;
  }

  function getGoogleMapsServerKey(): string | null {
    const key =
      process.env.GOOGLE_MAPS_API_KEY?.trim() ||
      process.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
    if (!key || key === 'MY_GOOGLE_MAPS_API_KEY') {
      return null;
    }
    return key;
  }

  function classifyGooglePlace(
    place: GooglePlaceRaw,
    fallbackCategory: SafeZoneServerCategory
  ): SafeZoneServerCategory {
    const allTypes = new Set([
      ...(place.primaryType ? [place.primaryType] : []),
      ...(Array.isArray(place.types) ? place.types : []),
    ]);
    if (allTypes.has('police')) return 'police';
    if (allTypes.has('hospital')) return 'hospital';
    if (allTypes.has('pharmacy') || allTypes.has('drugstore')) return 'pharmacy';
    if (
      allTypes.has('fire_station') ||
      allTypes.has('transit_station') ||
      allTypes.has('train_station') ||
      allTypes.has('subway_station') ||
      allTypes.has('bus_station') ||
      allTypes.has('library') ||
      allTypes.has('local_government_office')
    ) {
      return 'haven';
    }
    return fallbackCategory;
  }

  function formatWeekdayHours(place: GooglePlaceRaw): {
    hours: string | null;
    openNow: boolean | null;
  } {
    const current = place.currentOpeningHours;
    const regular = place.regularOpeningHours;
    const openNow =
      typeof current?.openNow === 'boolean'
        ? current.openNow
        : typeof regular?.openNow === 'boolean'
          ? regular.openNow
          : null;

    const descriptions =
      (Array.isArray(current?.weekdayDescriptions) && current.weekdayDescriptions.length > 0
        ? current.weekdayDescriptions
        : Array.isArray(regular?.weekdayDescriptions) && regular.weekdayDescriptions.length > 0
          ? regular.weekdayDescriptions
          : null);

    if (descriptions) {
      const weekdayNames = [
        'Sunday',
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
      ];
      const todayName = weekdayNames[new Date().getDay()];
      const todayEntry = descriptions.find((line) =>
        line.toLowerCase().startsWith(todayName.toLowerCase())
      );
      if (todayEntry) {
        return { hours: todayEntry, openNow };
      }
      return { hours: descriptions[0], openNow };
    }

    if (openNow === true) {
      return { hours: 'Open now', openNow: true };
    }
    if (openNow === false) {
      return { hours: 'Currently closed', openNow: false };
    }
    return { hours: null, openNow: null };
  }

  function parseDurationLabel(duration?: string): string | null {
    if (!duration) return null;
    const match = /^(\d+(?:\.\d+)?)s$/i.exec(duration.trim());
    if (!match) return null;
    const seconds = Number(match[1]);
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    const mins = Math.max(1, Math.round(seconds / 60));
    return `${mins} min walk`;
  }

  async function queryGoogleNearbyPlaces(
    apiKey: string,
    lat: number,
    lng: number,
    includedTypes: string[],
    categoryHint: SafeZoneServerCategory,
    maxResultCount: number,
    radiusMeters: number
  ) {
    const baseFields = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.shortFormattedAddress',
      'places.location',
      'places.primaryType',
      'places.primaryTypeDisplayName',
      'places.types',
      'places.nationalPhoneNumber',
      'places.internationalPhoneNumber',
      'places.currentOpeningHours',
      'places.regularOpeningHours',
      'places.googleMapsUri',
      'places.googleMapsLinks',
    ];

    const runRequest = async (includeRouting: boolean) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const fieldMask = includeRouting
          ? [...baseFields, 'routingSummaries'].join(',')
          : baseFields.join(',');

        const body: Record<string, unknown> = {
          includedTypes,
          maxResultCount,
          rankPreference: 'DISTANCE',
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: radiusMeters,
            },
          },
        };

        if (includeRouting) {
          body.routingParameters = {
            origin: { latitude: lat, longitude: lng },
            travelMode: 'WALK',
          };
        }

        const upstream = await fetch(
          'https://places.googleapis.com/v1/places:searchNearby',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': apiKey,
              'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
              'X-Goog-FieldMask': fieldMask,
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          }
        );

        const payload = (await upstream.json().catch(() => ({}))) as {
          places?: GooglePlaceRaw[];
          routingSummaries?: GoogleRoutingSummaryRaw[];
          error?: {
            code?: number;
            message?: string;
            status?: string;
          };
        };

        return { ok: upstream.ok, status: upstream.status, payload };
      } finally {
        clearTimeout(timeoutId);
      }
    };

    let result = await runRequest(true);
    if (!result.ok && result.status === 400) {
      // Retry without routingSummaries/routingParameters in case routing parameters aren't enabled
      result = await runRequest(false);
    }

    if (!result.ok) {
      const apiStatus = result.payload?.error?.status || '';
      const apiMessage = result.payload?.error?.message || '';
      const quotaExceeded =
        result.status === 429 || apiStatus === 'RESOURCE_EXHAUSTED';
      const referrerBlocked =
        result.status === 403 &&
        (apiMessage.toLowerCase().includes('referer') ||
          apiMessage.toLowerCase().includes('referrer'));

      const err = new Error(
        apiMessage || `Google Places API returned status ${result.status}.`
      ) as Error & {
        status?: number;
        quotaExceeded?: boolean;
        referrerBlocked?: boolean;
      };
      err.status = quotaExceeded ? 429 : result.status;
      err.quotaExceeded = quotaExceeded;
      err.referrerBlocked = referrerBlocked;
      throw err;
    }

    const rawPlaces = Array.isArray(result.payload.places)
      ? result.payload.places
      : [];
    const routingSummaries = Array.isArray(result.payload.routingSummaries)
      ? result.payload.routingSummaries
      : [];

    return rawPlaces
      .map((place, index) => {
        const name = place.displayName?.text?.trim();
        if (!name || !place.id) return null;

        const placeLat =
          typeof place.location?.latitude === 'number'
            ? place.location.latitude
            : null;
        const placeLng =
          typeof place.location?.longitude === 'number'
            ? place.location.longitude
            : null;

        const summary = routingSummaries[index];
        const firstLeg = Array.isArray(summary?.legs) ? summary.legs[0] : undefined;
        const distanceMeters =
          typeof firstLeg?.distanceMeters === 'number' &&
          Number.isFinite(firstLeg.distanceMeters)
            ? Math.round(firstLeg.distanceMeters)
            : null;
        const durationText = parseDurationLabel(firstLeg?.duration);
        const { hours, openNow } = formatWeekdayHours(place);

        const directionsUri =
          summary?.directionsUri ||
          place.googleMapsLinks?.directionsUri ||
          (placeLat !== null && placeLng !== null
            ? `https://www.google.com/maps/dir/?api=1&origin=${lat.toFixed(6)},${lng.toFixed(6)}&destination=${placeLat.toFixed(6)},${placeLng.toFixed(6)}&destination_place_id=${encodeURIComponent(place.id)}&travelmode=walking`
            : null);

        return {
          id: place.id,
          name,
          category: classifyGooglePlace(place, categoryHint),
          primaryTypeLabel: place.primaryTypeDisplayName?.text?.trim() || null,
          address:
            place.formattedAddress?.trim() ||
            place.shortFormattedAddress?.trim() ||
            null,
          phone:
            place.nationalPhoneNumber?.trim() ||
            place.internationalPhoneNumber?.trim() ||
            null,
          hours,
          openNow,
          distanceMeters,
          durationText,
          latitude: placeLat,
          longitude: placeLng,
          googleMapsUri:
            place.googleMapsUri || place.googleMapsLinks?.placeUri || null,
          directionsUri,
          source: 'google_places' as const,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }

  function haversineDistanceMeters(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
  ): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  interface OverpassElement {
    type: 'node' | 'way' | 'relation';
    id: number;
    lat?: number;
    lon?: number;
    center?: { lat?: number; lon?: number };
    tags?: Record<string, string>;
  }

  function classifyOsmElement(tags: Record<string, string>): {
    category: SafeZoneServerCategory;
    label: string;
  } {
    const amenity = (tags.amenity || '').toLowerCase();
    const railway = (tags.railway || '').toLowerCase();
    const publicTransport = (tags.public_transport || '').toLowerCase();

    if (amenity === 'police') {
      return { category: 'police', label: 'Police Station' };
    }
    if (amenity === 'hospital' || amenity === 'clinic') {
      return {
        category: 'hospital',
        label: amenity === 'clinic' ? 'Emergency Clinic' : 'Hospital',
      };
    }
    if (amenity === 'pharmacy') {
      return { category: 'pharmacy', label: 'Pharmacy' };
    }
    if (amenity === 'fire_station') {
      return { category: 'haven', label: 'Fire Station' };
    }
    if (railway === 'station' || publicTransport === 'station' || amenity === 'bus_station') {
      return { category: 'haven', label: 'Transit Station' };
    }
    if (amenity === 'library') {
      return { category: 'haven', label: 'Public Library' };
    }
    if (amenity === 'townhall' || amenity === 'community_centre') {
      return { category: 'haven', label: 'Public Safety Center' };
    }
    return { category: 'haven', label: 'Public Safe Place' };
  }

  function formatOsmAddress(tags: Record<string, string>): string | null {
    if (tags['addr:full']?.trim()) return tags['addr:full'].trim();
    const street = [tags['addr:housenumber'], tags['addr:street'] || tags['addr:place']]
      .filter(Boolean)
      .join(' ')
      .trim();
    const area =
      tags['addr:neighbourhood'] ||
      tags['addr:suburb'] ||
      tags['addr:quarter'] ||
      tags['addr:district'] ||
      '';
    const city = tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || '';
    const post = tags['addr:postcode'] || '';
    const parts = [street, area, city, post].filter((p) => Boolean(p && p.trim()));
    return parts.length > 0 ? parts.join(', ') : null;
  }

  async function queryOverpassNearbyPlaces(
    lat: number,
    lng: number,
    category: 'all' | SafeZoneServerCategory,
    radiusMeters: number
  ) {
    const latStr = lat.toFixed(6);
    const lngStr = lng.toFixed(6);
    const r = Math.round(radiusMeters);

    const clauses: string[] = [];
    if (category === 'all' || category === 'police') {
      clauses.push(`nwr(around:${r},${latStr},${lngStr})["amenity"="police"];`);
    }
    if (category === 'all' || category === 'hospital') {
      clauses.push(`nwr(around:${r},${latStr},${lngStr})["amenity"="hospital"];`);
      clauses.push(`nwr(around:${r},${latStr},${lngStr})["amenity"="clinic"]["emergency"="yes"];`);
    }
    if (category === 'all' || category === 'pharmacy') {
      clauses.push(`nwr(around:${r},${latStr},${lngStr})["amenity"="pharmacy"];`);
    }
    if (category === 'all' || category === 'haven') {
      clauses.push(
        `nwr(around:${r},${latStr},${lngStr})["amenity"~"^(fire_station|townhall|library|community_centre|bus_station)$"];`
      );
      clauses.push(`nwr(around:${r},${latStr},${lngStr})["railway"="station"];`);
    }

    const ql = `[out:json][timeout:12];(\n${clauses.join('\n')}\n);out center qt 80;`;

    const endpoints = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
    ];

    let elements: OverpassElement[] = [];
    let lastError: string | null = null;

    for (const endpoint of endpoints) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 11000);
      try {
        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            Accept: 'application/json',
            'User-Agent': 'SafeHer-PersonalSafetyApp/1.0',
          },
          body: `data=${encodeURIComponent(ql)}`,
          signal: controller.signal,
        });

        if (!upstream.ok) {
          lastError = `OpenStreetMap Overpass returned status ${upstream.status}.`;
          continue;
        }

        const payload = (await upstream.json()) as { elements?: OverpassElement[] };
        elements = Array.isArray(payload.elements) ? payload.elements : [];
        lastError = null;
        break;
      } catch (err) {
        lastError =
          err instanceof Error && err.name === 'AbortError'
            ? 'OpenStreetMap nearby places lookup timed out.'
            : 'Unable to reach OpenStreetMap nearby places service.';
      } finally {
        clearTimeout(timeoutId);
      }
    }

    if (lastError) {
      throw new Error(lastError);
    }

    const seenKeys = new Set<string>();
    const results = elements
      .map((el) => {
        const tags = el.tags ?? {};
        const name = (
          tags.name ||
          tags['name:en'] ||
          tags.official_name ||
          tags.operator ||
          ''
        ).trim();
        if (!name) return null;

        const pLat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
        const pLng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
        if (typeof pLat !== 'number' || typeof pLng !== 'number') return null;

        const { category: cat, label } = classifyOsmElement(tags);
        if (category !== 'all' && cat !== category) return null;

        const dedupeKey = `${cat}:${name.toLowerCase()}:${pLat.toFixed(4)}:${pLng.toFixed(4)}`;
        if (seenKeys.has(dedupeKey)) return null;
        seenKeys.add(dedupeKey);

        const distanceMeters = haversineDistanceMeters(lat, lng, pLat, pLng);
        const walkMins = Math.max(1, Math.round(distanceMeters / 75));
        const address = formatOsmAddress(tags);
        const phone =
          tags.phone?.trim() ||
          tags['contact:phone']?.trim() ||
          tags['emergency:phone']?.trim() ||
          null;
        const hours = tags.opening_hours?.trim() || null;

        return {
          id: `osm-${el.type}-${el.id}`,
          name,
          category: cat,
          primaryTypeLabel: label,
          address,
          phone,
          hours,
          openNow: null as boolean | null,
          distanceMeters,
          durationText: `~${walkMins} min walk`,
          latitude: pLat,
          longitude: pLng,
          googleMapsUri: `https://www.openstreetmap.org/${el.type}/${el.id}`,
          directionsUri: `https://www.google.com/maps/dir/?api=1&origin=${lat.toFixed(
            6
          )},${lng.toFixed(6)}&destination=${pLat.toFixed(6)},${pLng.toFixed(
            6
          )}&travelmode=walking`,
          source: 'openstreetmap' as const,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);

    if (category === 'all') {
      const perCatCount: Record<SafeZoneServerCategory, number> = {
        police: 0,
        hospital: 0,
        pharmacy: 0,
        haven: 0,
      };
      return results.filter((item) => {
        if (perCatCount[item.category] >= 8) return false;
        perCatCount[item.category] += 1;
        return true;
      });
    }

    return results.slice(0, 20);
  }

  app.get('/api/nearby-places', async (req, res) => {
    const latRaw = typeof req.query.lat === 'string' ? req.query.lat : '';
    const lngRaw = typeof req.query.lng === 'string' ? req.query.lng : '';
    const categoryRaw =
      typeof req.query.category === 'string' ? req.query.category : 'all';

    const lat = Number(latRaw);
    const lng = Number(lngRaw);

    if (
      !latRaw ||
      !lngRaw ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({
        places: [],
        error: 'Valid latitude and longitude coordinates are required.',
      });
    }

    const validCategories = ['all', 'police', 'hospital', 'pharmacy', 'haven'];
    const category = (
      validCategories.includes(categoryRaw) ? categoryRaw : 'all'
    ) as 'all' | SafeZoneServerCategory;

    const apiKey = getGoogleMapsServerKey();
    if (!apiKey) {
      try {
        const osmPlaces = await queryOverpassNearbyPlaces(lat, lng, category, 5000.0);
        return res.json({
          places: osmPlaces,
          configured: true,
          provider: 'openstreetmap',
          source: 'openstreetmap',
        });
      } catch (err) {
        return res.status(502).json({
          places: [],
          configured: true,
          provider: 'openstreetmap',
          error:
            err instanceof Error
              ? err.message
              : 'Unable to fetch nearby places from OpenStreetMap right now. Please try refreshing.',
        });
      }
    }

    const categoryConfigs: Record<
      SafeZoneServerCategory,
      { types: string[]; count: number }
    > = {
      police: { types: ['police'], count: 6 },
      hospital: { types: ['hospital'], count: 6 },
      pharmacy: { types: ['pharmacy', 'drugstore'], count: 6 },
      haven: {
        types: [
          'fire_station',
          'train_station',
          'subway_station',
          'transit_station',
          'library',
          'local_government_office',
        ],
        count: 6,
      },
    };

    try {
      const targetCategories: SafeZoneServerCategory[] =
        category === 'all'
          ? ['police', 'hospital', 'pharmacy', 'haven']
          : [category as SafeZoneServerCategory];

      const radiusMeters = 5000.0;
      const batches = await Promise.all(
        targetCategories.map((cat) =>
          queryGoogleNearbyPlaces(
            apiKey,
            lat,
            lng,
            categoryConfigs[cat].types,
            cat,
            category === 'all' ? categoryConfigs[cat].count : 12,
            radiusMeters
          )
        )
      );

      const seen = new Set<string>();
      const merged = batches
        .flat()
        .filter((place) => {
          if (seen.has(place.id)) return false;
          seen.add(place.id);
          return true;
        })
        .sort((a, b) => {
          if (a.distanceMeters !== null && b.distanceMeters !== null) {
            return a.distanceMeters - b.distanceMeters;
          }
          if (a.distanceMeters !== null) return -1;
          if (b.distanceMeters !== null) return 1;
          return a.name.localeCompare(b.name);
        });

      return res.json({
        places: merged,
        configured: true,
        provider: 'google_places',
        source: 'google_places',
      });
    } catch (error) {
      const errObj = error as Error & {
        status?: number;
        quotaExceeded?: boolean;
        referrerBlocked?: boolean;
      };
      const status =
        errObj.quotaExceeded
          ? 429
          : typeof errObj.status === 'number' && errObj.status >= 400
            ? errObj.status
            : 502;
      return res.status(status).json({
        places: [],
        configured: true,
        provider: 'google_places',
        quotaExceeded: Boolean(errObj.quotaExceeded),
        referrerBlocked: Boolean(errObj.referrerBlocked),
        error:
          errObj.message ||
          'Unable to retrieve nearby places from Google Places API right now.',
      });
    }
  });

  function formatOsrmStepInstruction(step: {
    maneuver?: { type?: string; modifier?: string };
    name?: string;
  }): string {
    const type = step.maneuver?.type || 'continue';
    const modifier = step.maneuver?.modifier
      ? step.maneuver.modifier.replace(/_/g, ' ')
      : '';
    const road = step.name?.trim() ? ` onto ${step.name.trim()}` : '';

    if (type === 'depart') return `Start${road || ' along route'}`;
    if (type === 'arrive') return 'Arrive at SafeZone destination';
    if (type === 'turn') return `Turn ${modifier}${road}`.trim();
    if (type === 'roundabout' || type === 'rotary') return `Enter roundabout${road}`;
    if (type === 'new name' || type === 'continue') return `Continue ${modifier}${road}`.trim();
    return `${type.replace(/_/g, ' ')} ${modifier}${road}`.trim();
  }

  app.get('/api/safezone-directions', async (req, res) => {
    const oLat = Number(req.query.originLat);
    const oLng = Number(req.query.originLng);
    const dLat = Number(req.query.destLat);
    const dLng = Number(req.query.destLng);
    const mode = req.query.mode === 'DRIVING' ? 'driving' : 'foot';

    if (
      ![oLat, oLng, dLat, dLng].every((v) => Number.isFinite(v)) ||
      oLat < -90 ||
      oLat > 90 ||
      dLat < -90 ||
      dLat > 90 ||
      oLng < -180 ||
      oLng > 180 ||
      dLng < -180 ||
      dLng > 180
    ) {
      return res.status(400).json({ error: 'Valid origin and destination coordinates required.' });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/${mode}/${oLng.toFixed(
        6
      )},${oLat.toFixed(6)};${dLng.toFixed(6)},${dLat.toFixed(
        6
      )}?overview=full&geometries=geojson&steps=true`;

      const upstream = await fetch(osrmUrl, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'SafeHer-PersonalSafetyApp/1.0',
        },
        signal: controller.signal,
      });

      if (!upstream.ok) {
        return res.status(502).json({ error: `Routing service returned status ${upstream.status}.` });
      }

      const data = (await upstream.json()) as {
        code?: string;
        routes?: Array<{
          distance?: number;
          duration?: number;
          geometry?: { coordinates?: Array<[number, number]> };
          legs?: Array<{
            steps?: Array<{
              distance?: number;
              name?: string;
              maneuver?: { type?: string; modifier?: string };
            }>;
          }>;
        }>;
      };

      const route = data.routes?.[0];
      if (!route || !Array.isArray(route.geometry?.coordinates)) {
        return res.status(404).json({ error: 'No route found between your location and destination.' });
      }

      const distanceMeters = Math.round(route.distance ?? haversineDistanceMeters(oLat, oLng, dLat, dLng));
      const mins = Math.max(1, Math.round((route.duration ?? 60) / 60));
      const path = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
      const rawSteps = route.legs?.[0]?.steps ?? [];
      const steps = rawSteps.slice(0, 14).map((step) => ({
        instruction: formatOsrmStepInstruction(step),
        distanceText:
          typeof step.distance === 'number' && step.distance > 0
            ? step.distance < 1000
              ? `${Math.round(step.distance)} m`
              : `${(step.distance / 1000).toFixed(1)} km`
            : null,
      }));

      return res.json({
        provider: 'osrm',
        travelMode: mode === 'driving' ? 'DRIVING' : 'WALKING',
        distanceMeters,
        durationText: mode === 'driving' ? `${mins} min drive` : `${mins} min walk`,
        path,
        steps,
      });
    } catch {
      return res.status(502).json({ error: 'Unable to calculate route right now.' });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  app.get('/api/search-destination', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const latRaw = typeof req.query.lat === 'string' ? req.query.lat : '';
    const lngRaw = typeof req.query.lng === 'string' ? req.query.lng : '';

    if (query.length < 2) {
      return res.status(400).json({
        places: [],
        configured: true,
        error: 'Enter at least 2 characters to search destinations.',
      });
    }

    const apiKey = getGoogleMapsServerKey();
    if (!apiKey) {
      return res.json({
        places: [],
        configured: false,
        reason:
          'Google Places search is not configured on the server. You can enter any destination manually.',
      });
    }

    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    const hasOrigin =
      Boolean(latRaw && lngRaw) &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const body: Record<string, unknown> = {
        textQuery: query.slice(0, 140),
        pageSize: 6,
      };
      if (hasOrigin) {
        body.locationBias = {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: 25000.0,
          },
        };
      }

      const upstream = await fetch(
        'https://places.googleapis.com/v1/places:searchText',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
            'X-Goog-FieldMask':
              'places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.location,places.googleMapsUri,places.primaryTypeDisplayName',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        }
      );

      const payload = (await upstream.json().catch(() => ({}))) as {
        places?: GooglePlaceRaw[];
        error?: {
          code?: number;
          message?: string;
          status?: string;
        };
      };

      if (!upstream.ok) {
        const apiStatus = payload?.error?.status || '';
        const apiMessage = payload?.error?.message || '';
        const quotaExceeded =
          upstream.status === 429 || apiStatus === 'RESOURCE_EXHAUSTED';
        return res.status(quotaExceeded ? 429 : upstream.status).json({
          places: [],
          configured: true,
          quotaExceeded,
          error:
            apiMessage ||
            `Destination search returned status ${upstream.status}. You can still enter your destination manually.`,
        });
      }

      const rawPlaces = Array.isArray(payload.places) ? payload.places : [];
      const places = rawPlaces
        .map((place) => {
          const name = place.displayName?.text?.trim();
          if (!name || !place.id) return null;
          return {
            placeId: place.id,
            name,
            address:
              place.formattedAddress?.trim() ||
              place.shortFormattedAddress?.trim() ||
              null,
            typeLabel: place.primaryTypeDisplayName?.text?.trim() || null,
            latitude:
              typeof place.location?.latitude === 'number'
                ? place.location.latitude
                : null,
            longitude:
              typeof place.location?.longitude === 'number'
                ? place.location.longitude
                : null,
            googleMapsUri: place.googleMapsUri || null,
            source: 'google_places' as const,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      return res.json({
        places,
        configured: true,
        source: 'google_places',
      });
    } catch {
      return res.status(502).json({
        places: [],
        configured: true,
        error:
          'Unable to reach Google Places search right now. You can still enter your destination manually.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  app.post('/api/assistant', async (req, res) => {
    try {
      const body = (req.body ?? {}) as AssistantRequestBody & {
        context?: AssistantRequestBody['context'] & {
          nearbySafeZones?: unknown;
        };
      };
      const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

      if (!rawMessage) {
        return res.status(400).json({
          code: 'invalid_input',
          error: 'Please enter a safety question or describe your situation.',
        });
      }
      if (rawMessage.length > 2000) {
        return res.status(400).json({
          code: 'invalid_input',
          error: 'Please keep your message under 2000 characters.',
        });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          code: 'ai_unconfigured',
          error: 'Live AI guidance is currently unavailable.',
        });
      }

      const historyItems: ChatHistoryItem[] = Array.isArray(body.history)
        ? body.history
            .filter(
              (item): item is ChatHistoryItem =>
                Boolean(item) &&
                typeof item === 'object' &&
                ((item as ChatHistoryItem).role === 'user' || (item as ChatHistoryItem).role === 'assistant') &&
                typeof (item as ChatHistoryItem).text === 'string' &&
                (item as ChatHistoryItem).text.trim().length > 0
            )
            .slice(-8)
        : [];

      const locationLabel =
        typeof body.context?.locationLabel === 'string'
          ? body.context.locationLabel.slice(0, 140)
          : 'Unknown';
      const activeCheckIn = Boolean(body.context?.activeCheckIn);
      const guardianCount =
        typeof body.context?.guardianCount === 'number' && Number.isFinite(body.context.guardianCount)
          ? body.context.guardianCount
          : 0;

      const nearbySafeZones = Array.isArray(body.context?.nearbySafeZones)
        ? body.context.nearbySafeZones
            .slice(0, 4)
            .map((item) => {
              if (!item || typeof item !== 'object') return null;
              const p = item as Record<string, unknown>;
              const name = typeof p.name === 'string' ? p.name.trim().slice(0, 80) : '';
              const category = typeof p.category === 'string' ? p.category.trim().slice(0, 30) : '';
              const address = typeof p.address === 'string' ? p.address.trim().slice(0, 120) : '';
              const distance = typeof p.distance === 'string' ? p.distance.trim().slice(0, 24) : '';
              if (!name) return null;
              return `${name}${category ? ` (${category})` : ''}${distance ? ` - ${distance}` : ''}${address ? ` at ${address}` : ''}`;
            })
            .filter((line): line is string => Boolean(line))
        : [];

      const conversationContext = historyItems
        .map((item) => `${item.role === 'user' ? 'User' : 'SafeHer Assistant'}: ${item.text.slice(0, 500)}`)
        .join('\n');

      const prompt = [
        `User Context: Location="${locationLabel}", Active Journey Check-In=${activeCheckIn ? 'Yes' : 'No'}, Guardians Configured=${guardianCount}.`,
        nearbySafeZones.length > 0
          ? `Verified Nearby SafeZone Data from SafeHer:\n- ${nearbySafeZones.join('\n- ')}`
          : 'Verified Nearby SafeZone Data: None loaded (do NOT invent place names or addresses).',
        conversationContext ? `Recent conversation:\n${conversationContext}` : '',
        `Current User Message: ${rawMessage}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are SafeHer AI Safety Assistant—a warm, calm, reassuring personal safety advisor for women travelling alone. ' +
            'Provide clear, immediate, actionable step-by-step guidance tailored to the situation (e.g., being followed, feeling unsafe in transit, stranded at night, unfamiliar area). ' +
            'If Verified Nearby SafeZone Data is provided in the prompt, mention 1-2 of those exact real places by name and distance when helpful. If none is provided, never invent or guess place names, street addresses, or phone numbers—instead recommend opening SafeZone Map. ' +
            'Never pretend or claim that you have contacted police, 112, emergency services, or guardians—you are an advisor only; direct the user to tap Activate Smart SOS (which notifies Primary and Secondary Guardians) or dial local emergency authorities directly if safe. ' +
            'Keep advice calm, encouraging, and easy to scan under stress (concise summary + 3-5 clear steps).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              urgency: {
                type: Type.STRING,
                description: 'Must be one of: calm, caution, urgent',
              },
              reply: {
                type: Type.STRING,
                description: 'Friendly, calm, reassuring response tailored to the user situation.',
              },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 5 crisp, practical step-by-step safety instructions.',
              },
              recommendedAction: {
                type: Type.STRING,
                description: 'Must be one of: none, sos, checkin, safezone, guardians',
              },
            },
            required: ['urgency', 'reply', 'steps', 'recommendedAction'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          code: 'ai_unavailable',
          error: 'Live AI guidance did not return a response.',
        });
      }

      const parsed = JSON.parse(rawText) as {
        urgency?: string;
        reply?: string;
        steps?: string[];
        recommendedAction?: string;
      };

      const urgency =
        parsed.urgency === 'urgent' || parsed.urgency === 'caution' || parsed.urgency === 'calm'
          ? parsed.urgency
          : 'caution';
      const recommendedAction =
        parsed.recommendedAction === 'sos' ||
        parsed.recommendedAction === 'checkin' ||
        parsed.recommendedAction === 'safezone' ||
        parsed.recommendedAction === 'guardians'
          ? parsed.recommendedAction
          : 'none';

      return res.json({
        source: 'ai',
        urgency,
        reply: parsed.reply ?? 'Stay calm and focus on moving toward a bright, staffed safe location.',
        steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 5) : [],
        recommendedAction,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : '';
      const isRateLimited = errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED');
      return res.status(isRateLimited ? 429 : 502).json({
        code: isRateLimited ? 'rate_limited' : 'ai_unavailable',
        error: isRateLimited
          ? 'Live AI guidance is temporarily busy.'
          : 'Live AI guidance is currently unavailable.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SafeHer server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start SafeHer server:', err);
  process.exit(1);
});
