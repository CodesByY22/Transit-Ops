import { NextRequest, NextResponse } from "next/server";
import {
  estimateGujaratRouteDistance,
  formatEtaFromDistance,
  haversineRoadDistanceKm,
} from "@/lib/gujarat-locations";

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
  const timer = setTimeout(() => controller.abort(), 5000);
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
      // Adjust car routing duration slightly (+18%) for commercial freight truck speed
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
  const source = request.nextUrl.searchParams.get("source")?.trim() || "";
  const destination = request.nextUrl.searchParams.get("destination")?.trim() || "";

  if (!source || !destination || source.toLowerCase() === destination.toLowerCase()) {
    return NextResponse.json({ error: "Enter two distinct locations." }, { status: 400 });
  }

  // 1. Check built-in Gujarat district coordinates first for fast OSRM driving route lookup
  const local = estimateGujaratRouteDistance(source, destination);
  if (local) {
    const road = await fetchOsrmRoadRoute(local.sourceLocation, local.destinationLocation);
    if (road) {
      return NextResponse.json({
        distanceKm: road.distanceKm,
        eta: formatMinutes(road.durationMin),
        region: local.sourceLocation.region,
        method: "osrm-road",
        label: "Real road route (OSRM)",
      });
    }
    return NextResponse.json({
      distanceKm: local.distanceKm,
      eta: local.eta,
      region: local.sourceLocation.region,
      method: "district-estimate",
      label: "Highway estimate (Gujarat district coords)",
    });
  }

  // 2. Fallback: Geocode arbitrary Indian cities via Nominatim + OSRM road route
  const [fromGeo, toGeo] = await Promise.all([geocodePlace(source), geocodePlace(destination)]);
  if (!fromGeo || !toGeo) {
    return NextResponse.json(
      { error: "Could not resolve one or both locations. Pick a Gujarat district or enter a valid city." },
      { status: 404 }
    );
  }

  const road = await fetchOsrmRoadRoute(fromGeo, toGeo);
  if (road) {
    return NextResponse.json({
      distanceKm: road.distanceKm,
      eta: formatMinutes(road.durationMin),
      method: "osrm-road",
      label: "Real road route (OSRM)",
    });
  }

  const fallbackKm = haversineRoadDistanceKm(fromGeo, toGeo);
  return NextResponse.json({
    distanceKm: fallbackKm,
    eta: formatEtaFromDistance(fallbackKm),
    method: "geocode-estimate",
    label: "Highway estimate (geocoded coords)",
  });
}
