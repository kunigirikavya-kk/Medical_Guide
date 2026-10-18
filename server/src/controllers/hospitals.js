import Hospital from "../models/hospital.js";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.nchc.org.tw/api/interpreter",
];
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 18000;
const SEARCH_RADIUS_METERS = 50000;

function normalizeCity(value) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

async function findWikipediaHospitalImage(hospitalName, city) {
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("format", "json");
    url.searchParams.set("generator", "search");
    url.searchParams.set("gsrsearch", `"${hospitalName}" ${city} India hospital`);
    url.searchParams.set("gsrnamespace", "0");
    url.searchParams.set("gsrlimit", "8");
    url.searchParams.set("prop", "pageimages");
    url.searchParams.set("piprop", "thumbnail");
    url.searchParams.set("pithumbsize", "900");
    const response = await fetch(url, {
      headers: { "User-Agent": "MediGuide/1.0 (hospital directory prototype)", "Accept": "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return "";
    const data = await response.json();
    const words = hospitalName.toLocaleLowerCase().split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2 && !["hospital", "hospitals", "medical", "centre", "center", "clinic", "the", "institute"].includes(word));
    if (!words.length) return "";
    const candidates = Object.values(data.query?.pages || {}).map((page) => {
      const title = (page.title || "").toLocaleLowerCase();
      const matchedWords = words.filter((word) => title.includes(word)).length;
      return { page, matchedWords, score: matchedWords / words.length };
    }).filter(({ page, matchedWords }) => matchedWords >= Math.min(2, words.length) && page.thumbnail?.source)
      .sort((a, b) => b.score - a.score || b.matchedWords - a.matchedWords);
    return candidates[0]?.page.thumbnail.source || "";
  } catch (error) {
    console.warn(`Wikipedia image lookup failed for "${hospitalName}": ${error.message}`);
    return "";
  }
}

async function findCommonsHospitalImage(hospitalName, city) {
  try {
    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("format", "json");
    url.searchParams.set("generator", "search");
    // Avoid an exact quoted phrase: Commons file titles often use shortened hospital names.
    url.searchParams.set("gsrsearch", `${hospitalName} ${city}`);
    url.searchParams.set("gsrnamespace", "6");
    url.searchParams.set("gsrlimit", "20");
    url.searchParams.set("prop", "imageinfo");
    url.searchParams.set("iiprop", "url|mime");
    url.searchParams.set("iiurlwidth", "900");
    const response = await fetch(url, {
      headers: { "User-Agent": "MediGuide/1.0 (hospital directory prototype)", "Accept": "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return "";
    const data = await response.json();
    const pages = Object.values(data.query?.pages || {});
    const words = hospitalName.toLocaleLowerCase().split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2 && !["hospital", "hospitals", "medical", "centre", "center", "clinic", "the", "institute"].includes(word));
    if (!words.length) return "";
    const candidates = pages.map((page) => {
      const title = page.title.replace(/^File:/i, "").toLocaleLowerCase();
      const matchedWords = words.filter((word) => title.includes(word)).length;
      return { page, matchedWords, score: matchedWords / words.length };
    }).filter(({ page, matchedWords }) =>
      matchedWords >= 1 &&
      page.imageinfo?.[0]?.thumburl &&
      /^image\//i.test(page.imageinfo[0].mime || "")
    ).sort((a, b) => b.score - a.score || b.matchedWords - a.matchedWords);
    return candidates[0]?.page.imageinfo[0].thumburl || "";
  } catch (error) {
    console.warn(`Wikimedia image lookup failed for "${hospitalName}": ${error.message}`);
    return "";
  }
}

function safeImageUrl(value, commonsValue) {
  const candidates = [value, commonsValue];
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate.trim()) continue;
    const raw = candidate.trim();

    // OSM image tags sometimes contain a Commons filename instead of a direct image URL.
    const fileMatch = raw.match(/^(?:File:)?(.+\\.(?:jpe?g|png|gif|webp|svg|tiff?))$/i);
    if (fileMatch && !/[<>\\u0000-\\u001f]/.test(fileMatch[1])) {
      return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileMatch[1])}?width=900`;
    }

    try {
      const url = new URL(raw);
      if (url.protocol !== "https:") continue;

      // A Commons file-page URL is HTML, not an image. Convert it to the file redirect.
      if (url.hostname === "commons.wikimedia.org") {
        const title = url.pathname.match(/^\/wiki\/(?:File|Image):(.+)$/i)?.[1];
        if (title) {
          return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(decodeURIComponent(title))}?width=900`;
        }
      }
      return url.toString();
    } catch {
      // Ignore malformed image tags and try the next candidate.
    }
  }
  return "";
}

