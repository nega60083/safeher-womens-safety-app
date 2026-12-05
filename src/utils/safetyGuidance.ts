import { SafeZonePlace } from '../types/safety';

export interface BuiltInGuidanceResponse {
  urgency: 'calm' | 'caution' | 'urgent';
  reply: string;
  steps: string[];
  recommendedAction: 'none' | 'sos' | 'checkin' | 'safezone' | 'guardians';
  includeSafeZones: boolean;
}

export function formatPlaceDistance(distanceMeters: number | null): string | null {
  if (distanceMeters === null || !Number.isFinite(distanceMeters)) return null;
  if (distanceMeters < 1000) return `${Math.round(distanceMeters)} m`;
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function buildBuiltInSafetyGuidance(
  query: string,
  options: {
    hasRealGps: boolean;
    nearbyPlaces: SafeZonePlace[];
    guardianCount: number;
  }
): BuiltInGuidanceResponse {
  const q = query.toLowerCase();
  const topPlaces = options.nearbyPlaces.slice(0, 3);
  const nearestPlace = topPlaces[0] ?? null;
  const nearestDist = nearestPlace ? formatPlaceDistance(nearestPlace.distanceMeters) : null;
  const nearestSuffix = nearestPlace
    ? ` Your closest listed SafeZone is ${nearestPlace.name}${nearestDist ? ` (${nearestDist} away)` : ''}.`
    : '';

  // 1. Being followed
  if (
    /\b(follow|following|followed|stalk|chasing|behind me|trailing)\b/.test(q)
  ) {
    return {
      urgency: 'urgent',
      reply:
        'Stay calm and do not head straight home. Move right away into a bright, staffed public place where other people are present, and keep your phone in hand.' +
        nearestSuffix,
      steps: [
        'Cross the street or change direction safely to confirm if the person is matching your path.',
        nearestPlace
          ? `Head toward ${nearestPlace.name}${nearestPlace.address ? ` (${nearestPlace.address})` : ''} or the nearest open shop, hotel lobby, or staffed transit counter.`
          : 'Enter the nearest open shop, pharmacy, café, hotel lobby, or staffed station—avoid empty alleys or unlit shortcuts.',
        'Call a trusted friend or Primary Guardian on speaker, or tap Activate Smart SOS below to start your 30-second Guardian escalation.',
        'Tell staff or security clearly: "I think someone is following me—please let me stay inside until I am safe."',
      ],
      recommendedAction: 'sos',
      includeSafeZones: true,
    };
  }

  // 2. Stranded at night
  if (
    /\b(stranded|stuck|late|midnight|night|dark|missed last|no cab|no bus|battery)\b/.test(
      q
    )
  ) {
    return {
      urgency: 'caution',
      reply:
        'Focus on staying indoors or in a brightly lit, staffed location while arranging safe transport. Avoid waiting alone on dark curbs or secluded stops.' +
        nearestSuffix,
      steps: [
        nearestPlace
          ? `Move inside or near ${nearestPlace.name}${nearestDist ? ` (${nearestDist})` : ''} or another open 24-hour hospital, pharmacy, or lit storefront.`
          : 'Wait inside a brightly lit, staffed building (24-hour pharmacy, hospital lobby, hotel, or transit kiosk) rather than outside on an empty street.',
        'Share your live GPS location with your Primary or Secondary Guardian and start a Smart Check-In before boarding any ride.',
        'Verify the vehicle plate, driver name, and child-lock before getting into a cab, and sit in the back seat behind the passenger side.',
        'Conserve phone battery by lowering screen brightness and closing unused apps until you reach home.',
      ],
      recommendedAction: 'safezone',
      includeSafeZones: true,
    };
  }

  // 3. Unfamiliar area / lost / needing help nearby
  if (
    /\b(unfamiliar|lost|unknown area|new city|safe place|police|hospital|pharmacy|shelter|where can i go|nearby)\b/.test(
      q
    )
  ) {
    return {
      urgency: 'caution',
      reply:
        options.hasRealGps && topPlaces.length > 0
          ? `You are not alone—I checked your current SafeZone listings and found ${topPlaces.length} nearby public safety locations. Head toward the closest staffed spot and let a guardian know your route.`
          : 'Stay on busy, well-lit main roads and avoid checking your phone while standing in isolated spots. Use SafeZone Map with location access to find nearby staffed help.',
      steps: [
        nearestPlace
          ? `Navigate toward ${nearestPlace.name} (${nearestPlace.primaryTypeLabel || nearestPlace.category}${nearestDist ? ` · ${nearestDist}` : ''}).`
          : 'Step inside a bright pharmacy, clinic, café, or transit booth before checking directions on your phone.',
        'Walk purposefully facing oncoming traffic so nobody can pull up silently behind you.',
        'Start a Smart Check-In with your destination and expected arrival time so your Primary & Secondary Guardians are alerted if you miss check-in.',
        'If anyone makes you feel pressured or unsafe, tap Activate Smart SOS immediately.',
      ],
      recommendedAction: 'safezone',
      includeSafeZones: true,
    };
  }

  // 4. Feeling unsafe while travelling / rideshare / transit
  if (
    /\b(travel|travelling|traveling|commute|uber|ola|cab|taxi|rideshare|driver|route|bus|train|metro|auto|alone)\b/.test(
      q
    )
  ) {
    return {
      urgency: 'caution',
      reply:
        'Trust your instincts right away—if a trip or fellow passenger feels off, you never need to stay silent out of politeness. Move near people or exit safely at the next lit stop.' +
        nearestSuffix,
      steps: [
        'If in a cab taking an unexpected route, stay calm, keep your seat belt on, and ask clearly: "Please stop at the lit storefront ahead—my plans changed."',
        'Call your Primary Guardian aloud so the driver hears someone knows your exact street and vehicle details.',
        'Start Smart Check-In for your remaining journey, or open SafeZone Map to spot nearby hospitals, police stations, and public places along the road.',
        'If the driver refuses to stop or you feel immediate danger, tap Activate Smart SOS and prepare to exit safely when the vehicle slows.',
      ],
      recommendedAction: 'checkin',
      includeSafeZones: true,
    };
  }

  // 5. Immediate emergency / danger / panic
  if (
    /\b(danger|emergency|help me|scared|threat|attack|grab|cornered|unsafe right now|sos)\b/.test(
      q
    )
  ) {
    return {
      urgency: 'urgent',
      reply:
        'Your safety comes first right now. Move quickly toward light, noise, and other people, and activate Smart SOS if you need immediate Guardian escalation. Note that SafeHer does not contact emergency services automatically—call local authorities directly if safe to do so.',
      steps: [
        'Tap Activate Smart SOS below to begin the 30-second countdown to your Primary and Secondary Guardians.',
        nearestPlace
          ? `Move immediately toward ${nearestPlace.name}${nearestDist ? ` (${nearestDist})` : ''} or the nearest bright, crowded doorway.`
          : 'Move immediately toward the nearest lit, occupied building or call out clearly to draw attention ("Call the police!").',
        'Keep obstacles (parked cars, counters, doors) between you and anyone threatening you.',
        'Contact local emergency authorities directly from your phone dialler once you reach a safer spot or if hands-free calling is safe.',
      ],
      recommendedAction: 'sos',
      includeSafeZones: true,
    };
  }

  // 6. General solo travel / personal safety tips
  return {
    urgency: 'calm',
    reply:
      `Here is calm, practical guidance for staying safer while travelling alone.${
        options.guardianCount === 0
          ? ' Tip: add a Primary and Secondary Guardian in Guardian Circle so Smart SOS is ready anytime.'
          : ''
      }` + nearestSuffix,
    steps: [
      'Before heading out, start a Smart Check-In with your destination and arrival time so Guardians are alerted if you miss check-in.',
      'Keep one ear free when walking—avoid noise-cancelling audio in both ears so you notice approaching footsteps or vehicles.',
      'Know the closest staffed SafeZones (police stations, 24h hospitals, pharmacies, transit stations) along your route.',
      'Trust early discomfort signals: step inside a bright public venue, call a guardian, or tap Activate Smart SOS whenever needed.',
    ],
    recommendedAction: options.hasRealGps ? 'safezone' : 'checkin',
    includeSafeZones: options.hasRealGps && topPlaces.length > 0,
  };
}
