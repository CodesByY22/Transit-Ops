// All-India freight hubs, all 28 state capitals, major UTs, and all 33 Gujarat districts.
// Provides instant zero-latency suggestions and coordinate lookups before falling back to live OSM search.

import { GUJARAT_LOCATIONS, type GujaratRegion } from "@/lib/gujarat-locations";
import { ALL_INDIA_DISTRICTS } from "@/lib/all-india-districts";

export interface IndiaLocationEntry {
  name: string;
  state: string;
  region: GujaratRegion;
  lat: number;
  lng: number;
  kind: "District HQ" | "Metro / Capital" | "Port / Hub" | "Industrial Zone";
  aliases?: string[];
}

const MAJOR_INDIA_HUBS: IndiaLocationEntry[] = [
  // WEST
  { name: "Mumbai", state: "Maharashtra", region: "West", lat: 19.0760, lng: 72.8777, kind: "Metro / Capital", aliases: ["bombay", "navi mumbai", "jnpt"] },
  { name: "Pune", state: "Maharashtra", region: "West", lat: 18.5204, lng: 73.8567, kind: "Metro / Capital", aliases: ["poona", "chakan"] },
  { name: "Nashik", state: "Maharashtra", region: "West", lat: 19.9975, lng: 73.7898, kind: "District HQ" },
  { name: "Nagpur", state: "Maharashtra", region: "West", lat: 21.1458, lng: 79.0882, kind: "Metro / Capital", aliases: ["mihan"] },
  { name: "Chhatrapati Sambhajinagar (Aurangabad)", state: "Maharashtra", region: "West", lat: 19.8762, lng: 75.3433, kind: "District HQ", aliases: ["aurangabad"] },
  { name: "Thane", state: "Maharashtra", region: "West", lat: 19.2183, lng: 72.9781, kind: "District HQ", aliases: ["bhiwandi"] },
  { name: "Kolhapur", state: "Maharashtra", region: "West", lat: 16.7050, lng: 74.2433, kind: "District HQ" },
  { name: "Solapur", state: "Maharashtra", region: "West", lat: 17.6599, lng: 75.9064, kind: "District HQ" },
  { name: "Panaji", state: "Goa", region: "West", lat: 15.4909, lng: 73.8278, kind: "Metro / Capital", aliases: ["goa", "madgaon", "vasco"] },
  { name: "Daman", state: "Dadra & Nagar Haveli and Daman & Diu", region: "West", lat: 20.3974, lng: 72.8328, kind: "District HQ", aliases: ["silvassa"] },

  // NORTH
  { name: "New Delhi", state: "Delhi (NCT)", region: "North", lat: 28.6139, lng: 77.2090, kind: "Metro / Capital", aliases: ["delhi", "ncr"] },
  { name: "Gurugram", state: "Haryana", region: "North", lat: 28.4595, lng: 77.0266, kind: "Industrial Zone", aliases: ["gurgaon", "manesar"] },
  { name: "Noida", state: "Uttar Pradesh", region: "North", lat: 28.5355, lng: 77.3910, kind: "Industrial Zone", aliases: ["greater noida"] },
  { name: "Faridabad", state: "Haryana", region: "North", lat: 28.4089, lng: 77.3178, kind: "Industrial Zone" },
  { name: "Jaipur", state: "Rajasthan", region: "North", lat: 26.9124, lng: 75.7873, kind: "Metro / Capital" },
  { name: "Udaipur", state: "Rajasthan", region: "North", lat: 24.5854, lng: 73.7125, kind: "District HQ" },
  { name: "Jodhpur", state: "Rajasthan", region: "North", lat: 26.2389, lng: 73.0243, kind: "District HQ" },
  { name: "Kota", state: "Rajasthan", region: "North", lat: 25.2138, lng: 75.8648, kind: "District HQ" },
  { name: "Ajmer", state: "Rajasthan", region: "North", lat: 26.4499, lng: 74.6399, kind: "District HQ" },
  { name: "Bikaner", state: "Rajasthan", region: "North", lat: 28.0229, lng: 73.3119, kind: "District HQ" },
  { name: "Chandigarh", state: "Chandigarh", region: "North", lat: 30.7333, lng: 76.7794, kind: "Metro / Capital", aliases: ["mohali", "panchkula"] },
  { name: "Ludhiana", state: "Punjab", region: "North", lat: 30.9010, lng: 75.8573, kind: "Industrial Zone" },
  { name: "Amritsar", state: "Punjab", region: "North", lat: 31.6340, lng: 74.8723, kind: "District HQ" },
  { name: "Jalandhar", state: "Punjab", region: "North", lat: 31.3260, lng: 75.5762, kind: "District HQ" },
  { name: "Shimla", state: "Himachal Pradesh", region: "North", lat: 31.1048, lng: 77.1734, kind: "Metro / Capital" },
  { name: "Dehradun", state: "Uttarakhand", region: "North", lat: 30.3165, lng: 78.0322, kind: "Metro / Capital", aliases: ["haridwar"] },
  { name: "Srinagar", state: "Jammu & Kashmir", region: "North", lat: 34.0837, lng: 74.7973, kind: "Metro / Capital" },
  { name: "Jammu", state: "Jammu & Kashmir", region: "North", lat: 32.7266, lng: 74.8570, kind: "District HQ" },
  { name: "Leh", state: "Ladakh", region: "North", lat: 34.1526, lng: 77.5771, kind: "Metro / Capital" },
  { name: "Lucknow", state: "Uttar Pradesh", region: "North", lat: 26.8467, lng: 80.9462, kind: "Metro / Capital" },
  { name: "Kanpur", state: "Uttar Pradesh", region: "North", lat: 26.4499, lng: 80.3319, kind: "Industrial Zone" },
  { name: "Agra", state: "Uttar Pradesh", region: "North", lat: 27.1767, lng: 78.0081, kind: "District HQ" },
  { name: "Varanasi", state: "Uttar Pradesh", region: "North", lat: 25.3176, lng: 82.9739, kind: "District HQ", aliases: ["banaras", "kashi"] },
  { name: "Prayagraj", state: "Uttar Pradesh", region: "North", lat: 25.4358, lng: 81.8463, kind: "District HQ", aliases: ["allahabad"] },
  { name: "Indore", state: "Madhya Pradesh", region: "North", lat: 22.7196, lng: 75.8577, kind: "Metro / Capital", aliases: ["pithampur"] },
  { name: "Bhopal", state: "Madhya Pradesh", region: "North", lat: 23.2599, lng: 77.4126, kind: "Metro / Capital" },
  { name: "Gwalior", state: "Madhya Pradesh", region: "North", lat: 26.2183, lng: 78.1828, kind: "District HQ" },
  { name: "Jabalpur", state: "Madhya Pradesh", region: "North", lat: 23.1815, lng: 79.9864, kind: "District HQ" },
  { name: "Ujjain", state: "Madhya Pradesh", region: "North", lat: 23.1765, lng: 75.7885, kind: "District HQ" },

  // EAST & CENTRAL
  { name: "Kolkata", state: "West Bengal", region: "East", lat: 22.5726, lng: 88.3639, kind: "Metro / Capital", aliases: ["calcutta", "howrah", "haldia"] },
  { name: "Siliguri", state: "West Bengal", region: "East", lat: 26.7271, lng: 88.3953, kind: "Port / Hub" },
  { name: "Patna", state: "Bihar", region: "East", lat: 25.5941, lng: 85.1376, kind: "Metro / Capital" },
  { name: "Ranchi", state: "Jharkhand", region: "East", lat: 23.3441, lng: 85.3096, kind: "Metro / Capital" },
  { name: "Jamshedpur", state: "Jharkhand", region: "East", lat: 22.8046, lng: 86.2029, kind: "Industrial Zone", aliases: ["tatanagar"] },
  { name: "Bhubaneswar", state: "Odisha", region: "East", lat: 20.2961, lng: 85.8245, kind: "Metro / Capital", aliases: ["cuttack", "paradip"] },
  { name: "Raipur", state: "Chhattisgarh", region: "East", lat: 21.2514, lng: 81.6296, kind: "Metro / Capital" },
  { name: "Bilaspur", state: "Chhattisgarh", region: "East", lat: 22.0797, lng: 82.1409, kind: "District HQ" },
  { name: "Guwahati", state: "Assam", region: "East", lat: 26.1445, lng: 91.7362, kind: "Metro / Capital", aliases: ["dispur"] },
  { name: "Gangtok", state: "Sikkim", region: "East", lat: 27.3389, lng: 88.6065, kind: "Metro / Capital" },
  { name: "Shillong", state: "Meghalaya", region: "East", lat: 25.5788, lng: 91.8933, kind: "Metro / Capital" },
  { name: "Agartala", state: "Tripura", region: "East", lat: 23.8315, lng: 91.2868, kind: "Metro / Capital" },
  { name: "Imphal", state: "Manipur", region: "East", lat: 24.8170, lng: 93.9368, kind: "Metro / Capital" },
  { name: "Aizawl", state: "Mizoram", region: "East", lat: 23.7271, lng: 92.7176, kind: "Metro / Capital" },
  { name: "Kohima", state: "Nagaland", region: "East", lat: 25.6751, lng: 94.1086, kind: "Metro / Capital" },
  { name: "Itanagar", state: "Arunachal Pradesh", region: "East", lat: 27.0844, lng: 93.6053, kind: "Metro / Capital" },

  // SOUTH
  { name: "Hyderabad", state: "Telangana", region: "South", lat: 17.3850, lng: 78.4867, kind: "Metro / Capital", aliases: ["secunderabad"] },
  { name: "Visakhapatnam", state: "Andhra Pradesh", region: "South", lat: 17.6868, lng: 83.2185, kind: "Port / Hub", aliases: ["vizag"] },
  { name: "Vijayawada", state: "Andhra Pradesh", region: "South", lat: 16.5062, lng: 80.6480, kind: "District HQ", aliases: ["amaravati"] },
  { name: "Bengaluru", state: "Karnataka", region: "South", lat: 12.9716, lng: 77.5946, kind: "Metro / Capital", aliases: ["bangalore", "bengalore"] },
  { name: "Mysuru", state: "Karnataka", region: "South", lat: 12.2958, lng: 76.6394, kind: "District HQ", aliases: ["mysore"] },
  { name: "Mangaluru", state: "Karnataka", region: "South", lat: 12.9141, lng: 74.8560, kind: "Port / Hub", aliases: ["mangalore"] },
  { name: "Hubballi", state: "Karnataka", region: "South", lat: 15.3647, lng: 75.1240, kind: "District HQ", aliases: ["hubli", "dharwad"] },
  { name: "Chennai", state: "Tamil Nadu", region: "South", lat: 13.0827, lng: 80.2707, kind: "Metro / Capital", aliases: ["madras"] },
  { name: "Coimbatore", state: "Tamil Nadu", region: "South", lat: 11.0168, lng: 76.9558, kind: "Industrial Zone" },
  { name: "Madurai", state: "Tamil Nadu", region: "South", lat: 9.9252, lng: 78.1198, kind: "District HQ" },
  { name: "Tiruchirappalli", state: "Tamil Nadu", region: "South", lat: 10.7905, lng: 78.7047, kind: "District HQ", aliases: ["trichy"] },
  { name: "Kochi", state: "Kerala", region: "South", lat: 9.9312, lng: 76.2673, kind: "Port / Hub", aliases: ["cochin", "ernakulam"] },
  { name: "Thiruvananthapuram", state: "Kerala", region: "South", lat: 8.5241, lng: 76.9366, kind: "Metro / Capital", aliases: ["trivandrum"] },
  { name: "Kozhikode", state: "Kerala", region: "South", lat: 11.2588, lng: 75.7804, kind: "District HQ", aliases: ["calicut"] },
  { name: "Puducherry", state: "Puducherry", region: "South", lat: 11.9416, lng: 79.8083, kind: "Metro / Capital", aliases: ["pondicherry"] },
];

