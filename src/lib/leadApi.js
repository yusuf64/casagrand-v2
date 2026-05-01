export function getLeadApiUrl() {
  const configured = process.env.NEXT_PUBLIC_LEAD_API_URL || "https://api.casagrandchennai.com";
  if (!configured) return "/api/salesforce";
  const normalized = configured.replace(/\/+$/, "");
  // Allow either full endpoint URL or just a backend origin.
  if (normalized.endsWith("/api/salesforce")) return normalized;
  return `${normalized}/api/salesforce`;
}
