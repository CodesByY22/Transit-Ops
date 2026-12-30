// Honest, zero-API-key Indian Driving Licence (MoRTH / RTO) format & policy validator.
// NOTE: This does NOT query Parivahan/Sarathi servers live. It validates structural
// MoRTH format, decodes State/UT + RTO code + issue year, and evaluates local DB compliance.

export const INDIAN_STATE_CODES: Record<string, string> = {
  AN: "Andaman & Nicobar",
  AP: "Andhra Pradesh",
  AR: "Arunachal Pradesh",
  AS: "Assam",
  BR: "Bihar",
  CG: "Chhattisgarh",
  CH: "Chandigarh",
  DD: "Daman & Diu",
  DL: "Delhi (NCT)",
  DN: "Dadra & Nagar Haveli",
  GA: "Goa",
  GJ: "Gujarat",
  HP: "Himachal Pradesh",
  HR: "Haryana",
  JH: "Jharkhand",
  JK: "Jammu & Kashmir",
  KA: "Karnataka",
  KL: "Kerala",
  LA: "Ladakh",
  LD: "Lakshadweep",
  MH: "Maharashtra",
  ML: "Meghalaya",
  MN: "Manipur",
  MP: "Madhya Pradesh",
  MZ: "Mizoram",
  NL: "Nagaland",
  OD: "Odisha",
  OR: "Odisha (Legacy)",
  PB: "Punjab",
  PY: "Puducherry",
  RJ: "Rajasthan",
  SK: "Sikkim",
  TN: "Tamil Nadu",
  TR: "Tripura",
  TS: "Telangana",
  TG: "Telangana",
  UK: "Uttarakhand",
  UP: "Uttar Pradesh",
  WB: "West Bengal",
};

// All 33+ Gujarat RTO district codes
export const GUJARAT_RTO_CODES: Record<string, string> = {
  "01": "Ahmedabad",
  "02": "Mehsana",
  "03": "Rajkot",
  "04": "Bhavnagar",
  "05": "Surat",
  "06": "Vadodara",
  "07": "Nadiad (Kheda)",
  "08": "Palanpur (Banaskantha)",
  "09": "Himatnagar (Sabarkantha)",
  "10": "Jamnagar",
  "11": "Junagadh",
  "12": "Bhuj (Kutch)",
  "13": "Surendranagar",
  "14": "Amreli",
  "15": "Valsad",
  "16": "Bharuch",
  "17": "Godhra (Panchmahal)",
  "18": "Gandhinagar",
  "19": "Bardoli (Surat)",
  "20": "Dahod",
  "21": "Navsari",
  "22": "Rajpipla (Narmada)",
  "23": "Anand",
  "24": "Patan",
  "25": "Porbandar",
  "26": "Vyara (Tapi)",
  "27": "Ahmedabad East (Vastral)",
  "30": "Ahwa (Dang)",
  "31": "Modasa (Aravalli)",
  "32": "Veraval (Gir Somnath)",
  "33": "Botad",
  "34": "Chhota Udaipur",
  "35": "Lunawada (Mahisagar)",
  "36": "Morbi",
  "37": "Khambhalia (Devbhumi Dwarka)",
  "38": "Bavla (Ahmedabad Rural)",
};

export interface DlCheckResult {
  normalized: string;
  formatStatus: "morth-valid" | "legacy-short" | "invalid";
  stateCode?: string;
  stateName?: string;
  rtoCode?: string;
  rtoOffice?: string;
  issueYear?: number;
  serial?: string;
  summary: string;
  issues: string[];
}

export function validateIndianDlFormat(rawInput: string): DlCheckResult {
  const trimmed = rawInput.trim().toUpperCase();
  const compact = trimmed.replace(/[\s\-/]/g, "");

  if (!compact) {
    return {
      normalized: "",
      formatStatus: "invalid",
      summary: "No licence number entered",
      issues: ["Enter a driving licence number (e.g. GJ0120220014582)."],
    };
  }

  // Standard Indian MoRTH format: 2-letter state + 2-digit RTO + 4-digit year + 7-digit serial (15 chars)
  const morthMatch = compact.match(/^([A-Z]{2})(\d{2})(\d{4})(\d{7})$/);
  if (morthMatch) {
    const [, stateCode, rtoCode, yearStr, serial] = morthMatch;
    const stateName = INDIAN_STATE_CODES[stateCode];
    const issueYear = Number(yearStr);
    const currentYear = new Date().getFullYear();
    const rtoNum = Number(rtoCode);
    const issues: string[] = [];

    if (!stateName) {
      issues.push(`Unknown state/UT code "${stateCode}".`);
    }
    if (rtoNum < 1 || rtoNum > 99) {
      issues.push(`Invalid RTO code "${rtoCode}".`);
    }
    if (issueYear < 1970 || issueYear > currentYear) {
      issues.push(`Issue year ${issueYear} must be between 1970 and ${currentYear}.`);
    }

    const rtoOffice = stateCode === "GJ" ? GUJARAT_RTO_CODES[rtoCode] : undefined;
    const normalized = `${stateCode}${rtoCode} ${yearStr}${serial}`;

    if (issues.length > 0) {
      return {
        normalized,
        formatStatus: "invalid",
        stateCode,
        stateName,
        rtoCode,
        rtoOffice,
        issueYear,
        serial,
        summary: "Format matches length but contains invalid fields",
        issues,
      };
    }

    return {
      normalized,
      formatStatus: "morth-valid",
      stateCode,
      stateName,
      rtoCode,
      rtoOffice,
      issueYear,
      serial,
      summary: rtoOffice
        ? `Valid MoRTH format · ${stateName} (${rtoOffice} RTO)`
        : `Valid MoRTH format · ${stateName} RTO-${rtoCode}`,
      issues: [],
    };
  }

  // Legacy short demo format (e.g. DL-88213 in seed.ts)
  if (/^[A-Z]{2}-?\d{4,8}$/.test(trimmed)) {
    const code = trimmed.slice(0, 2);
    return {
      normalized: trimmed,
      formatStatus: "legacy-short",
      stateCode: code,
      stateName: INDIAN_STATE_CODES[code],
      summary: "Legacy / short registry format — verify manually on Parivahan",
      issues: ["Does not follow full 15-character MoRTH format (SSRRYYYYNNNNNNN)."],
    };
  }

  return {
    normalized: trimmed,
    formatStatus: "invalid",
    summary: "Invalid Indian DL format",
    issues: ["Expected format: GJ0120220014582 (State + RTO + Year + 7-digit serial)."],
  };
}

export const PARIVAHAN_STATUS_URL = "https://parivahan.gov.in/rcdlstatus/";
