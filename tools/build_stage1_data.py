"""Build Stage 1 data files from the downloaded official sources.

Usage: python -I tools/build_stage1_data.py <raw_sources_dir> <output_data_dir>

Station lists and Hindi names come from the Gazette (S.O. 3587(E)); they are
transcribed below because the Gazette is a scanned image. Timetables are
parsed directly from the MPMRCL PDFs. The fare matrix is transcribed from the
MPMRCL fare chart image. Nothing here is estimated or derived beyond parsing.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

VERIFIED_ON = "2026-11-29"

SRC = {
    "gazette": {
        "source_url": "https://mpvidhansabha.nic.in/house%20proceedings/16-2025-2/247.pdf",
        "source_title": "Gazette of India Extraordinary, Part II Sec 3(ii), S.O. 3587(E), MoHUA (MRTS-II) notification adding Bhopal metro alignment to Schedule of Metro Railways (Construction of Works) Act, 1978",
        "publisher": "Ministry of Housing and Urban Affairs, Government of India (copy hosted by MP Vidhan Sabha)",
        "publication_date": "2024-08-23",
        "verified_on": VERIFIED_ON,
    },
    "pib": {
        "source_url": "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2207030&lang=1&reg=3",
        "source_title": "Union Minister Shri Manohar Lal and CM Madhya Pradesh Dr Mohan Yadav inaugurates Bhopal Metro today (Release ID 2207030)",
        "publisher": "Press Information Bureau, Ministry of Housing & Urban Affairs",
        "publication_date": "2025-12-20",
        "verified_on": VERIFIED_ON,
    },
    "pmo": {
        "source_url": "https://www.pmindia.gov.in/en/news_updates/cabinet-approves-bhopal-metro-rail-project-comprising-two-corridors/",
        "source_title": "Cabinet approves Bhopal Metro Rail Project comprising two corridors",
        "publisher": "Prime Minister's Office, Government of India",
        "publication_date": "2018-10-03",
        "verified_on": VERIFIED_ON,
    },
    "eib": {
        "source_url": "https://www.eib.org/attachments/registers/204260112.pdf",
        "source_title": "Social Impact Assessment (SIA) and Resettlement Action Plan (RAP) for Bhopal Metro Rail Project - Final Report",
        "publisher": "Madhya Pradesh Metro Rail Corporation Ltd (hosted by European Investment Bank)",
        "publication_date": "2024-02-28",
        "verified_on": VERIFIED_ON,
    },
    "mpmrcl_map": {
        "source_url": "https://mpmetrorail.com/uploads/media/2024_04_30_BH_Aln_Map_Distances.jpg",
        "source_title": "Bhopal Metro Rail Project - Alignment (map with inter-station distances)",
        "publisher": "Madhya Pradesh Metro Rail Corporation Ltd",
        "publication_date": "2024-04-30",  # from file name; no date printed on image
        "verified_on": VERIFIED_ON,
    },
    "mpmrcl_tt_weekday": {
        "source_url": "https://www.mpmetrorail.com/uploads/media/1d7d04eac784ab2362968ca60186c8d8.pdf",
        "source_title": "Weekday Time-Table (Monday to Saturday)",
        "publisher": "Madhya Pradesh Metro Rail Corporation Ltd",
        "publication_date": "2026-11-13",  # PDF creation metadata; no date printed
        "verified_on": VERIFIED_ON,
    },
    "mpmrcl_tt_sunday": {
        "source_url": "https://www.mpmetrorail.com/uploads/media/Timetable_wef_150926_SundayH.pdf",
        "source_title": "Time Table For Bhopal Metro Operations : Sunday/Holidays",
        "publisher": "Madhya Pradesh Metro Rail Corporation Ltd",
        "publication_date": "2026-09-15",  # file name 'wef_150926' and PDF metadata
        "verified_on": VERIFIED_ON,
    },
    "mpmrcl_fares": {
        "source_url": "https://www.mpmetrorail.com/uploads/media/bhopal_metro_fare_matrix.pdf",
        "source_title": "Bhopal Metro Fare Matrix / भोपाल मेट्रो किराया तालिका",
        "publisher": "Madhya Pradesh Metro Rail Corporation Ltd",
        "publication_date": "2026-08-31",  # PDF creation metadata; no date printed
        "verified_on": VERIFIED_ON,
    },
    "mpmrcl_discounts": {
        "source_url": "https://www.mpmetrorail.com/uploads/media/promotional_and_discount_.pdf",
        "source_title": "Discount & Promotional Benefits",
        "publisher": "Madhya Pradesh Metro Rail Corporation Ltd",
        "publication_date": "2026-08-31",  # PDF creation metadata; no date printed
        "verified_on": VERIFIED_ON,
    },
    "osm": {
        "source_url": "https://www.openstreetmap.org/",
        "source_title": "OpenStreetMap nodes (railway=station, station=subway), Overpass API query",
        "publisher": "OpenStreetMap contributors (ODbL 1.0)",
        "publication_date": VERIFIED_ON,
        "verified_on": VERIFIED_ON,
    },
}


def src(key, page=None):
    s = dict(SRC[key])
    if page is not None:
        s["page"] = page
    return s


def field(value, confidence, source=None, note=None):
    f = {"value": value, "confidence": confidence, "source": source}
    if note:
        f["note"] = note
    return f


def unverified(note):
    return field(None, "UNVERIFIED", None, note)


# Gazette S.O. 3587(E): English table p.3, Hindi table p.2 (PDF page numbers).
# (id, English official name, Hindi official name)
ORANGE = [
    ("karond-chauraha", "Karond Chauraha", "करोंद चौराहा"),
    ("krishi-upaj-mandi", "Krishi Upaj Mandi", "कृषि उपज मंडी"),
    ("dig-bungalow", "DIG Bungalow", "डी आई जी बंगला"),
    ("sindhi-colony", "Sindhi Colony", "सिन्धी कॉलोनी"),
    ("nadra-bus-stand", "Nadra Bus Stand", "नादरा बस स्टैंड"),
    ("railway-station", "Railway Station", "रेलवे स्टेशन"),
    ("aishbagh", "Aishbagh", "ऐशबाग"),
    ("pul-bogda", "Pul Bogda", "पुल बोगदा"),
    ("subhash-nagar", "Subhash Nagar", "सुभाष नगर"),
    ("kendriya-vidyalaya", "Kendriya Vidyalaya", "केंद्रीय विद्यालय"),
    ("board-office-chauraha", "Board Office Chauraha", "बोर्ड ऑफिस चौराहा"),
    ("mp-nagar", "MP Nagar", "एम पी नगर"),
    ("rani-kamalapati-railway-station", "Rani Kamalapati Railway Station", "रानी कमलापति रेलवे स्टेशन"),
    ("drm-office", "DRM Office", "डी आर एम ऑफिस"),
    ("alkapuri", "Alkapuri", "अलकापुरी"),
    ("aiims", "AIIMS", "एम्स"),
]
BLUE = [
    ("bhadbhada-chauraha", "Bhadbhada Chauraha", "भदभदा चौराहा"),
    ("depot-chauraha", "Depot Chauraha", "डिपो चौराहा"),
    ("jawahar-chowk", "Jawahar Chowk", "जवाहर चौक"),
    ("roshanpura-chauraha", "Roshanpura Chauraha", "रोशनपुरा चौराहा"),
    ("kushabhau-thakre-hall", "Kushabhau Thakre Hall", "कुशाभाऊ ठाकरे हॉल"),
    ("parade-ground", "Parade Ground", "परेड ग्राउंड"),
    ("pul-bogda", "Pul Bogda", "पुल बोगदा"),
    ("prabhat-chauraha", "Prabhat Chauraha", "प्रभात चौराहा"),
    ("govindpura", "Govindpura", "गोविंदपुरा"),
    ("govindpura-industrial-area", "Govindpura Industrial Area", "गोविंदपुरा इंडस्ट्रियल एरिया"),
    ("jk-road", "JK Road", "जे के रोड"),
    ("indrapuri", "Indrapuri", "इंद्रपुरी"),
    ("piplani", "Piplani", "पिपलानी"),
    ("ratnagiri-tiraha", "Ratnagiri Tiraha", "रत्नागिरी तिराहा"),
]

# Operational stations: PIB 20 Dec 2025; codes from MPMRCL timetables.
OPERATIONAL_CODES = {
    "subhash-nagar": "SBNG",
    "kendriya-vidyalaya": "KVDY",
    "board-office-chauraha": "BOC",
    "mp-nagar": "MPNR",
    "rani-kamalapati-railway-station": "RKPS",
    "drm-office": "DRMO",
    "alkapuri": "ALKR",
    "aiims": "AMSB",
}
CODE_TO_ID = {v: k for k, v in OPERATIONAL_CODES.items()}

# Alternate spellings seen in official sources: (alias, source key, where)
ALIASES = {
    "railway-station": [("Bhopal Railway Station", "mpmrcl_map", None), ("Bhopal Railway Station", "eib", 19)],
    "rani-kamalapati-railway-station": [("Rani Kamlapati", "pib", None), ("Rani Kamalapati", "mpmrcl_fares", None),
                                        ("रानी कमलापति", "mpmrcl_fares", None)],
    "kendriya-vidyalaya": [("केन्द्रीय विद्यालय", "mpmrcl_fares", None)],
    "mp-nagar": [("एमपी नगर", "mpmrcl_fares", None)],
    "drm-office": [("डीआरएम ऑफिस", "mpmrcl_fares", None)],
    "karond-chauraha": [("Karond Circle", "pmo", None), ("Karond", "eib", 19)],
    "krishi-upaj-mandi": [("Krishi Mandi", "eib", 19)],
    "aishbagh": [("Aish Bag Crossing", "eib", 19)],
    "pul-bogda": [("Pool Bogda", "eib", 19)],
    "bhadbhada-chauraha": [("Bhadbhada Square", "eib", 19), ("Bhadbhada Square", "pmo", None)],
    "depot-chauraha": [("Depot Square", "eib", 19)],
    "roshanpura-chauraha": [("Roshanpura Square", "eib", 19)],
    "prabhat-chauraha": [("Prabhat Square", "eib", 19)],
    "govindpura-industrial-area": [("Govindpura Ind. Area", "eib", 19)],
    "jk-road": [("JK Roads", "eib", 19)],
    "ratnagiri-tiraha": [("RatnagiriTiraha", "pmo", None)],
}

UNDERGROUND = {"railway-station", "nadra-bus-stand"}  # EIB Table 1.2 p.19; MPMRCL map legend

# MPMRCL alignment map (30 Apr 2024), in Gazette sequence order, km.
DIST_ORANGE = [1.45, 1.19, 0.95, 1.85, 0.81, 1.51, 0.78, 0.68, 0.97, 0.93, 0.64, 0.77, 0.84, 0.79, 1.15]
DIST_BLUE = [1.31, 0.73, 1.08, 0.69, 0.75, 1.78, 1.14, 0.55, 0.62, 1.16, 0.82, 0.73, 0.68]

# MPMRCL fare chart, rows = from, cols = to, in this order.
FARE_ORDER = ["SBNG", "KVDY", "BOC", "MPNR", "RKPS", "DRMO", "ALKR", "AMSB"]
FARE_MATRIX = [
    [20, 20, 20, 30, 30, 30, 40, 40],
    [20, 20, 20, 20, 30, 30, 30, 40],
    [20, 20, 20, 20, 20, 30, 30, 30],
    [30, 20, 20, 20, 20, 20, 30, 30],
    [30, 30, 20, 20, 20, 20, 20, 30],
    [30, 30, 30, 30, 20, 20, 20, 20],
    [40, 30, 30, 30, 20, 20, 20, 20],
    [40, 40, 30, 30, 30, 20, 20, 20],
]


def build_stations():
    stations = {}
    for line_id, seq in (("orange", ORANGE), ("blue", BLUE)):
        for i, (sid, en, hi) in enumerate(seq, start=1):
            st = stations.setdefault(sid, {
                "id": sid,
                "name_en": field(en, "VERIFIED", src("gazette", 3)),
                "name_hi": field(hi, "VERIFIED", src("gazette", 2)),
                "lines": [],
            })
            st["lines"].append({"line": line_id, "sequence": i, "confidence": "VERIFIED",
                                "source": src("gazette", 3)})

    for sid, st in stations.items():
        st["aliases"] = [{"name": a, "source": src(k, p)} for a, k, p in ALIASES.get(sid, [])]
        code = OPERATIONAL_CODES.get(sid)
        st["code"] = (field(code, "VERIFIED", src("mpmrcl_tt_sunday", 1)) if code
                      else unverified("No official station code published for non-operational stations."))
        if sid in UNDERGROUND:
            st["structure"] = field("UNDERGROUND", "VERIFIED", src("eib", 19))
        elif sid in OPERATIONAL_CODES:
            st["structure"] = field("ELEVATED", "VERIFIED", src("pib"))
        else:
            st["structure"] = field("ELEVATED", "VERIFIED", src("eib", "18-19"))
        history = [{"status": "APPROVED", "effective_date": "2024-08-22",
                    "source": src("gazette", 3), "confidence": "VERIFIED",
                    "note": "Alignment notified under Metro Railways (Construction of Works) Act. Project approved by Union Cabinet 2018-10-03 (PMO)."}]
        if code:
            history.append({"status": "OPERATIONAL", "effective_date": "2025-12-20",
                            "source": src("pib"), "confidence": "VERIFIED",
                            "note": "Orange Line Priority Corridor inaugurated. Station appears in current MPMRCL weekday and Sunday timetables."})
        st["status_history"] = history
        st["status"] = history[-1]["status"]
        st["interchange"] = None
    stations["pul-bogda"]["interchange"] = {
        "lines": ["orange", "blue"],
        "planned": field(True, "VERIFIED", src("mpmrcl_map"), "Map note: 'Pul Bogda is an Interchange Station.'"),
        "transfer_operational": field(False, "VERIFIED", src("pib"),
                                      "Station is not in the operational section (PIB 20 Dec 2025). Physical transfer not built/verified; no transfer edge."),
    }
    return list(stations.values())


def build_lines():
    def segs(seq, dists):
        return [{"from": seq[i][0], "to": seq[i + 1][0], "distance_km": dists[i],
                 "confidence": "VERIFIED", "source": src("mpmrcl_map")} for i in range(len(seq) - 1)]
    return [
        {"id": "orange", "name_en": field("Orange Line", "VERIFIED", src("gazette", 3)),
         "name_hi": field("ऑरेंज लाइन", "VERIFIED", src("gazette", 2)),
         "termini": ["karond-chauraha", "aiims"],
         "length_km": field(16.74, "VERIFIED", src("mpmrcl_map"), "Same value in PIB 20 Dec 2025. See conflicts."),
         "segments": segs(ORANGE, DIST_ORANGE)},
        {"id": "blue", "name_en": field("Blue Line", "VERIFIED", src("gazette", 3)),
         "name_hi": field("ब्लू लाइन", "VERIFIED", src("gazette", 2)),
         "termini": ["bhadbhada-chauraha", "ratnagiri-tiraha"],
         "length_km": field(14.16, "VERIFIED", src("mpmrcl_map"), "Same value in PIB 20 Dec 2025. See conflicts."),
         "segments": segs(BLUE, DIST_BLUE)},
    ]


TIME = re.compile(r"\d{1,2}:\d{2}:\d{2}")


def pdftext(path):
    return subprocess.run(["pdftotext", "-layout", str(path), "-"], capture_output=True, text=True, check=True).stdout


def check_trip(times, label):
    secs = [int(h) * 3600 + int(m) * 60 + int(s) for h, m, s in (t.split(":") for t in times)]
    assert len(times) == 8 and all(a < b for a, b in zip(secs, secs[1:])), f"bad trip {label}: {times}"


def parse_weekday(path):
    up, dn = [], []
    for line in pdftext(path).splitlines():
        for m in re.finditer(r"(ID-\d)((?:\s+\d{1,2}:\d{2}:\d{2}){8})", line):
            times = TIME.findall(m.group(2))
            check_trip(times, m.group(1))
            (dn if m.start() > 60 else up).append({"train": m.group(1), "times": times})
    return up, dn


def parse_sunday(path):
    up, dn_a, dn_b = [], [], []
    section = None
    for line in pdftext(path).splitlines():
        if "Subhash Nagar to AIIMS" in line:
            section = "up"; continue
        if "AIIMS Bhopal to Subhash Nagar" in line:
            section = "dn"; continue
        ms = list(TIME.finditer(line))
        if not ms:
            continue
        if section == "up":
            times = [m.group() for m in ms]
            check_trip(times, "sunday-up")
            up.append({"times": times})
        elif section == "dn":
            # Columns: AMSB, ALKR at left; DRMO..BOC in middle block; KVDY, SBNG at right.
            left = [m.group() for m in ms if m.start() < 25]
            mid = [m.group() for m in ms if 25 <= m.start() < 75]
            right = [m.group() for m in ms if m.start() >= 75]
            if left:
                assert len(left) == 2 and len(right) == 2, line
                dn_a.append(left + right)
            if mid:
                assert len(mid) == 4, line
                dn_b.append(mid)
    assert len(dn_a) == len(dn_b), (len(dn_a), len(dn_b))
    dn = []
    for a, b in zip(dn_a, dn_b):
        times = [a[0], a[1], *b, a[2], a[3]]
        check_trip(times, "sunday-dn")
        dn.append({"times": times})
    return up, dn


def build_timetable(raw):
    up_order = FARE_ORDER
    dn_order = list(reversed(FARE_ORDER))
    wu, wd = parse_weekday(raw / "tt_weekday.pdf")
    su, sd = parse_sunday(raw / "tt_sunday.pdf")

    def trips(rows, order):
        return [{"train": r.get("train"), "stops": [{"station": CODE_TO_ID[c], "code": c, "scheduled": t}
                                                     for c, t in zip(order, r["times"])]} for r in rows]
    return {
        "status": "PUBLISHED",
        "label": "All times are scheduled times, not live.",
        "confidence": "VERIFIED",
        "services": [
            {"id": "weekday", "days_en": "Monday to Saturday", "source": src("mpmrcl_tt_weekday", 1),
             "header_note": "Header: 'from 12:00 Hrs to 19:20 Hrs with 3 Trains (Dwell-30 Seconds, Headway - 40/30/20 Minutes)'. Last scheduled departures in table: 19:00 (towards AIIMS), 19:30 (towards Subhash Nagar).",
             "directions": [
                 {"towards": "aiims", "trips": trips(wu, up_order)},
                 {"towards": "subhash-nagar", "trips": trips(wd, dn_order)}]},
            {"id": "sunday_holiday", "days_en": "Sunday / Holidays", "effective_from": "2026-09-15",
             "source": src("mpmrcl_tt_sunday", 1),
             "directions": [
                 {"towards": "aiims", "trips": trips(su, up_order)},
                 {"towards": "subhash-nagar", "trips": trips(sd, dn_order)}]},
        ],
    }


def build_fares():
    entries = []
    for i, f in enumerate(FARE_ORDER):
        for j, t in enumerate(FARE_ORDER):
            entries.append({"from": CODE_TO_ID[f], "to": CODE_TO_ID[t], "fare_inr": FARE_MATRIX[i][j]})
    asym = [(FARE_ORDER[i], FARE_ORDER[j], FARE_MATRIX[i][j], FARE_MATRIX[j][i])
            for i in range(8) for j in range(i + 1, 8) if FARE_MATRIX[i][j] != FARE_MATRIX[j][i]]
    return {
        "status": "PUBLISHED",
        "confidence": "VERIFIED",
        "source": src("mpmrcl_fares", 1),
        "applies_to": "All passengers (chart note).",
        "currency": "INR",
        "matrix": entries,
        "known_issues": [
            {"type": "ASYMMETRIC_FARE", "from": CODE_TO_ID[a], "to": CODE_TO_ID[b], "fare_ab": x, "fare_ba": y,
             "note": "Published chart is not symmetric for this pair. Show the value for the direction travelled and flag; confirm with MPMRCL."}
            for a, b, x, y in asym],
        "discounts": {
            "source": src("mpmrcl_discounts", 1),
            "confidence": "VERIFIED",
            "return_journey_ticket_pct": 5,
            "group_ticket_pct": 10,
            "wallet_recharge_benefit": [
                {"min_inr": 1, "max_inr": 199, "benefit_pct": 0},
                {"min_inr": 200, "max_inr": 499, "benefit_pct": 8},
                {"min_inr": 500, "max_inr": 999, "benefit_pct": 10},
                {"min_inr": 1000, "max_inr": 1499, "benefit_pct": 12},
                {"min_inr": 1500, "max_inr": 2000, "benefit_pct": 15},
            ],
            "note": "Group size definition and terms not published in this document.",
        },
    }


def build_geojson(raw):
    osm = json.loads((raw / "osm_stations.json").read_text(encoding="utf-8"))
    by_name = {}
    for e in osm["elements"]:
        if e["tags"].get("station") == "subway":
            by_name[e["tags"]["name"]] = e
    features = []
    for seq in (ORANGE, BLUE):
        for sid, en, _ in seq:
            if any(f["properties"]["station_id"] == sid for f in features):
                continue
            e = by_name.get(en) if sid in OPERATIONAL_CODES else None
            if e:
                s = src("osm")
                s["source_url"] = f"https://www.openstreetmap.org/node/{e['id']}"
                features.append({"type": "Feature",
                                 "geometry": {"type": "Point", "coordinates": [e["lon"], e["lat"]]},
                                 "properties": {"station_id": sid, "confidence": "PROVISIONAL", "source": s,
                                                "entrances": None, "attribution": "© OpenStreetMap contributors"}})
            else:
                features.append({"type": "Feature", "geometry": None,
                                 "properties": {"station_id": sid, "confidence": "UNVERIFIED", "source": None,
                                                "entrances": None,
                                                "note": "No official coordinates found; not mapped in OpenStreetMap as of verified_on."}})
    return {"type": "FeatureCollection",
            "metadata": {"verified_on": VERIFIED_ON,
                         "note": "No official (MPMRCL/Gazette) coordinates were found. All coordinates are PROVISIONAL from OSM (ODbL). Points only; no alignment geometry."},
            "features": features}


def main():
    raw, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    stations = build_stations()
    assert len(stations) == 29
    meta = {"dataset_version": "1.0.0-stage1", "verified_on": VERIFIED_ON}

    def dump(name, obj):
        (out / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    dump("stations.json", {**meta, "stations": stations, "lines": build_lines()})
    dump("timetable.json", {**meta, **build_timetable(raw)})
    dump("fares.json", {**meta, **build_fares()})
    dump("coordinates.geojson", build_geojson(raw))
    print("ok")


if __name__ == "__main__":
    main()
