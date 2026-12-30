import { NextRequest, NextResponse } from "next/server";
import {
  inferRegionFromCoords,
  searchLocalIndiaLocations,
} from "@/lib/india-locations";

export const dynamic = "force-dynamic";

export interface SuggestedLocation {
  name: string;
  state: string;
  region: "North" | "South" | "East" | "West";
  lat: number;
  lng: number;
  kind: string;
  source: "local" | "osm";
}

// Lightweight in-memory cache (per server instance) to stay polite to OpenStreetMap Nominatim
const queryCache = new Map<string, { expires: number; results: SuggestedLocation[] }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

interface NominatimRow {
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  address?: {
    city?: string;
    town?: string;
    county?: string;
    state_district?: string;
    state?: string;
  };
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() || "";
  const localMatches: SuggestedLocation[] = searchLocalIndiaLocations(q, q.length === 0 ? 800 : 120).map((l) => ({
    name: l.name,
    state: l.state,
    region: l.region,
    lat: l.lat,
    lng: l.lng,
    kind: l.kind,
    source: "local",
  }));

  if (q.length < 3) {
    return NextResponse.json({ results: localMatches });
  }

  const cacheKey = q.toLowerCase();
  const cached = queryCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return NextResponse.json({ results: cached.results });
  }

  // Live all-India Nominatim lookup for any district, town, or industrial hub across India
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=8&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "TransitOps-Fleet-Command/2.0 (educational hackathon demo)",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ results: localMatches });
    }

    const rows = (await res.json()) as NominatimRow[];
    const seen = new Set(localMatches.map((m) => m.name.toLowerCase()));
    const osmMatches: SuggestedLocation[] = [];

    for (const row of rows) {
      if (!row.lat || !row.lon) continue;
      const lat = Number(row.lat);
      const lng = Number(row.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const label =
        row.address?.city ||
        row.address?.town ||
        row.address?.state_district ||
        row.address?.county ||
        row.name ||
        row.display_name?.split(",")[0] ||
        "";
      const cleanName = label.trim();
      const state = row.address?.state?.trim() || "India";
      if (!cleanName || seen.has(cleanName.toLowerCase())) continue;
      seen.add(cleanName.toLowerCase());

      osmMatches.push({
        name: cleanName,
        state,
        region: inferRegionFromCoords(lat, lng),
        lat,
        lng,
        kind: row.address?.state_district === cleanName ? "District" : "Location",
        source: "osm",
      });
    }

    const merged = [...localMatches, ...osmMatches];
    queryCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, results: merged });
    return NextResponse.json({ results: merged });
  } catch {
    return NextResponse.json({ results: localMatches });
  } finally {
    clearTimeout(timer);
  }
}
