import {
  resolveSalesforceProjectName,
  bucketSecondarySource,
  buildTertiarySource,
} from "@/lib/salesforceProjectMap";

const SALESFORCE_ENDPOINT =
  process.env.NEXT_PUBLIC_SALESFORCE_LEADGEN_URL ||
  "https://casagrandbuilderprivatelimited.my.salesforce-sites.com/services/apexrest/LeadGen";
const SALESFORCE_API_KEY =
  process.env.NEXT_PUBLIC_SALESFORCE_API_KEY || "3939204163726510";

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

function buildSalesforcePayload(body = {}) {
  const {
    fullName,
    email,
    phone,
    projectInterested,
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
    unitType = "Residential",
    budget = "",
    localityPreferred = "",
    messageWebsite = "",
    submission_url = "",
    initial_utm_url = "",
  } = body;

  if (!fullName || !email || !phone) {
    throw new Error("Missing required fields");
  }

  const sfProjectName = resolveSalesforceProjectName(projectInterested);
  const secondarySource = bucketSecondarySource(utm_source);
  const tertiarySource = buildTertiarySource(sfProjectName);
  const { firstName, lastName } = splitName(fullName);
  const sourceUrl = submission_url || initial_utm_url || "";

  return {
    payload: {
      FirstName: firstName,
      LastName: lastName || "NA",
      Company: lastName || "NA",
      Email: email,
      Project_Interested_Digital__c: sfProjectName,
      LeadSource: "Digital",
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
      website_id: "2",
      srd: "",
      Source_URL__c: sourceUrl,
      utm_placement: utm_placement || "NA",
      campaignid: campaignid || "NA",
      adgroupid: adgroupid || "NA",
    },
    meta: {
      project: sfProjectName,
      secondarySource,
      tertiarySource,
    },
  };
}

export async function submitSalesforceLead(body) {
  const { payload, meta } = buildSalesforcePayload(body);
  const url = `${SALESFORCE_ENDPOINT}?APIKey=${SALESFORCE_API_KEY}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(responseText || "Salesforce rejected the lead");
  }

  return {
    success: true,
    message: "Lead successfully pushed to CRM",
    ...meta,
  };
}
