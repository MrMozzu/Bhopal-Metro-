# Demo script (3 minutes)

Before going on stage: payment server running (`cd payment-server && npm start`), phone charged, Expo Go open, app already loaded once (it then works offline), language set to English, location permission allowed.

| Time | Screen | Do | Say |
|---|---|---|---|
| 0:00 | Home | Point at status card | "Bhopal Metro: 29 stations planned, 8 open today. Every number here comes from an official document, with the source shown at the bottom." |
| 0:20 | Header | Tap **हिन्दी** | "Full Hindi, including the Gazette's official Hindi station names." Tap back to English. |
| 0:35 | Map | Pinch, drag, double-tap | "A metro diagram you can pinch and drag. Solid line means open; dashed means approved but not open yet. We use shape as well as colour, for colour-blind users." |
| 0:55 | Map | Point at the train markers | "These are where trains *should* be by the official timetable. We label them 'scheduled, not live', because Bhopal Metro publishes no live feed and we won't fake one." |
| 1:15 | Map | Tap Pul Bogda | "The planned interchange. The Gazette notifies it, but it isn't built, so our planner refuses to route through it." |
| 1:30 | Home | **Find nearest station** | "GPS finds the closest open station." |
| 1:45 | Journey | AIIMS → Subhash Nagar | "Stops, verified distance, scheduled time, fare and next trains." |
| 2:05 | Journey | **Start trip tracking** | "During the ride it says 'next: MP Nagar' and vibrates before your stop. That uses the phone's own GPS, not invented train data." |
| 2:15 | Journey → **Book ticket (demo)** | Pay with the test card | "Booking with Razorpay in test mode. The server sets the price and verifies the payment signature, then issues a signed QR ticket, clearly marked DEMO." |
| 2:25 | Journey | AIIMS → Piplani | "Ask for a Blue Line station and it explains the station isn't open, and offers the open ones." |
| 2:35 | More → About | Scroll sources | "Gazette, PIB, MPMRCL, EIB, all linked. Data the sources don't give, like station entrances, shows as 'Not available', never a guess." |
| 2:50 | Airplane mode on | Plan another journey | "And it all works offline." |

## Likely judge questions

**How do you know this is accurate?**
Every record stores its source URL, publisher, publication date and the date we checked it. 32+ automated tests run on every build. The build *fails* if any record is missing a source or a status value is unknown. See `verification_report.md`.

**What if a station opens next month?**
Add one dated status entry citing the MPMRCL or PIB announcement, then rebuild (see `DATA_UPDATE.md`). The station then turns solid on the map and the planner routes to it automatically. No code changes are needed.

**Why no live train tracking?**
MPMRCL publishes no live positions. Showing fake live trains could make someone miss a train. We show scheduled positions, clearly labelled, plus the passenger's own GPS progress.

**Can I buy a ticket?**
The booking flow is a working **demo** in Razorpay test mode: the server prices the ticket, verifies the payment signature and signs the QR ticket. Going live needs MPMRCL to connect our server to their ticketing and gate system. That integration is exactly what the tender covers.

**The fare chart?**
It comes from MPMRCL's published chart. That chart appears to be AI-generated and lists one pair differently in each direction (₹20 one way, ₹30 back). We show it with a warning rather than "fixing" it ourselves.

**Why only 8 of 29 stations?**
Only 8 are open. Per our rules, approved or under-construction stations are never shown as operational.
