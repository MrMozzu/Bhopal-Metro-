# Stage 1 Verification Report: Bhopal Metro

Verified on: 2026-11-29. Data files: `data/stations.json`, `data/coordinates.geojson`, `data/timetable.json`, `data/fares.json`. Generator: `tools/build_stage1_data.py`. Raw source copies: `_sources_raw/`.

## Source access

All 7 registry sources loaded. Four failed in the web fetch tool (PIB 403, PMO 403, Gazette TLS error, EIB too large) but downloaded fine directly. **Blocked sources: none.**

Substitution: the homepage route-map link (`..._Distances1.jpg`) returns 404. I used `..._Distances.jpg`, linked from the MPMRCL project page.

## Verified

| Item | Value | Source |
|---|---|---|
| Station sequence | Orange 16, Blue 14, **29 unique** (Pul Bogda on both). Seed list matches exactly. | Gazette S.O. 3587(E) p.3 |
| Hindi names | All 29 | Gazette p.2 |
| Operational stations | **8**: Subhash Nagar, Kendriya Vidyalaya, Board Office Chauraha, MP Nagar, Rani Kamalapati Railway Station, DRM Office, Alkapuri, AIIMS. Since 2025-12-20. | PIB 2207030; corroborated by both current MPMRCL timetables |
| Other 21 stations | APPROVED (alignment notified 2024-08-22). **Not operational.** | Gazette |
| Station codes | 8 operational stations only (SBNG, KVDY, BOC, MPNR, RKPS, DRMO, ALKR, AMSB) | MPMRCL timetables |
| Structure | Railway Station and Nadra Bus Stand are underground; all others elevated | EIB pp.18-19, MPMRCL map, PIB |
| Inter-station distances | All 28 segments | MPMRCL alignment map (2024-04-30) |
| Timetable | Weekday: 14 trips each way, 12:00–19:52. Sunday/holiday: 33 trips each way, 11:30–20:52. Scheduled only. | MPMRCL PDFs |
| Fares | 8×8 matrix, ₹20/₹30/₹40; discounts (return ticket 5%, group 10%, wallet 0–15%) | MPMRCL fare chart and discount sheet |

## Seed-data discrepancies

1. **"Bhopal Railway Station"**: the Gazette name is **"Railway Station"** (रेलवे स्टेशन). I kept the Gazette name as official. "Bhopal Railway Station" (MPMRCL map, EIB) is stored as an alias.
2. **Pul Bogda interchange**: it is *planned* (MPMRCL map note) but **not operational**. Neither line serves it yet, so there is no transfer edge.

## Conflicts (both values stored or noted; governing source in bold)

| Field | Values | Governs |
|---|---|---|
| Station count | Gazette: 29 unique / 30 line memberships. PMO 2018 and EIB: 16+14=30 memberships. MPMRCL project page: "28 stations". | **Gazette** (alignment authority). MPMRCL gives no explanation for 28. Only MPMRCL can resolve it. |
| Line lengths | PMO 2018: 14.99 + 12.88 km. EIB 2024: 16.564 + 14.146 km (its text also says 14.164). MPMRCL map and PIB: 16.74 + 14.16 km. | **MPMRCL map / PIB** (newest). PIB's total "30.8 km" ≠ 16.74+14.16 = 30.90, which is internally inconsistent. |
| Priority corridor length | PIB: "approximately 7 km". MPMRCL: "about 7.2 km". Sum of station-to-station distances: 6.09 km. | Display **MPMRCL 7.2 km** as "about"; the gap is likely track beyond the terminal stations (unverified). |
| Inter-station distances | EIB chainages differ from the MPMRCL map. Example: Jawahar Chowk→Roshanpura is 0.707 km in EIB, 1.08 km on the map; Roshanpura→next is 1.075 vs 0.69, which looks swapped. | **MPMRCL map** (newer, and totals match PIB). EIB chainages are not used. |
| Station names in EIB | EIB uses older names: "Habib Ganj Naka", "DB City Mall", "Minto Hall" at the positions of DRM Office, Board Office Chauraha, Kushabhau Thakre Hall. | **Gazette**. These are *not* stored as aliases because no source confirms the renaming. |
| Weekday timetable header | Header says service until 19:20 with 40/30/20 min headway. The table's last departures are 19:00 / 19:30, and the file name says "15min". | **Table rows** (the actual times). Header text is stored as a note. |
| Fare MP Nagar ↔ DRM Office | MP Nagar→DRM Office ₹20, DRM Office→MP Nagar ₹30. Every other pair is symmetric. | **Published chart as-is**, flagged in `fares.json` `known_issues`. |
| Rani Kamalapati spelling | Gazette "Rani Kamalapati Railway Station"; PIB "Rani Kamlapati"; fare chart "Rani Kamalapati" | **Gazette**; others stored as aliases |

## Data-quality warnings

- **The fare chart and discount sheet are AI-generated images.** Their PDF metadata titles are "ChatGPT Image Aug 31, 2026". They are still published by the operator, so they count as official, but AI images can garble numbers. The ₹20/₹30 asymmetry may be one example. Recommend calling MPMRCL (0755-2475608) to confirm before the demo.
- The discount sheet shows helpline 0755-2850000 and website mpmrcl.mp.gov.in. The homepage shows 0755-2475608 and mpmetrorail.com. Not used in the app yet.
- None of the MPMRCL timetable or fare PDFs have a printed date. Dates come from file names or PDF metadata, and I noted that on each record.
- The map distances were read from an image. I zoomed in on the dense labels (Pul Bogda, Blue West, Nadra) to confirm them. A second person should spot-check them.

## Missing / unverified

- **Coordinates:** no official coordinates exist in any source. 8 operational stations have PROVISIONAL coordinates from OSM. The other 21 are null.
- **Entrances/exits:** none published. All null.
- **Per-station construction progress:** MPMRCL only says the project "is an under construction MRTS". It gives no per-station detail, so the 21 stations stay APPROVED.
- **Group ticket size and terms:** not published.
- **Notices:** MPMRCL shows no dated Bhopal notices. The notices screen will show the "Not officially published yet" state.

## Decisions I need from you

1. **Status for the 21 non-operational stations:** keep **APPROVED** (strictly verified per station), or use **UNDER_CONSTRUCTION** based on MPMRCL's project-level statement? My recommendation is APPROVED, with a UI label "Not yet operational".
2. **The AI-generated fare chart:** show fares in the demo with a "Confirm with MPMRCL" note, or hide them until someone confirms by phone? My recommendation is to show them with the note.
3. **Hackathon time budget and team size** (still `[FILL IN]` in your brief). I need these to plan Stage 2–3 scope.
