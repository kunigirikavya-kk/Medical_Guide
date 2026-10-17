import Hospital from "../models/hospital.js";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const GOOGLE_PLACES_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";

async function searchGooglePlaces(city, name) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) return null;

  const query = name ? `${name} hospital in ${city}, India` : `hospitals in ${city}, India`;
  const places = [];
  let pageToken;
  for (let page = 0; page < 3; page += 1) {
    const body = { textQuery: query, pageSize: 20, regionCode: "IN", languageCode: "en" };
    if (pageToken) body.pageToken = pageToken;
    const response = await fetch(GOOGLE_PLACES_SEARCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.photos,nextPageToken",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 160);
      throw new Error(`Google Places returned HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
    }
    const payload = await response.json();
    places.push(...(payload.places || []));
    pageToken = payload.nextPageToken;
    if (!pageToken) break;
  }

  return places.map((place) => {
    const photoName = place.photos?.[0]?.name;
    return {
      id: `google/${place.id}`,
      osmId: `google/${place.id}`,
      name: place.displayName?.text || "Hospital",
      address: place.formattedAddress || "Address not available",
      city,
      cityKey: normalizeCity(city),
      state: "",
      location: {
        type: "Point",
        coordinates: [Number(place.location?.longitude), Number(place.location?.latitude)],
      },
      imageUrl: photoName ? `/api/hospitals/photo?name=${encodeURIComponent(photoName)}` : "",
      source: "Google Places",
      sourceUrl: place.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.displayName?.text || query)}`,
      lastFetchedAt: new Date(),
    };
  }).filter((place) => Number.isFinite(place.location.coordinates[0]) && Number.isFinite(place.location.coordinates[1]));
}

export async function getHospitalPhoto(req, res) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  const photoName = typeof req.query.name === "string" ? req.query.name : "";
  if (!apiKey || !/^places\\/[A-Za-z0-9_-]+\\/photos\\/[A-Za-z0-9_-]+$/.test(photoName)) {
    return res.status(400).json({ message: "Hospital photo is unavailable." });
  }
  try {
    const url = new URL(`https://places.googleapis.com/v1/${photoName}/media`);
    url.searchParams.set("maxWidthPx", "900");
    url.searchParams.set("key", apiKey);
    const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    const destination = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && destination) {
      return res.redirect(302, destination);
    }
    return res.status(502).json({ message: "Hospital photo provider is temporarily unavailable." });
  } catch {
    return res.status(502).json({ message: "Hospital photo provider is temporarily unavailable." });
  }
}
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.nchc.org.tw/api/interpreter",
];
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 12000;

function normalizeCity(value) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function safeImageUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

