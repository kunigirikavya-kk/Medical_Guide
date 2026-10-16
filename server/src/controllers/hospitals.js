const PLACES_BASE = "https://places.googleapis.com/v1";

function getApiKey() {
  return process.env.GOOGLE_PLACES_API_KEY?.trim();
}

export async function searchHospitals(req, res) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return res.status(503).json({
      message: "Hospital search is not configured yet. Add GOOGLE_PLACES_API_KEY to the project-root .env file and restart the server.",
      code: "PLACES_NOT_CONFIGURED",
    });
  }

  const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  const location = typeof req.query.location === "string" ? req.query.location.trim().slice(0, 100) : "";
  const textQuery = query
    ? `hospitals in ${query}, India`
    : location
      ? `hospitals in ${location}, India`
      : "hospitals in India";

  try {
    const response = await fetch(`${PLACES_BASE}/places:searchText`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.primaryTypeDisplayName,places.types,places.photos,places.photos.authorAttributions,places.googleMapsUri",
      },
      body: JSON.stringify({ textQuery, pageSize: 20, languageCode: "en", regionCode: "IN" }),
      signal: AbortSignal.timeout(12000),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Google Places search failed:", response.status, payload.error?.status || "");
      return res.status(response.status === 429 ? 429 : 502).json({
        message: "Hospital search is temporarily unavailable. Check Places API setup, key restrictions, billing, and quota.",
      });
    }

    const hospitals = (payload.places || []).map((place) => ({
      id: place.id,
      name: place.displayName?.text || "Hospital",
      address: place.formattedAddress || "Address not provided",
      location: place.location || null,
      category: place.primaryTypeDisplayName?.text || "Hospital",
      photoName: place.photos?.[0]?.name || null,
      photoAttributions: place.photos?.[0]?.authorAttributions || [],
      mapsUrl: place.googleMapsUri || null,
      source: "Google Places",
    }));
    return res.status(200).json({ hospitals, query: textQuery, source: "Google Places" });
  } catch (error) {
    console.error("Hospital search request failed:", error.message);
    return res.status(502).json({ message: "Could not reach the hospital directory. Please try again." });
  }
}

export async function getHospitalPhoto(req, res) {
  const apiKey = getApiKey();
  const photoName = typeof req.query.name === "string" ? req.query.name : "";
  if (!apiKey) return res.status(503).json({ message: "Hospital photo service is not configured." });
  if (!/^places\/[^/]+\/photos\/[^?]+$/.test(photoName) || photoName.length > 1000) {
    return res.status(400).json({ message: "Invalid photo reference." });
  }

  try {
    const url = new URL(`${PLACES_BASE}/${photoName}/media`);
    url.searchParams.set("maxWidthPx", "800");
    const response = await fetch(url, {
      headers: { "X-Goog-Api-Key": apiKey },
      redirect: "follow",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      return res.status(502).json({ message: "Hospital photo is temporarily unavailable." });
    }
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      return res.status(502).json({ message: "Photo provider returned an unsupported response." });
    }
    res.set("Content-Type", contentType);
    res.set("Cache-Control", "public, max-age=3600");
    const bytes = Buffer.from(await response.arrayBuffer());
    return res.status(200).send(bytes);
  } catch (error) {
    console.error("Hospital photo request failed:", error.message);
    return res.status(502).json({ message: "Could not load this hospital photo." });
  }
}
