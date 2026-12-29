# Project memory

## Product intent & audience

- Single-page live aircraft tracking app: UK ACC sector map (inline SVG) with a tracked-aircraft pin fed by a proxied raw ADS-B feed (type, description, category, callsign, registration pass through untouched).
- Audience: aviation enthusiasts wanting FlightRadar24/ADS-B-style visualisation.

## Brand personality & voice

- N/A so far.

## Visual design & UX direction

- Map pin: icon changes by aircraft category, mimicking FR24/ADSB Exchange:
  - Helicopter: green rotor shape (police/air-ambulance callsigns, EC/AW/R44 types, ADS-B helicopter category)
  - Hot air balloon: orange balloon + basket
  - Glider: long thin white sailplane wing
  - Fighter jet: amber swept jet (Typhoon, F-15/16/35, Tornado)
  - Military cargo/tanker: amber four-engine transport (C-130, A400M, Voyager, RAF/Ascot callsigns)
  - Light aircraft: small single-prop shape (Cessna, Piper, Cirrus)
  - Default: blue airliner jet
- Classifier runs on each position update using type code, description, transponder category, and callsign.
- Pulsing halo + label ring colour match the icon; label shows callsign + category tag (e.g. "RRR491 • MIL", "G-CGPI • HELI").

## Decisions, constraints & rationale

- Classifier is client-side on proxied ADS-B fields; proxy intentionally passes raw feed through untouched.

## Open questions & assumptions

- Live tracking couldn't be visually tested (needs real ADS-B data); unverified: EasyJet-style callsign → airliner, RAF/RRR callsign → military icons.