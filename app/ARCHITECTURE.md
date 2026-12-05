# Architecture

Expo SDK 58 (managed) · Expo Router · TypeScript · Zustand · Zod · i18next (en/hi). Runs in Expo Go, fully offline. No backend.

## Folder layout

```
app/
  src/app/                  routes (Expo Router)
    (tabs)/                 Home · Map · Stations · Journey · More
    station/[id].tsx        station detail
    timetable.tsx fares.tsx notices.tsx geo-map.tsx about.tsx
  src/components/           ui.tsx (Text, badges, SourceInfo…), StationPicker, SchematicMap
  src/domain/               pure TypeScript, no UI imports
    schemas.ts              Zod schemas (source fields + confidence rules)
    data.ts                 parses bundled JSON once at startup
    network.ts              builds the planner graph from validated data
    planner.ts              journey planner
    schedule.ts             timetable / fare lookups
    search.ts               English, Hindi, code and alias search
    __tests__/              planner + data validation (Jest)
  src/data/                 bundled copy of ../data (run `npm run sync-data`)
  src/i18n/                 en.ts, hi.ts
  src/state/store.ts        language (persisted), selected from/to
```

## Data flow

`tools/build_stage1_data.py` → `../data/*.json` (the source of truth, with every value cited) → `npm run sync-data` → `src/data/` → Zod parse in `domain/data.ts` → screens.

`npm run validate` runs the data tests. EAS runs it after install (`eas-build-post-install`), so a missing source field, an unknown status, or broken cross-references **fail the build**.

## Routing graph (planner)

- Node = (station, line). Edge = adjacent stations on a line, both OPERATIONAL. Cost = 1 stop.
- A line change happens only at a station whose `interchange.transfer_operational` is `true` **and** VERIFIED. Stations are never linked by name.
- Fewest stops first, then fewest changes. Unit weights (BFS-equivalent). No Dijkstra, because there are no verified travel-time weights.
- If no route exists, a second search allowing unverified transfers runs **only** to explain why ("interchange at Pul Bogda not operational"). It never returns that path as a route.
- Distance is shown only when every segment is VERIFIED. Time is the *scheduled* range from the timetable. The fare comes from the published chart, with a "confirm" note.

## UI rules enforced in code

- Status is shown by colour **and** shape: an open station is a solid line with a filled ring; a station not yet open is a dashed line with a hollow dashed ring; the planned interchange is a dashed square.
- Every data screen ends with `SourceInfo` (publisher, title, date, link, last verified).
- The schematic map is labelled as not to scale and not the alignment. The geographic map shows OSM points only (Provisional badge, ODbL attribution), with no lines.

## Map gestures and tracking

- `components/ZoomPanView.tsx` uses Gesture Handler v3 hooks and Reanimated: pinch (zooms around the fingers), pan, double-tap zoom, and tap. A tap is converted back to map coordinates and matched with `hitTest`, so station taps work at any zoom level.
- **Scheduled trains:** `domain/schedule.ts → scheduledTrainPositions` interpolates between published stop times. The map labels these "scheduled, not live".
- **Nearest station / trip progress:** `hooks/useLocation.ts` uses foreground GPS, started only by the user. `domain/geo.ts` snaps your position to the nearest station that has coordinates (PROVISIONAL OSM points), never to one without. Trip alerts vibrate when the next stop is your destination. They only work while the app is open, because background location needs a custom build.
