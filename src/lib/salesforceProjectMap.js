// Maps a project's display name (used in the UI / lead form) to the exact
// project label expected by Salesforce.
//
// Source of truth: "Project Salesforce Name.xlsx"
//
// Lead Tagging Format (per the same sheet):
//   - Project Interested  -> SF name (e.g. "CG Flagship")
//   - Primary Source      -> "Digital"
//   - Secondary Source    -> utm_source bucketed (Organic / Google / Facebook / Instagram / ...)
//   - Tertiary Source     -> "<SF name> - ALL CHN Projects"
//
// For the generic "Banner Form" (header/footer/sticky/general enquiry forms),
// the project is sent as "ALL CHN Projects".

export const PROJECT_NAME_TO_SF = {
  "Casagrand Flagship": "CG Flagship",
  "Casagrand Southbrooke": "Cg Southbrooke",
  "Casagrand Avenuepark": "CG Avenue Park",
  "Casagrand Avenue Park": "CG Avenue Park",
  "Casagrand Massimo": "CG Massimo",
  "Casagrand Elysium": "CG Elysium",
  "Casagrand Primrose": "CG Primrose",
  "Casagrand Madelyn": "CG Madelyn",
  "Casagrand Suncity": "CG Suncity",
  "Casagrand Aria": "CG Aria",
  "Casagrand HolaChennai": "CG Hola Chennai",
  "Casagrand Hola Chennai": "CG Hola Chennai",
  "Casagrand Osaka": "CG Osaka",
  "Casagrand OSAKA": "CG Osaka",
  "Casagrand Firstcity": "CG First City",
  "Casagrand First City": "CG First City",
  "Casagrand Jarvis": "CG Jarvis",
  "Casagrand Cloud9": "CG Cloud 9",
  "Casagrand Cloud 9": "CG Cloud 9",
  "Casagrand Majestica": "Cg Majestica",
};

export const BANNER_FORM_SF = "ALL CHN Projects";

// Resolve any incoming project label (display name, project key, or free text)
// to the Salesforce project name. Falls back to the Banner Form value when
// nothing matches, so generic enquiries (Header/Footer/Sticky/Hero) still flow.
export function resolveSalesforceProjectName(input) {
  if (!input || typeof input !== "string") return BANNER_FORM_SF;

  const trimmed = input.trim();
  if (PROJECT_NAME_TO_SF[trimmed]) return PROJECT_NAME_TO_SF[trimmed];

  const lower = trimmed.toLowerCase();
  for (const [name, sf] of Object.entries(PROJECT_NAME_TO_SF)) {
    if (name.toLowerCase() === lower) return sf;
  }

  // Loose match: e.g. "Casagrand Flagship - Whitefield" still maps to CG Flagship
  for (const [name, sf] of Object.entries(PROJECT_NAME_TO_SF)) {
    if (lower.includes(name.toLowerCase())) return sf;
  }

  // Allow callers to pass just the project key like "Flagship" / "OSAKA"
  for (const [name, sf] of Object.entries(PROJECT_NAME_TO_SF)) {
    const key = name.replace(/^Casagrand\s+/i, "").toLowerCase();
    if (lower === key) return sf;
  }

  return BANNER_FORM_SF;
}

// Bucket utm_source values into the Secondary Source values Salesforce expects.
// Falls through to the raw utm_source if it's a known platform name we
// haven't enumerated, and to "Organic" when there is no source at all.
export function bucketSecondarySource(utm_source) {
  if (!utm_source) return "Organic";
  const s = String(utm_source).toLowerCase();
  if (s.includes("google")) return "Google";
  if (s.includes("facebook") || s === "fb") return "Facebook";
  if (s.includes("instagram") || s === "ig") return "Instagram";
  if (s.includes("linkedin")) return "LinkedIn";
  if (s.includes("youtube")) return "YouTube";
  if (s === "direct" || s === "(direct)") return "Direct";
  return utm_source;
}

// Build the "<SF name> - ALL CHN Projects" tertiary source value, with the
// banner form short-circuit so we don't end up with "ALL CHN Projects - ALL CHN Projects".
export function buildTertiarySource(sfProjectName) {
  if (!sfProjectName || sfProjectName === BANNER_FORM_SF) return BANNER_FORM_SF;
  return `${sfProjectName} - ALL CHN Projects`;
}
