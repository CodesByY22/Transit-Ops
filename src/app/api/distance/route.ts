import { NextRequest, NextResponse } from "next/server";
import {
  formatEtaFromDistance,
  haversineRoadDistanceKm,
} from "@/lib/gujarat-locations";
import { findIndiaLocation, inferRegionFromCoords } from "@/lib/india-locations";

export const dynamic = "force-dynamic";

interface GeocodeCoord {
  lat: number;
  lng: number;
  displayName: string;
}

async function geocodePlace(query: string): Promise<GeocodeCoord | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "TransitOps-Fleet-Command/2.0 (educational hackathon demo)" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as { lat?: string; lon?: string; display_name?: string }[];
    const first = rows?.[0];
    if (!first?.lat || !first?.lon) return null;
    return {
      lat: Number(first.lat),
      lng: Number(first.lon),
      displayName: first.display_name || query,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOsrmRoadRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<{ distanceKm: number; durationMin: number } | null> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      code?: string;
      routes?: { distance?: number; duration?: number }[];
    };
    const route = json.routes?.[0];
    if (json.code !== "Ok" || !route?.distance || !route?.duration) return null;
    return {
      distanceKm: Math.max(1, Math.round(route.distance / 1000)),
      // Adjust car routing duration (+18%) for realistic commercial freight truck speed
      durationMin: Math.max(15, Math.round((route.duration / 60) * 1.18)),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function formatMinutes(totalMin: number): string {
  const rounded = Math.max(15, Math.round(totalMin / 5) * 5);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const source = sp.get("source")?.trim() || "";
  const destination = sp.get("destination")?.trim() || "";

  const fromLat = sp.get("fromLat") ? Number(sp.get("fromLat")) : null;
  const fromLng = sp.get("fromLng") ? Number(sp.get("fromLng")) : null;
  const toLat = sp.get("toLat") ? Number(sp.get("toLat")) : null;
  const toLng = sp.get("toLng") ? Number(sp.get("toLng")) : null;

  let fromCoord: { lat: number; lng: number; region?: string } | null =
    fromLat !== null && fromLng !== null && Number.isFinite(fromLat) && Number.isFinite(fromLng)
      ? { lat: fromLat, lng: fromLng, region: inferRegionFromCoords(fromLat, fromLng) }
      : null;

  let toCoord: { lat: number; lng: number; region?: string } | null =
    toLat !== null && toLng !== null && Number.isFinite(toLat) && Number.isFinite(toLng)
      ? { lat: toLat, lng: toLng, region: inferRegionFromCoords(toLat, toLng) }
      : null;

  if (!fromCoord && source) {
    const local = findIndiaLocation(source);
    if (local) fromCoord = { lat: local.lat, lng: local.lng, region: local.region };
  }
  if (!toCoord && destination) {
    const local = findIndiaLocation(destination);
    if (local) toCoord = { lat: local.lat, lng: local.lng, region: local.region };
  }

  if (!fromCoord && source) {
    const geo = await geocodePlace(source);
    if (geo) fromCoord = { lat: geo.lat, lng: geo.lng, region: inferRegionFromCoords(geo.lat, geo.lng) };
  }
  if (!toCoord && destination) {
    const geo = await geocodePlace(destination);
    if (geo) toCoord = { lat: geo.lat, lng: geo.lng, region: inferRegionFromCoords(geo.lat, geo.lng) };
  }

  if (!fromCoord || !toCoord) {
    return NextResponse.json(
      { error: "Could not resolve one or both Indian locations." },
      { status: 404 }
    );
  }

  const road = await fetchOsrmRoadRoute(fromCoord, toCoord);
  if (road) {
    return NextResponse.json({
      distanceKm: road.distanceKm,
      eta: formatMinutes(road.durationMin),
      region: fromCoord.region,
      method: "osrm-road",
      label: "Real road route (OSRM)",
    });
  }

  const fallbackKm = haversineRoadDistanceKm(fromCoord, toCoord);
  return NextResponse.json({
    distanceKm: fallbackKm,
    eta: formatEtaFromDistance(fallbackKm),
    region: fromCoord.region,
    method: "highway-estimate",
    label: "Highway estimate (coords)",
  });
}