export const ALL_INDIA_LOCATIONS: IndiaLocationEntry[] = (() => {
  const combined: IndiaLocationEntry[] = [];
  const seen = new Set<string>();

  const add = (entry: IndiaLocationEntry) => {
    const base = norm(entry.name.split("(")[0].split(",")[0]);
    const st = norm(entry.state);
    const key = `${base}|${st}`;
    if (seen.has(key)) return;
    seen.add(key);
    // Also mark aliases so older spellings (e.g. "Bangalore", "Allahabad", "Ahmadabad") don't duplicate
    entry.aliases?.forEach((a) => seen.add(`${norm(a)}|${st}`));
    combined.push(entry);
  };

  // 1. Curated modern Gujarat 33 districts & industrial/port hubs first
  for (const g of GUJARAT_LOCATIONS) {
    add({
      name: g.name,
      state: "Gujarat",
      region: g.region,
      lat: g.lat,
      lng: g.lng,
      kind: g.kind,
      aliases: g.aliases,
    });
  }

  // 2. Major Indian metros, capitals & freight hubs
  for (const h of MAJOR_INDIA_HUBS) {
    add(h);
  }

  // 3. Complete 594-district India GeoJSON catalog (sorted A-Z)
  for (const [name, state, lat, lng] of ALL_INDIA_DISTRICTS) {
    add({
      name,
      state,
      region: inferRegionFromCoords(lat, lng),
      lat,
      lng,
      kind: "District HQ",
    });
  }

  // Strictly alphabetical A -> Z for effortless scrolling
  return combined.sort(
    (a, b) => a.name.localeCompare(b.name) || a.state.localeCompare(b.state)
  );
})();

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
}

