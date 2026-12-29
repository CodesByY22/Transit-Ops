// Lightweight zero-dependency server-side input validation helpers.

export function parsePositiveNumber(raw: FormDataEntryValue | string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const n = Number(String(raw).trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function parseNonNegativeNumber(raw: FormDataEntryValue | string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (str === "") return 0;
  const n = Number(str);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export function parsePositiveInt(raw: FormDataEntryValue | string | null | undefined): number | null {
  const n = parsePositiveNumber(raw);
  if (n === null || !Number.isInteger(n)) return null;
  return n;
}

export function parseNonEmptyString(
  raw: FormDataEntryValue | string | null | undefined,
  maxLength = 160
): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s || s.length > maxLength) return null;
  return s;
}

export function parseValidDate(raw: FormDataEntryValue | string | null | undefined): Date | null {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export function isFutureDate(date: Date): boolean {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return date.getTime() > endOfToday.getTime();
}

export function isValidVehicleType(type: string): boolean {
  return ["Van", "Truck", "Mini"].includes(type);
}

export function isValidVehicleStatus(status: string): boolean {
  return ["Available", "On Trip", "In Shop", "Retired"].includes(status);
}

export function isValidDriverStatus(status: string): boolean {
  return ["Available", "On Trip", "Off Duty", "Suspended"].includes(status);
}

export function isValidLicenseCategory(cat: string): boolean {
  return ["LMV", "HMV"].includes(cat);
}

export function isValidRegion(region: string): boolean {
  return ["North", "South", "East", "West"].includes(region);
}