async function findOfficialWebsiteImage(websiteUrl) {
  if (typeof websiteUrl !== "string" || !websiteUrl.trim()) return "";
  try {
    const site = new URL(websiteUrl);
    if (site.protocol !== "https:" && site.protocol !== "http:") return "";
    const response = await fetch(site, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MediGuide/1.0)", "Accept": "text/html" },
      signal: AbortSignal.timeout(7000),
      redirect: "follow",
    });
    if (!response.ok) return "";
    const html = (await response.text()).slice(0, 1_500_000);
    const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
    for (const tag of metaTags) {
      const property = tag.match(/(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["']/i);
      if (!property) continue;
      const match = tag.match(/content\s*=\s*["']([^"']+)["']/i);
      if (!match) continue;
      const candidate = new URL(match[1].replace(/&amp;/g, "&"), response.url);
      // Some hospital sites accidentally repeat this asset directory in their social-image metadata.
      // Normalize the duplicated path so the resulting image URL points to the real file.
      candidate.pathname = candidate.pathname.replace(/(\/assets\/images\/main)(?:\/assets\/images\/main)+/gi, "$1");
      if (candidate.protocol === "https:" && !/favicon|logo-only|\/logo[./_-]/i.test(candidate.pathname)) return candidate.toString();
    }
  } catch (error) {
    console.warn("Official hospital website image lookup failed:", error.message);
  }
  return "";
}

async function findGooglePhotoForHospital(hospital, city) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) return "";
  const ignoredWords = new Set([
    "hospital", "hospitals", "medical", "centre", "center", "clinic", "best",
    "multispeciality", "speciality", "institute", "hyderabad", "secunderabad",
    "hitech", "tech", "city", "banjara", "hills", "malakpet", "nampally",
    "jubilee", "hyderguda", "drdo", "block", "the", "and", "of",
  ]);
  const targetWords = hospital.name.toLowerCase().split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !ignoredWords.has(word));
  if (!targetWords.length) return "";

  // Try the full branch name first, then a compact name query. Google sometimes
  // ranks a chain-level listing above the branch for long SEO-style place names.
  const compactName = targetWords.join(" ");
  const queries = [...new Set([
    `${hospital.name} ${city} India`,
    `${compactName} hospital ${city} India`,
  ])];

  try {
    const places = [];
    for (const textQuery of queries) {
      const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "places.id,places.displayName,places.photos,places.googleMapsUri",
        },
        body: JSON.stringify({
          textQuery,
          languageCode: "en",
          regionCode: "IN",
          pageSize: 5,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) continue;
      const data = await response.json();
      places.push(...(data.places || []));
      const matchingPhotoExists = places.some((place) => {
        const candidateName = (place.displayName?.text || "").toLowerCase();
        const matches = targetWords.filter((word) => candidateName.includes(word)).length;
        return Boolean(place.photos?.[0]?.name) && matches > 0 && matches / targetWords.length >= 0.34;
      });
      if (matchingPhotoExists) break;
    }

    const candidates = places.map((place) => {
      const candidateName = (place.displayName?.text || "").toLowerCase();
      const matches = targetWords.filter((word) => candidateName.includes(word)).length;
      return { place, matches, score: targetWords.length ? matches / targetWords.length : 0 };
    }).filter(({ place, matches, score }) =>
      place.photos?.[0]?.name && matches > 0 && score >= 0.34
    ).sort((a, b) => b.score - a.score || b.matches - a.matches);
    const photo = candidates[0]?.place.photos?.[0];
    if (!photo?.name) return "";
    hospital.photoAttributions = (photo.authorAttributions || []).map((item) => ({
      name: item.displayName || "Photo contributor",
      uri: item.uri || "",
    }));
    return `/api/hospitals/photo?name=${encodeURIComponent(photo.name)}`;
  } catch (error) {
    console.warn(`Google photo search failed for "${hospital.name}": ${error.message}`);
    return "";
  }
}

async function searchGoogleHospitals(city, center) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) return null;
  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.photos,places.googleMapsUri,places.websiteUri",
    },
    body: JSON.stringify({
      textQuery: `hospitals in ${city}, India`,
      languageCode: "en",
      regionCode: "IN",
      pageSize: 20,
      locationBias: { circle: { center: { latitude: center.lat, longitude: center.lon }, radius: SEARCH_RADIUS_METERS } },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 429) {
    console.warn("Google Places daily search quota is exhausted; falling back to OpenStreetMap for this request.");
    return null;
  }
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 250);
    throw new Error(`Google Places returned HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
  }
  const data = await response.json();
  return (data.places || []).filter((place) => place.id && place.displayName?.text).map((place) => {
    const photo = place.photos?.[0];
    return {
      id: `google:${place.id}`, osmId: `google:${place.id}`,
      name: place.displayName.text, address: place.formattedAddress || city,
      city, cityKey: normalizeCity(city), state: "",
      location: { type: "Point", coordinates: [place.location.longitude, place.location.latitude] },
      imageUrl: photo?.name ? `/api/hospitals/photo?name=${encodeURIComponent(photo.name)}` : "",
      websiteUri: place.websiteUri || "",
      photoAttributions: (photo?.authorAttributions || []).map((item) => ({ name: item.displayName || "Photo contributor", uri: item.uri || "" })),
      source: "Google Places",
      sourceUrl: place.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.displayName.text + " " + city)}`,
    };
  });
}

