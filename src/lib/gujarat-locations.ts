// Complete catalog of all 33 districts of Gujarat plus major logistics/port hubs.
// Used for instant offline autocomplete, region inference, and highway distance estimation.

export type GujaratRegion = "North" | "South" | "East" | "West";

export interface LocationEntry {
  name: string;
  district: string;
  region: GujaratRegion;
  lat: number;
  lng: number;
  kind: "District HQ" | "Port / Hub" | "Industrial Zone";
  aliases?: string[];
}

export const GUJARAT_LOCATIONS: LocationEntry[] = [
  // NORTH GUJARAT (8 Districts + key hubs)
  { name: "Ahmedabad", district: "Ahmedabad", region: "North", lat: 23.0225, lng: 72.5714, kind: "District HQ", aliases: ["amd", "ahmedabad hub", "ahmadabad"] },
  { name: "Gandhinagar", district: "Gandhinagar", region: "North", lat: 23.2156, lng: 72.6369, kind: "District HQ", aliases: ["gandhinagar depot", "hq depot", "gandhinagar hq"] },
  { name: "Mehsana", district: "Mehsana", region: "North", lat: 23.5880, lng: 72.3693, kind: "District HQ", aliases: ["mahesana", "mehsana hub"] },
  { name: "Patan", district: "Patan", region: "North", lat: 23.8493, lng: 72.1266, kind: "District HQ" },
  { name: "Palanpur (Banaskantha)", district: "Banaskantha", region: "North", lat: 24.1724, lng: 72.4346, kind: "District HQ", aliases: ["palanpur", "banaskantha"] },
  { name: "Himatnagar (Sabarkantha)", district: "Sabarkantha", region: "North", lat: 23.5977, lng: 72.9698, kind: "District HQ", aliases: ["himmatnagar", "himatnagar", "sabarkantha"] },
  { name: "Modasa (Aravalli)", district: "Aravalli", region: "North", lat: 23.4628, lng: 73.2988, kind: "District HQ", aliases: ["modasa", "aravalli"] },
  { name: "Vatva Industrial, Ahmedabad", district: "Ahmedabad", region: "North", lat: 22.9614, lng: 72.6327, kind: "Industrial Zone", aliases: ["vatva", "vatva gidc"] },
  { name: "Sanand Warehouse, Ahmedabad", district: "Ahmedabad", region: "North", lat: 22.9922, lng: 72.3816, kind: "Industrial Zone", aliases: ["sanand", "sanand gidc"] },
  { name: "Kalol Depot, Gandhinagar", district: "Gandhinagar", region: "North", lat: 23.2450, lng: 72.4970, kind: "Industrial Zone", aliases: ["kalol"] },
  { name: "Mansa, Gandhinagar", district: "Gandhinagar", region: "North", lat: 23.4280, lng: 72.6580, kind: "Industrial Zone", aliases: ["mansa"] },
  { name: "Kadi, Mehsana", district: "Mehsana", region: "North", lat: 23.2974, lng: 72.3338, kind: "Industrial Zone", aliases: ["kadi"] },
  { name: "Idar, Sabarkantha", district: "Sabarkantha", region: "North", lat: 23.8333, lng: 73.0000, kind: "Industrial Zone", aliases: ["idar"] },

  // EAST / CENTRAL GUJARAT (8 Districts)
  { name: "Vadodara (Baroda)", district: "Vadodara", region: "East", lat: 22.3072, lng: 73.1812, kind: "District HQ", aliases: ["vadodara", "baroda", "baroda terminal"] },
  { name: "Anand", district: "Anand", region: "East", lat: 22.5645, lng: 72.9289, kind: "District HQ", aliases: ["anand food park"] },
  { name: "Nadiad (Kheda)", district: "Kheda", region: "East", lat: 22.6916, lng: 72.8634, kind: "District HQ", aliases: ["nadiad", "kheda", "nadiad gidc"] },
  { name: "Godhra (Panchmahal)", district: "Panchmahal", region: "East", lat: 22.7788, lng: 73.6143, kind: "District HQ", aliases: ["godhra", "panchmahal", "godhra junction"] },
  { name: "Dahod", district: "Dahod", region: "East", lat: 22.8376, lng: 74.2531, kind: "District HQ", aliases: ["dahod warehouse"] },
  { name: "Lunawada (Mahisagar)", district: "Mahisagar", region: "East", lat: 23.1286, lng: 73.6130, kind: "District HQ", aliases: ["lunawada", "mahisagar"] },
  { name: "Chhota Udaipur", district: "Chhota Udaipur", region: "East", lat: 22.3056, lng: 74.0110, kind: "District HQ", aliases: ["chhotaudepur", "chhota udepur"] },
  { name: "Rajpipla (Narmada)", district: "Narmada", region: "East", lat: 21.8691, lng: 73.5030, kind: "District HQ", aliases: ["rajpipla", "narmada", "kevadia", "ekta nagar"] },

  // SOUTH GUJARAT (6 Districts + key industrial zones)
  { name: "Surat", district: "Surat", region: "South", lat: 21.1702, lng: 72.8311, kind: "District HQ", aliases: ["surat hub"] },
  { name: "Bharuch", district: "Bharuch", region: "South", lat: 21.7051, lng: 72.9959, kind: "District HQ", aliases: ["bharuch chemical"] },
  { name: "Navsari", district: "Navsari", region: "South", lat: 20.9467, lng: 72.9520, kind: "District HQ" },
  { name: "Valsad", district: "Valsad", region: "South", lat: 20.5992, lng: 72.9342, kind: "District HQ", aliases: ["valsad gidc"] },
  { name: "Vyara (Tapi)", district: "Tapi", region: "South", lat: 21.1112, lng: 73.3948, kind: "District HQ", aliases: ["vyara", "tapi"] },
  { name: "Ahwa (Dang)", district: "Dang", region: "South", lat: 20.7556, lng: 73.6860, kind: "District HQ", aliases: ["ahwa", "dang", "dangs", "saputara"] },
  { name: "Ankleshwar GIDC, Bharuch", district: "Bharuch", region: "South", lat: 21.6264, lng: 73.0152, kind: "Industrial Zone", aliases: ["ankleshwar"] },
  { name: "Vapi Industrial Zone, Valsad", district: "Valsad", region: "South", lat: 20.3893, lng: 72.9106, kind: "Industrial Zone", aliases: ["vapi"] },
  { name: "Hazira Port, Surat", district: "Surat", region: "South", lat: 21.1066, lng: 72.6468, kind: "Port / Hub", aliases: ["hazira"] },

  // WEST / SAURASHTRA & KUTCH (11 Districts + major ports)
  { name: "Rajkot", district: "Rajkot", region: "West", lat: 22.3039, lng: 70.8022, kind: "District HQ", aliases: ["rajkot yard"] },
  { name: "Bhavnagar", district: "Bhavnagar", region: "West", lat: 21.7645, lng: 72.1519, kind: "District HQ", aliases: ["bhavnagar depot"] },
  { name: "Jamnagar", district: "Jamnagar", region: "West", lat: 22.4707, lng: 70.0577, kind: "District HQ", aliases: ["jamnagar refinery"] },
  { name: "Junagadh", district: "Junagadh", region: "West", lat: 21.5222, lng: 70.4579, kind: "District HQ", aliases: ["junagadh depot"] },
  { name: "Somnath (Gir Somnath)", district: "Gir Somnath", region: "West", lat: 20.8880, lng: 70.4012, kind: "District HQ", aliases: ["somnath", "gir somnath", "veraval", "prabhas patan"] },
  { name: "Porbandar", district: "Porbandar", region: "West", lat: 21.6417, lng: 69.6293, kind: "District HQ", aliases: ["porbandar terminal"] },
  { name: "Morbi", district: "Morbi", region: "West", lat: 22.8173, lng: 70.8377, kind: "District HQ", aliases: ["morbi ceramic hub"] },
  { name: "Surendranagar", district: "Surendranagar", region: "West", lat: 22.7281, lng: 71.6371, kind: "District HQ" },
  { name: "Amreli", district: "Amreli", region: "West", lat: 21.6032, lng: 71.2221, kind: "District HQ" },
  { name: "Botad", district: "Botad", region: "West", lat: 22.1695, lng: 71.6660, kind: "District HQ" },
  { name: "Dwarka (Devbhumi Dwarka)", district: "Devbhumi Dwarka", region: "West", lat: 22.2442, lng: 68.9685, kind: "District HQ", aliases: ["dwarka", "khambhalia", "devbhumi dwarka"] },
  { name: "Bhuj (Kutch)", district: "Kutch", region: "West", lat: 23.2420, lng: 69.6669, kind: "District HQ", aliases: ["bhuj", "kutch", "kachchh"] },
  { name: "Gandhidham, Kutch", district: "Kutch", region: "West", lat: 23.0753, lng: 70.1337, kind: "Port / Hub", aliases: ["gandhidham", "kandla"] },
  { name: "Mundra Port, Kutch", district: "Kutch", region: "West", lat: 22.8395, lng: 69.7213, kind: "Port / Hub", aliases: ["mundra", "mundra port"] },
  { name: "Pipavav Port, Amreli", district: "Amreli", region: "West", lat: 20.9182, lng: 71.5036, kind: "Port / Hub", aliases: ["pipavav"] },
  { name: "Alang Ship Yard, Bhavnagar", district: "Bhavnagar", region: "West", lat: 21.4044, lng: 72.1942, kind: "Port / Hub", aliases: ["alang"] },
  { name: "Jetpur, Rajkot", district: "Rajkot", region: "West", lat: 21.7510, lng: 70.6186, kind: "Industrial Zone", aliases: ["jetpur", "jetpur textiles"] },
];

