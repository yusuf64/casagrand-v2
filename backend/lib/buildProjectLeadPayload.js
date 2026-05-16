import { bucketSecondarySource } from "./salesforceProjectMap.js";

function splitName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "NA" };
  if (parts.length === 1) return { firstName: "", lastName: parts[0] };
  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

function normalizePhone(phone) {
  const raw = String(phone || "").trim();
  if (!raw) return "NA";
  if (raw.startsWith("+")) return raw;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "NA";
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

export function buildProjectLeadPayload({
  projectKey,
  config,
  body = {},
}) {
  const {
    fullName,
    email,
    phone,
    utm_source = "",
    utm_medium = "",
    utm_campaign = "",
    utm_content = "",
    utm_term = "",
    utm_placement = "",
    campaignid = "",
    adgroupid = "",
    gclid = "",
    preferredApartmentType = "",
    unitType = config.unitType || "Residential",
    budget = "",
    localityPreferred = "",
    messageWebsite = "",
    submission_url = "",
    initial_utm_url = "",
  } = body;

  if (!fullName || !email || !phone) {
    throw new Error("Missing required fields");
  }

  const project = config.salesforceProjectName;
  const tertiarySource = config.tertiarySource;
  const secondarySource = bucketSecondarySource(utm_source);
  const { firstName, lastName } = splitName(fullName);
  const sourceUrl = submission_url || initial_utm_url || "";

  return {
    payload: {
      FirstName: firstName,
      LastName: lastName || "NA",
      Company: lastName || "NA",
      Email: email,
      Project_Interested_Digital__c: project,
      LeadSource: config.leadSource || "Digital",
      Secondary_source__c: secondarySource,
      Tertiary_Source__c: tertiarySource,
      utm_campaign__c: utm_campaign || "NA",
      utm_content__c: utm_content || "NA",
      utm_medium__c: utm_medium || "NA",
      utm_source__c: utm_source || "Organic",
      utm_term__c: utm_term || "NA",
      UnitType: unitType || "Residential",
      Budget__c: budget || "",
      Locality_Preferred__c: localityPreferred || "",
      Preferred_Apartment_Type__c: preferredApartmentType || "",
      Message_website__c: messageWebsite || "",
      MobilePhone: normalizePhone(phone),
      GCLID__c: gclid || "",
      website_id: config.websiteId || "2",
      srd: "",
      Source_URL__c: sourceUrl,
      utm_placement: utm_placement || "NA",
      campaignid: campaignid || "NA",
      adgroupid: adgroupid || "NA",
    },
    meta: {
      projectKey,
      project,
      secondarySource,
      tertiarySource,
    },
  };
}
