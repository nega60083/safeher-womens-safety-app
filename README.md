# SafeHer — Your Journey. Your Safety. Your Confidence.

A mobile-first women's safety companion web application built with React, TypeScript, Tailwind CSS v4, Motion, Express, and the `@google/genai` SDK.

## Features

1. **Home**: Dark navy, purple, and pink interface featuring an animated South Asian girl mascot (Aria) with interactive expressions (`waving`, `walking`, `happy`, `concerned`), personalized welcome, and a glowing pulsing SOS trigger.
2. **Smart SOS**: One-tap emergency activation with 3-second cancelable arming countdown, live browser GPS or graceful sample fallback coordinates, Silent SOS demo mode, Web Audio API emergency siren synthesizer, and a 30-second acknowledgement countdown with simulated trusted-contact escalation.
3. **Smart Check-In**: Start a timed journey with destination, transport mode, arrival countdown presets (including a 15-second demo timer), live `I'm Safe` confirmation, and missed check-in alert simulation.
4. **SafeZone**: Stylized interactive map interface displaying clearly labelled sample Police Stations, 24/7 Hospitals, Pharmacies, and Safe Havens with category filters, zoom controls, and walking ETAs.
5. **Guardian Circle**: Add, remove, and manage trusted contacts locally in `localStorage`, with simulated alert ping and acknowledgement status controls.
6. **AI Safety Assistant**: Situation-based safety guidance powered server-side by Gemini (`gemini-4-hydrogen`) via `/api/assistant`.
7. **Profile**: Local profile editor, emergency medical card, privacy/SOS preferences, and browser geolocation permission management.

## Prototype Simulation Disclosure

- All SMS dispatches, calls, push notifications, and emergency escalations in SafeHer are **interactive local simulations** for demonstration purposes. They do not transmit real messages to carriers or contact real emergency services.
- SafeZone map locations are **clearly labelled sample locations** unless integrated with a live mapping/places provider.

## Local Development

```bash
npm install
cp .env.example .env
# Set GEMINI_API_KEY in .env to enable the AI Safety Assistant endpoint
npm run dev
```

## Production Build

```bash
npm run build
npm start
```
