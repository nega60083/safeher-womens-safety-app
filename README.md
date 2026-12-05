# SafeHer — Your Journey. Your Safety. Your Confidence.

A mobile-first women's safety companion web application built with React, TypeScript, Tailwind CSS v4, Motion, Express, and the `@google/genai` SDK.

## Features

1. **Home**: Dark navy, purple, and pink interface featuring an animated South Asian girl mascot (Aria) with interactive expressions (`waving`, `walking`, `happy`, `concerned`), live browser GPS card, `Emergency Call 112` dialler shortcut, and a glowing pulsing SOS trigger.
2. **Smart SOS**: One-tap emergency activation with 3-second cancelable arming countdown, real browser GPS coordinates & reverse-geocoded street address (`/api/reverse-geocode`), `View on Map` Google Maps link, `Emergency Call 112` (`tel:112`), Silent SOS demo mode, Web Audio API emergency siren synthesizer, and a 30-second acknowledgement countdown with simulated trusted-contact escalation.
3. **Smart Check-In**: Start a timed journey with destination, transport mode, arrival countdown presets (including a 15-second demo timer), live GPS start snapshot, live `I'm Safe` confirmation, and missed check-in alert demonstration.
4. **SafeZone**: Interactive Google Map (`@vis.gl/react-google-maps`) and verified nearby places directory powered by Google Places API (New) (`/api/nearby-places`), showing real police stations, hospitals, pharmacies, and public safe places near the user's current GPS location with verified addresses, phone numbers, opening hours, walking distance/duration when provided, `Refresh Nearby Places`, and Google Maps Navigation links.
5. **Guardian Circle**: Add, remove, and manage trusted contacts locally in `localStorage`, with simulated alert ping and acknowledgement status controls.
6. **AI Safety Assistant**: Situation-based safety guidance powered server-side by Gemini (`gemini-4-hydrogen`) via `/api/assistant`.
7. **Profile**: Local profile editor, emergency medical card, privacy/SOS preferences, and browser geolocation permission management.

## Prototype Simulation Disclosure

- **Real Device & API Features**: Browser GPS coordinates (when explicitly permitted by the user), street address lookup via `/api/reverse-geocode`, verified nearby SafeZone places via Google Places API (New) (`/api/nearby-places`), Google Maps navigation links, and `Emergency Call 112` (`tel:112`) device dialler links operate on real device/API capabilities.
- **Simulated Features**: All Guardian Circle SMS dispatches, automated escalations, and push notifications in SafeHer are **interactive local simulations** for demonstration purposes. They do not transmit real messages to carriers or notify contacts automatically.
- **No Fake Locations**: SafeZone displays only live places returned by Google Places API (New) or prompts clearly if GPS permission or API key configuration is unavailable.

## Local Development

```bash
npm install
cp .env.example .env
# Set GEMINI_API_KEY and GOOGLE_MAPS_API_KEY / VITE_GOOGLE_MAPS_API_KEY in .env
npm run dev
```

## Production Build

```bash
npm run build
npm start
```