export const DISTRICT_COUNT = new Set(GUJARAT_LOCATIONS.map((l) => l.district)).size;

function normalize(input: string): string {
  return input.trim().toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
}

export function findGujaratLocation(query: string): LocationEntry | null {
  const q = normalize(query);
  if (!q) return null;

  // 1. Exact name match
  const exact = GUJARAT_LOCATIONS.find((l) => normalize(l.name) === q);
  if (exact) return exact;

  // 2. Exact district or alias match
  const aliasMatch = GUJARAT_LOCATIONS.find(
    (l) =>
      normalize(l.district) === q ||
      (l.aliases?.some((a) => normalize(a) === q) ?? false)
  );
  if (aliasMatch) return aliasMatch;

  // 3. Substring match on meaningful query (>= 3 chars)
  if (q.length >= 3) {
    const partial = GUJARAT_LOCATIONS.find(
      (l) =>
        normalize(l.name).includes(q) ||
        q.includes(normalize(l.district)) ||
        (l.aliases?.some((a) => q.includes(normalize(a)) || normalize(a).includes(q)) ?? false)
    );
    if (partial) return partial;
  }

  return null;
}

// Haversine great-circle distance (km) adjusted by Gujarat highway road factor (~1.24x)
const ROAD_FACTOR = 1.24;
const AVG_FREIGHT_SPEED_KMH = 52;

export function haversineRoadDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const straightKm = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));

  if (straightKm < 1) return 1;
  return Math.max(5, Math.round(straightKm * ROAD_FACTOR));
}

export function formatEtaFromDistance(distanceKm: number, avgSpeedKmh = AVG_FREIGHT_SPEED_KMH): string {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return "Awaiting route";
  const totalMinutes = Math.max(15, Math.round((distanceKm / avgSpeedKmh) * 60 / 5) * 5);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export interface AutoDistanceResult {
  distanceKm: number;
  eta: string;
  sourceLocation: LocationEntry;
  destinationLocation: LocationEntry;
  method: "district-estimate";
}

export function estimateGujaratRouteDistance(
  sourceText: string,
  destinationText: string
): AutoDistanceResult | null {
  const from = findGujaratLocation(sourceText);
  const to = findGujaratLocation(destinationText);
  if (!from || !to) return null;
  if (from.name === to.name) return null;

  const distanceKm = haversineRoadDistanceKm(from, to);
  return {
    distanceKm,
    eta: formatEtaFromDistance(distanceKm),
    sourceLocation: from,
    destinationLocation: to,
    method: "district-estimate",
  };
}