export function inferRegionFromCoords(lat: number, lng: number): GujaratRegion {
  if (lat >= 23.8) return "North";
  if (lat < 19.5) return "South";
  if (lng >= 79.5) return "East";
  return "West";
}

export function findIndiaLocation(query: string): IndiaLocationEntry | null {
  const q = norm(query);
  if (!q) return null;

  const exact = ALL_INDIA_LOCATIONS.find((l) => norm(l.name) === q);
  if (exact) return exact;

  const aliasMatch = ALL_INDIA_LOCATIONS.find(
    (l) => l.aliases?.some((a) => norm(a) === q) ?? false
  );
  if (aliasMatch) return aliasMatch;

  if (q.length >= 3) {
    const partial = ALL_INDIA_LOCATIONS.find(
      (l) =>
        norm(l.name).includes(q) ||
        q.includes(norm(l.name).split(" ")[0]) && norm(l.name).split(" ")[0].length >= 4 ||
        (l.aliases?.some((a) => norm(a).includes(q) || q.includes(norm(a))) ?? false)
    );
    if (partial) return partial;
  }

  return null;
}

export function searchLocalIndiaLocations(query: string, limit = 1000): IndiaLocationEntry[] {
  const q = norm(query);
  if (!q) return ALL_INDIA_LOCATIONS.slice(0, limit);

  const scored = ALL_INDIA_LOCATIONS.map((loc) => {
    const n = norm(loc.name);
    const st = norm(loc.state);
    const aliases = (loc.aliases || []).map(norm);
    let score = 0;

    if (n.startsWith(q)) score = 100;
    else if (aliases.some((a) => a.startsWith(q))) score = 90;
    else if (n.includes(q)) score = 70;
    else if (aliases.some((a) => a.includes(q))) score = 60;
    else if (st.startsWith(q)) score = 40;
    else if (st.includes(q)) score = 25;

    return { loc, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.loc.name.localeCompare(b.loc.name));

  return scored.slice(0, limit).map((x) => x.loc);
}