async function geocodeCity(city) {
  const url = new URL(NOMINATIM_URL);
  url.searchParams.set("q", `${city}, India`);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("countrycodes", "in");
  url.searchParams.set("limit", "1");
  const response = await fetch(url, {
    headers: {
      "User-Agent": "MediGuide/1.0 (hospital directory prototype; configure a project contact before production)",
      "Accept": "application/json",
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`City lookup returned HTTP ${response.status}`);
  const results = await response.json();
  if (!results.length) return null;
  const lat = Number(results[0].lat);
  const lon = Number(results[0].lon);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

async function fetchOpenStreetMapHospitals(city, center) {
  const query = `[out:json][timeout:10];(nwr["amenity"="hospital"](around:20000,${center.lat},${center.lon});nwr["healthcare"="hospital"](around:20000,${center.lat},${center.lon}););out center;`;
  let payload;
  let lastError;

  // Public Overpass instances can be busy; try the alternate endpoint if needed.
  for (const endpoint of OVERPASS_URLS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": "MediGuide/1.0 (hospital directory prototype)",
          "Accept": "application/json",
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 180).replace(/\\s+/g, " ");
        throw new Error(`Hospital data service returned HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
      }
      payload = await response.json();
      break;
    } catch (error) {
      lastError = error;
      console.warn(`Hospital provider ${new URL(endpoint).hostname} failed:`, error.message);
    }
  }

  if (!payload) {
    throw new Error(`All hospital data providers failed: ${lastError?.message || "unknown error"}`);
  }

  const records = [];
  for (const item of payload.elements || []) {
    const tags = item.tags || {};
    const name = typeof tags.name === "string" ? tags.name.trim() : "";
    const lat = item.lat ?? item.center?.lat;
    const lon = item.lon ?? item.center?.lon;
    if (!name || lat == null || lon == null) continue;
    const osmId = `${item.type}/${item.id}`;
    const address = [
      tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"],
      tags["addr:city"] || city, tags["addr:state"], tags["addr:postcode"],
    ].filter(Boolean).join(", ");
    records.push({
      osmId,
      name,
      address: address || city,
      city: tags["addr:city"] || city,
      cityKey: normalizeCity(city),
      state: tags["addr:state"] || "",
      location: { type: "Point", coordinates: [Number(lon), Number(lat)] },
      imageUrl: safeImageUrl(tags.image || tags["contact:image"] || tags["website:image"]),
      source: "OpenStreetMap",
      sourceUrl: `https://www.openstreetmap.org/${item.type}/${item.id}`,
      lastFetchedAt: new Date(),
    });
  }
  return records;
}

export async function searchHospitals(req, res) {
  const city = typeof req.query.city === "string" ? req.query.city.trim() : "";
  const name = typeof req.query.name === "string" ? req.query.name.trim() : "";
  if (!city) return res.status(400).json({ message: "Please enter a city in India." });
  if (city.length > 100 || name.length > 100) {
    return res.status(400).json({ message: "Search values must be 100 characters or fewer." });
  }

  const cityKey = normalizeCity(city);
  try {
    // Prefer Google Places when configured: it provides richer place records and photos.
    // Keep the OpenStreetMap path as a no-key fallback for development.
    if (process.env.GOOGLE_MAPS_API_KEY?.trim()) {
      try {
        const googleResults = await searchGooglePlaces(city, name);
        if (googleResults?.length) {
          return res.status(200).json({
            city,
            count: googleResults.length,
            results: googleResults,
            source: "Google Places",
            cached: false,
            notice: "Hospital listings and photos are provided by Google Places. Search results may not include every hospital; verify details with the provider. Appointment availability is not confirmed.",
          });
        }
      } catch (googleError) {
        console.error("Google Places search failed:", googleError.message);
        // Try the existing open-data provider if Google is temporarily unavailable.
      }
    }

    const freshSince = new Date(Date.now() - CACHE_TTL_MS);
    const cached = await Hospital.find({ cityKey, lastFetchedAt: { $gte: freshSince } })
      .sort({ name: 1 }).limit(200).lean();
    let hospitals = cached;
    let usedCache = cached.length > 0;
    let staleCacheFallback = false;

    if (!usedCache) {
      try {
        const center = await geocodeCity(city);
        if (!center) return res.status(404).json({ message: "City not found. Try another Indian city." });
        const records = await fetchOpenStreetMapHospitals(city, center);
        if (records.length) {
          await Hospital.bulkWrite(records.map((record) => ({
            updateOne: { filter: { osmId: record.osmId }, update: { $set: record }, upsert: true },
          })), { ordered: false });
          hospitals = await Hospital.find({ cityKey }).sort({ name: 1 }).limit(200).lean();
        } else {
          hospitals = [];
        }
      } catch (providerError) {
        // Keep the directory useful during provider outages, while clearly labelling old records.
        const stale = await Hospital.find({ cityKey }).sort({ name: 1 }).limit(200).lean();
        if (!stale.length) throw providerError;
        hospitals = stale;
        usedCache = true;
        staleCacheFallback = true;
        console.warn(`Using ${stale.length} cached hospital records for ${city}; live refresh failed.`);
      }
    }

    if (name) {
      const term = name.toLocaleLowerCase();
      hospitals = hospitals.filter((hospital) => hospital.name.toLocaleLowerCase().includes(term));
    }
    return res.status(200).json({
      city,
      count: hospitals.length,
      results: hospitals.map((hospital) => ({ ...hospital, id: hospital.osmId, source: "OpenStreetMap" })),
      source: "OpenStreetMap",
      cached: usedCache,
      staleCacheFallback,
      notice: staleCacheFallback
        ? "Live map data could not be refreshed. These cached OpenStreetMap listings may be outdated; verify details with the hospital. A listing does not confirm current services or appointment availability."
        : "OpenStreetMap listings may be incomplete or outdated. A listing does not confirm current services or appointment availability.",
    });
  } catch (error) {
    console.error("Hospital search failed:", error.message);
    return res.status(502).json({ message: "Hospital search is temporarily unavailable. Please try again later." });
  }
}
