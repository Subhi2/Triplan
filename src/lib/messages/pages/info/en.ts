// About, Terms, Add a place, Trips, the road book, and the 404, error and offline pages.
// Key prefixes: about., terms., contrib., trips., book., err., off.
// English is the source; each draft is in its own file next to this one, so a page's code
// carries only English (src/lib/i18n.ts).

export const en = {
  "trips.title": "Your trips",
  "trips.intro": "Trips saved or opened on this device. Share a trip by its link.",
  "trips.plan": "Plan a trip",
  "trips.loading": "Loading your trips…",
  "trips.loadFailed": "Could not load your trips.",
  "trips.tryAgain": "Try again",
  "trips.none":
    "No trips on this device yet. Plan a ride and press Save trip. Trips you open from a shared link show up here too.",
  "trips.oneStop": "1 stop",
  "trips.stops": "{n} stops",
  "trips.savedHere": "saved here",
  "trips.opened": "opened",
  "trips.packs": "Saved for offline",
  "trips.delete": "Delete",
  "trips.deleteNamed": "Delete {title}",
  "trips.last": "Your last trip",
  "trips.lastNote":
    "Its route, places and safety stops, kept on this phone from {date}. The map shows only where a trip saved for offline covers it.",
  "trips.notFound": "Trip not found",
  // About
  "about.description":
    "{name}: how it finds every place worth stopping for on your exact road, what it is built with, and where its data comes from.",
  "about.lead":
    "Map apps get you there. They do not tell you that the road to Kalasa passes a sixteenth-century star fort, that its ghat has twenty hairpins, that it will rain there at four, or that there is no fuel for the next 80 km. {name} does: pick a start, a destination and any stops, and it lists everything worth stopping for along that exact road, in kilometre order, with what you need to ride it.",
  "about.numbers": "In numbers",
  "about.statPlaces": "places along India's roads",
  "about.statRides": "rides planned",
  "about.statTrips": "trips saved",
  "about.how": "How it works",
  "about.routesTitle": "Routes.",
  "about.routes":
    "OSRM finds up to three ways; each is named by the towns it passes (“via Sakleshpur”) and split into national highway, state highway, ghat and other roads. Ghats and hairpins are worked out from the road's shape.",
  "about.placesTitle": "Places on the road.",
  "about.places":
    "A PostGIS corridor search over 90,000+ places from OpenStreetMap finds what lies within a few km of the route, how far along it is and how far off it, in one query.",
  "about.checkTitle": "Ride check.",
  "about.check":
    "The longest stretch without fuel against the tank's range, the arrival against sunset, the weather where you will be when you get there, and the longest stretch without a hospital.",
  "about.upsTitle": "Ups and downs.",
  "about.ups":
    "Heights every 100 m from open terrain data give the climbs, the elevation profile and the 3D ride preview, which can be saved as a video.",
  "about.built":
    "It is built with Next.js, TypeScript, Tailwind CSS, Supabase Postgres with PostGIS, Drizzle, MapLibre GL, Vitest and Playwright, and runs on Vercel. Every outside service sits behind its own small interface, cached and throttled to its fair-use rules.",
  "about.data": "Where the data comes from",
  "about.srcOsm": "Places, towns, fuel stations, hospitals and other services",
  "about.srcOverture": "More fuel stations, food and coffee for breaks and the fuel check",
  "about.srcOvertureWho":
    "Overture Maps Foundation (data from Meta, Microsoft, Foursquare, AllThePlaces and others)",
  "about.srcOvertureLicence":
    "CDLA Permissive 2.0; Apache 2.0 for Foursquare; CC0 for AllThePlaces",
  "about.srcTiles": "Map tiles",
  "about.srcTilesLicence": "credited on the map",
  "about.srcRoutes": "Routes",
  "about.srcRoutesWho": "OSRM on OpenStreetMap data",
  "about.srcRoutesLicence": "BSD-2 (software), ODbL (data)",
  "about.srcSearch": "Place search",
  "about.srcSearchWho": "Photon (komoot) and Nominatim",
  "about.srcSearchLicence": "ODbL data",
  "about.srcPhotos": "Photos",
  "about.srcPhotosLicence": "each photo's own licence and author, shown with it",
  "about.srcWeather": "Weather on the ride",
  "about.srcTerrain": "Heights, climbs and 3D terrain",
  "about.srcTerrainWho": "AWS Terrain Tiles: SRTM and GMTED2010 (USGS), ETOPO1 (NOAA)",
  "about.srcTerrainLicence": "open data, credited",
  "about.srcGoogle": "Google photos and reviews where we have none (when switched on)",
  "about.srcGoogleLicence": "Google's terms; never stored",
  "about.privacy": "Privacy",
  "about.privacyText":
    "No account needed and no tracking cookies. Clubs and group rides give you a device account with only the nickname you pick (no email or phone unless you keep it with an email); a ride's meeting point goes only to riders the host lets in. Your position is asked for only when you tap “Use my location”, rounded to about 100 m before it leaves your phone, and never stored. Saved trips are public to anyone with the link. Visits are counted without cookies, and routes planned are counted per day, with nothing about who planned them. Text typed into “plan in plain words” goes to the AI provider to read it and is not stored.",
  "about.who": "Who made it",
  "about.whoText": "Built by Subhash as a free-time project.",
  "about.startRide": "Start with a famous ride",
  // Terms and the takedown form
  /** Shown only in the drafts, at the top of the Terms page. */
  "terms.draftNote": "",
  "terms.description":
    "How to use {name}, what riders may post, where its data comes from, and how to ask for something to be taken down.",
  "terms.lead": "{name} is free to use. These are the few rules that come with it.",
  "terms.useTitle": "Plan with it, ride with your own judgement",
  "terms.use":
    "Routes, places, fuel gaps, weather, alerts and road rules are a guide, not a promise. Roads close, pumps run dry and rules change. Every road rule and official alert links to its source with the date it was checked: check there before you ride, and follow the signs, the police and the forest department on the road. Ride within the law and your limits. We are not responsible for loss, injury or fines on a ride planned here.",
  "terms.postsTitle": "What riders post",
  "terms.posts":
    "Reviews, photos, road reports, clubs and group rides are written by riders. Post only what you saw yourself and photos you took. No abuse, ads, other people's personal details or photos of people who did not agree. By posting a photo you let it be shown here with your name as the author. Club owners and ride hosts run their own spaces; we take things down only when they break these rules or the law.",
  "terms.dataTitle": "Our data and its licences",
  /** {about} is the link to the About page, worded by "terms.aboutLink". */
  "terms.data":
    "Map data comes from OpenStreetMap contributors under the ODbL; photos keep their authors' licences, shown with each one; other sources and their licences are listed on the {about}. Google photos and reviews, where shown, stay under Google's terms and are never stored here.",
  "terms.aboutLink": "About page",
  "terms.takedownText":
    "If something here uses your photo or text without permission, shows you or your details, or is abusive, unsafe or false, tell us below. We read every request and take down what should not be here.",
  "terms.fPaste": "Paste the link to the page on this site.",
  "terms.fCheck": "Check what you wrote.",
  "terms.fNotOpen": "The form is not open yet.",
  "terms.fFailed": "Could not send it.",
  "terms.fClosed": "The form is not open yet on this copy of the site.",
  "terms.fThanks": "Thanks. We read every request and take down what should not be here.",
  "terms.fLink": "Link to the page",
  "terms.fLinkPh": "The page's link on this site",
  "terms.fWhat": "What is wrong?",
  "terms.kindCopyright": "It uses my photo or text without permission",
  "terms.kindPrivacy": "It shows a person or private details",
  "terms.kindHarmful": "It is abusive, unsafe or illegal",
  "terms.kindWrong": "It is false or misleading",
  "terms.kindOther": "Something else",
  "terms.fNote": "What should come down, and why",
  "terms.fNotePh": "Which photo, review or text, and what makes it wrong to show",
  "terms.fContact": "How to answer you (optional)",
  "terms.fContactPh": "An email or phone, if you want a reply",
  "terms.fPrivacy":
    "Only we read this. The contact is kept only to answer you and deleted 90 days after we settle the request.",
  "terms.fSend": "Send the request",
  // Add a place
  "contrib.description":
    "Know a viewpoint, waterfall or temple that {name} does not have? Pin it on the map.",
  "contrib.lead":
    "A viewpoint, waterfall, temple or food stop worth stopping for that is not on the map yet.",
  "contrib.tapMap": "Tap the map where the place is.",
  "contrib.check": "Check what you wrote.",
  "contrib.closed": "Adding places is not open yet.",
  "contrib.failed": "Could not send it.",
  "contrib.thanks": "Thanks. {name} shows on routes once we have checked it.",
  "contrib.back": "Back to planning",
  "contrib.where": "Where is it? Tap the map.",
  "contrib.newPlace": "New place",
  "contrib.here": "I am there now",
  "contrib.name": "Name",
  "contrib.namePh": "What people there call it",
  "contrib.similar": "Is it one of these? We may have it already.",
  "contrib.away": "{m} m away",
  "contrib.anyway": "If it is a different place, send it anyway.",
  "contrib.kind": "What kind of place",
  "contrib.months": "Best months (optional)",
  "contrib.note": "What riders should know (optional)",
  "contrib.notePh": "How to reach it, the last stretch of road, timings",
  "contrib.link": "A YouTube or Instagram link (optional)",
  "contrib.linkPh": "A video or post that shows it",
  "contrib.checkNote":
    "We check every new place before it shows on routes. Add photos on its page once it is up.",
  "contrib.send": "Send the place",
  // The road book
  "book.title": "Road book",
  "book.gone":
    "This road book's route is no longer kept. Open the trip and print it from there again.",
  "book.open": "Open the trip",
  "book.back": "Back to the trip",
  "book.print": "Print or save as PDF",
  "book.kicker": "{name} road book",
  "book.riding": "about {time} riding",
  "book.byBike": "by bike",
  "book.byCar": "by car",
  "book.via": "via {places}",
  "book.qr": "Open on a phone",
  "book.yourStops": "Your stops",
  "book.worth": "Worth stopping for",
  "book.km": "km {n}",
  "book.kmRange": "km {from}–{to}",
  "book.off": "{km} km off the road",
  "book.noPlaces": "No places found along this road.",
  "book.charging": "Charging",
  "book.fuel": "Fuel",
  "book.oneCharge": "One charge ({km} km) covers the ride with a quarter spare.",
  "book.oneTank": "One tank ({km} km) covers the ride with a quarter spare.",
  "book.charge": "Charge at {name}",
  "book.fill": "Fill up at {name}",
  "book.noCharger": "No charger we know of in reach before km {km}: plan a charge on the way.",
  "book.noPump": "No pump we know of in reach before km {km}: carry fuel.",
  "book.range":
    "For a {km} km range, from OpenStreetMap and Overture Maps; some may be missing or closed.",
  "book.rangeEv": "For a {km} km range, from OpenStreetMap; some may be missing or closed.",
  "book.chargingPoint": "Charging point",
  "book.rules": "Road rules on the way",
  "book.closed": "closed {from}–{to}",
  "book.checked": "Checked {date} at {link}",
  "book.onNH": "(on national highways)",
  "book.foot":
    "A guide, not a promise: check road rules at their links and follow the signs on the road. Map data © OpenStreetMap contributors (ODbL). Made with {name}.",
  // The 404 and error pages
  "err.notFoundTitle": "This road doesn't go anywhere",
  "err.notFoundText": "The page may have moved, or the link was mistyped.",
  "err.title": "Something went wrong on the way",
  "err.text":
    "The page could not be shown. It is usually a passing problem with one of the services we use; try again in a moment.",
  "err.ref": "Reference: {digest}",
  "err.back": "Back to the planner",
  // The offline page
  "off.title": "No connection here",
  "off.text":
    "This page needs the internet, and there is none right now. Pages you opened before may still work. Routes, places along them and the weather come back once you have signal.",
  "off.tip":
    "Riding into an area with no signal? Before you go, save the trip for offline, download it as a GPX file or open it in Google Maps.",
};

// Each language is its own export, so a page's code carries only English (src/lib/i18n.ts).