export async function getGoogleHospitalPhoto(req, res) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  const photoName = typeof req.query.name === "string" ? req.query.name : "";
  if (!apiKey) return res.status(503).json({ message: "Google Places photo integration is not configured." });
  if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_./:-]+$/.test(photoName)) {
    return res.status(400).json({ message: "Invalid photo reference." });
  }
  try {
    const url = new URL(`https://places.googleapis.com/v1/${photoName}/media`);
    url.searchParams.set("maxWidthPx", "900");
    url.searchParams.set("key", apiKey);
    const response = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: "follow" });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 180).replace(/\\s+/g, " ");
      console.error("Google Places photo endpoint returned", response.status, detail);
      return res.status(502).json({ message: `Google photo request failed (HTTP ${response.status}). Check Places API, billing, and key restrictions.` });
    }
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      console.error("Google Places photo endpoint returned non-image content:", contentType || "unknown content type");
      return res.status(502).json({ message: "Google photo endpoint did not return an image. Check the Places API configuration." });
    }
    res.set("Content-Type", contentType);
    res.set("Cache-Control", "public, max-age=3600");
    return res.status(200).send(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error("Google hospital photo request failed:", error.message);
    return res.status(502).json({ message: "Google photo service is temporarily unavailable." });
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
  const query = `[out:json][timeout:20];(nwr["amenity"="hospital"](around:${SEARCH_RADIUS_METERS},${center.lat},${center.lon});nwr["healthcare"="hospital"](around:${SEARCH_RADIUS_METERS},${center.lat},${center.lon}););out center;`;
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
    const name = [tags.name, tags["name:en"], tags.official_name, tags.short_name].find((value) => typeof value === "string" && value.trim())?.trim() || "";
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
      imageUrl: safeImageUrl(tags.image || tags["contact:image"] || tags["website:image"], tags.wikimedia_commons),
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
    // Prefer live Google Places listings when configured. Google data is not persisted to the OSM cache.
    if (process.env.GOOGLE_PLACES_API_KEY?.trim()) {
      const center = await geocodeCity(city);
      if (!center) return res.status(404).json({ message: "City not found. Try another Indian city." });
      const googleResults = await searchGoogleHospitals(city, center);
      // When Google quota is exhausted, continue to the OpenStreetMap path below rather
      // than returning a 502 and making the entire hospital directory unavailable.
      if (googleResults !== null) {
        let results = googleResults;
        if (name) results = results.filter((hospital) => hospital.name.toLocaleLowerCase().includes(name.toLocaleLowerCase()));

        // Try photos for Google listings only while Google search is available.
        // Use public, hospital-specific sources for places without Google-hosted photos.
        const missingPhotos = results.filter((hospital) => !hospital.imageUrl);
        for (let index = 0; index < missingPhotos.length; index += 4) {
          await Promise.all(missingPhotos.slice(index, index + 4).map(async (hospital) => {
            const googlePhoto = await findGooglePhotoForHospital(hospital, city);
            if (googlePhoto) {
              hospital.imageUrl = googlePhoto;
              return;
            }
            const imageUrl = await findOfficialWebsiteImage(hospital.websiteUri)
              || await findWikipediaHospitalImage(hospital.name, city)
              || await findCommonsHospitalImage(hospital.name, city);
            if (imageUrl) hospital.imageUrl = imageUrl;
          }));
        }

        return res.status(200).json({
          city, count: results.length, results, source: "Google Places", cached: false, staleCacheFallback: false,
          notice: "Hospital listings and photos are provided by Google Places. Photo contributor attributions are shown where supplied. Confirm details with the hospital before visiting.",
        });
      }
    }
    const freshSince = new Date(Date.now() - CACHE_TTL_MS);
    const forceRefresh = req.query.refresh === "1";
    const cached = forceRefresh ? [] : await Hospital.find({ cityKey, lastFetchedAt: { $gte: freshSince } })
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
    
    // Fill missing photos for the first visible cards from Wikimedia Commons, without API keys.
    // Only use a result when its file title strongly matches the hospital name.
    const imageCandidates = hospitals.filter((hospital) => !hospital.imageUrl).slice(0, 12);
    await Promise.all(imageCandidates.map(async (hospital) => {
      const imageUrl = await findWikipediaHospitalImage(hospital.name, hospital.city || city) || await findCommonsHospitalImage(hospital.name, hospital.city || city);
      if (imageUrl) hospital.imageUrl = imageUrl;
    }));

return res.status(200).json({
      city,
      count: hospitals.length,
      results: hospitals.map((hospital) => ({ ...hospital, id: hospital.osmId, source: "OpenStreetMap" })),
      source: "OpenStreetMap",
      cached: usedCache,
      staleCacheFallback,
      notice: staleCacheFallback
        ? "Live map data could not be refreshed. These cached OpenStreetMap listings may be outdated; verify details with the hospital. A listing does not confirm current services or appointment availability."
        : "OpenStreetMap listings may be incomplete or outdated and cover a search radius of about 50 km. A listing does not confirm current services or appointment availability.",
    });
  } catch (error) {
    console.error("Hospital search failed:", error.message);
    return res.status(502).json({ message: `Live hospital data providers are temporarily unavailable. No sample or dummy hospitals were substituted. Please try again shortly. (${error.message})` });
  }
}
