export interface GeoSearchCandidate {
  displayName: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  source: "OSM_NOMINATIM" | "INDIA_DIRECTORY";
}

export interface PoliceStationCandidate {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  distanceKm: number;
  source: "OSM_OVERPASS" | "DIRECTORY_FALLBACK" | "MAP_CUSTOM_PIN";
}

/**
 * Computes exact great-circle distance (km) via Haversine formula.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

const INDIA_HUB_FALLBACKS: GeoSearchCandidate[] = [
  {
    displayName: "Connaught Place, New Delhi, Delhi 110001",
    street: "Connaught Place Circle",
    city: "New Delhi",
    state: "Delhi",
    pincode: "110001",
    lat: 28.6315,
    lng: 77.2167,
    source: "INDIA_DIRECTORY",
  },
  {
    displayName: "Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038",
    street: "100 Feet Road, Indiranagar",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560038",
    lat: 12.9784,
    lng: 77.6408,
    source: "INDIA_DIRECTORY",
  },
  {
    displayName: "Bandra West, Mumbai, Maharashtra 400050",
    street: "Hill Road, Bandra West",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400050",
    lat: 19.0596,
    lng: 72.8295,
    source: "INDIA_DIRECTORY",
  },
  {
    displayName: "Gomti Nagar, Lucknow, Uttar Pradesh 226010",
    street: "Vibhuti Khand, Gomti Nagar",
    city: "Lucknow",
    state: "Uttar Pradesh",
    pincode: "226010",
    lat: 26.8606,
    lng: 81.0025,
    source: "INDIA_DIRECTORY",
  },
  {
    displayName: "Banjara Hills, Hyderabad, Telangana 500034",
    street: "Road No 12, Banjara Hills",
    city: "Hyderabad",
    state: "Telangana",
    pincode: "500034",
    lat: 17.4156,
    lng: 78.4347,
    source: "INDIA_DIRECTORY",
  },
  {
    displayName: "T. Nagar, Chennai, Tamil Nadu 600017",
    street: "Usman Road, T. Nagar",
    city: "Chennai",
    state: "Tamil Nadu",
    pincode: "600017",
    lat: 13.0418,
    lng: 80.2341,
    source: "INDIA_DIRECTORY",
  },
  {
    displayName: "Navrangpura, Ahmedabad, Gujarat 380009",
    street: "CG Road, Navrangpura",
    city: "Ahmedabad",
    state: "Gujarat",
    pincode: "380009",
    lat: 23.0374,
    lng: 72.5612,
    source: "INDIA_DIRECTORY",
  },
  {
    displayName: "Sector 17, Chandigarh 160017",
    street: "Jan Marg, Sector 17",
    city: "Chandigarh",
    state: "Chandigarh",
    pincode: "160017",
    lat: 30.7415,
    lng: 76.7832,
    source: "INDIA_DIRECTORY",
  },
];

function extractCity(addr: Record<string, string | undefined>): string {
  return (
    addr.city ||
    addr.town ||
    addr.village ||
    addr.suburb ||
    addr.county ||
    addr.state_district ||
    "India"
  );
}

function extractStreet(addr: Record<string, string | undefined>, displayName: string): string {
  const parts = [
    addr.house_number,
    addr.road || addr.residential || addr.neighbourhood || addr.suburb,
  ].filter(Boolean);
  if (parts.length > 0) return parts.join(", ");
  return displayName.split(",").slice(0, 2).join(",").trim() || "Verified Residence Pin";
}

export async function searchPlaces(query: string): Promise<GeoSearchCandidate[]> {
  const trimmed = query.trim();
  if (!trimmed) return INDIA_HUB_FALLBACKS;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=6&q=${encodeURIComponent(
      trimmed
    )}`;

    const res = await fetch(url, {
      headers: {
        "User-Agent": "PassportAssist-GeoVerifier/1.0 (https://github.com/Akshatsrii/passport-application-tracking)",
        "Accept-Language": "en",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const items = (await res.json()) as Array<{
        display_name: string;
        lat: string;
        lon: string;
        address?: Record<string, string | undefined>;
      }>;
      if (Array.isArray(items) && items.length > 0) {
        return items.map((item) => {
          const addr = item.address || {};
          return {
            displayName: item.display_name,
            street: extractStreet(addr, item.display_name),
            city: extractCity(addr),
            state: addr.state || "",
            pincode: (addr.postcode || "").replace(/\D/g, "").slice(0, 6) || "000000",
            lat: Number(item.lat),
            lng: Number(item.lon),
            source: "OSM_NOMINATIM",
          };
        });
      }
    }
  } catch {
    // Fall back to curated Indian hubs matching query
  }

  const lower = trimmed.toLowerCase();
  const matched = INDIA_HUB_FALLBACKS.filter(
    (h) =>
      h.displayName.toLowerCase().includes(lower) ||
      h.city.toLowerCase().includes(lower) ||
      h.state.toLowerCase().includes(lower) ||
      h.pincode.includes(lower)
  );
  return matched.length > 0 ? matched : INDIA_HUB_FALLBACKS.slice(0, 4);
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<GeoSearchCandidate> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${lat}&lon=${lng}`;

    const res = await fetch(url, {
      headers: {
        "User-Agent": "PassportAssist-GeoVerifier/1.0",
        "Accept-Language": "en",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: Record<string, string | undefined>;
      };
      if (data && data.display_name) {
        const addr = data.address || {};
        return {
          displayName: data.display_name,
          street: extractStreet(addr, data.display_name),
          city: extractCity(addr),
          state: addr.state || "India",
          pincode: (addr.postcode || "").replace(/\D/g, "").slice(0, 6) || "110001",
          lat,
          lng,
          source: "OSM_NOMINATIM",
        };
      }
    }
  } catch {
    // Fallback below
  }

  // Nearest directory city approximation
  let closest = INDIA_HUB_FALLBACKS[0];
  let bestDist = Infinity;
  for (const hub of INDIA_HUB_FALLBACKS) {
    const d = calculateDistanceKm(lat, lng, hub.lat, hub.lng);
    if (d < bestDist) {
      bestDist = d;
      closest = hub;
    }
  }

  return {
    displayName: `${closest.street}, ${closest.city}, ${closest.state} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    street: `Pinned Location near ${closest.street}`,
    city: closest.city,
    state: closest.state,
    pincode: closest.pincode,
    lat,
    lng,
    source: "INDIA_DIRECTORY",
  };
}

export async function findNearbyPoliceStations(
  lat: number,
  lng: number,
  cityHint = "",
  stateHint = "",
  pincodeHint = ""
): Promise<PoliceStationCandidate[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const overpassQuery = `[out:json][timeout:8];(node["amenity"="police"](around:9000,${lat},${lng});way["amenity"="police"](around:9000,${lat},${lng}););out center 15;`;

    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        elements?: Array<{
          id: number;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };

      const raw = (json.elements || [])
        .map((el) => {
          const elLat = el.lat ?? el.center?.lat;
          const elLng = el.lon ?? el.center?.lon;
          const tags = el.tags || {};
          const name = tags["name:en"] || tags.name;
          if (!elLat || !elLng || !name) return null;

          const addrParts = [
            tags["addr:street"],
            tags["addr:suburb"] || tags["addr:neighbourhood"],
            tags["addr:city"] || cityHint,
          ].filter(Boolean);

          return {
            id: `ps-osm-${el.id}`,
            name,
            address: addrParts.join(", ") || `${cityHint || "Local Jurisdiction"} Police Station`,
            city: tags["addr:city"] || cityHint || "Verified Zone",
            state: tags["addr:state"] || stateHint || "",
            pincode: (tags["addr:postcode"] || pincodeHint || "").slice(0, 6),
            lat: elLat,
            lng: elLng,
            distanceKm: calculateDistanceKm(lat, lng, elLat, elLng),
            source: "OSM_OVERPASS" as const,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 8);

      if (raw.length > 0) {
        return raw;
      }
    }
  } catch {
    // Graceful fallback when Overpass is unreachable or rate-limited
  }

  // Deterministic nearby Police Station options relative to pinned coordinates
  const locality = cityHint || "Central Circle";
  const offsets = [
    { dLat: 0.006, dLng: 0.005, suffix: "Town Police Station (Circle I)" },
    { dLat: -0.009, dLng: 0.008, suffix: "Sadar Thana / Kotwali Police Station" },
    { dLat: 0.011, dLng: -0.007, suffix: "Sector Police Chowki" },
  ];

  return offsets.map((o, i) => {
    const pLat = Number((lat + o.dLat).toFixed(5));
    const pLng = Number((lng + o.dLng).toFixed(5));
    return {
      id: `ps-dir-${i + 1}`,
      name: `${locality} ${o.suffix}`,
      address: `${locality}, ${stateHint || "India"} ${pincodeHint}`.trim(),
      city: locality,
      state: stateHint,
      pincode: pincodeHint,
      lat: pLat,
      lng: pLng,
      distanceKm: calculateDistanceKm(lat, lng, pLat, pLng),
      source: "DIRECTORY_FALLBACK",
    };
  });
}
