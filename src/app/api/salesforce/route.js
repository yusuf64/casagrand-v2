import { NextResponse } from "next/server";
import {
  resolveSalesforceProjectName,
  bucketSecondarySource,
  buildTertiarySource,
} from "@/lib/salesforceProjectMap";

// Production Salesforce LeadGen endpoint (matches the PHP integration on the
// main casagrand.co.in WordPress site). Override via env vars when needed
// (e.g. point to the sandbox during QA).
const SALESFORCE_ENDPOINT =
  process.env.SALESFORCE_LEADGEN_URL ||
  "https://casagrandbuilderprivatelimited.my.salesforce-sites.com/services/apexrest/LeadGen";
const SALESFORCE_API_KEY =
  process.env.SALESFORCE_API_KEY || "3939204163726510";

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
  // Default to India country code, matching the existing site behaviour.
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      fullName,
      email,
      phone,
      projectInterested,
      // UTM / attribution
      utm_source = "",
      utm_medium = "",
      utm_campaign = "",
      utm_content = "",
      utm_term = "",
      utm_placement = "",
      campaignid = "",
      adgroupid = "",
      gclid = "",

      // Optional lead detail fields
      preferredApartmentType = "",
      unitType = "Residential",
      budget = "",
      localityPreferred = "",
      messageWebsite = "",

      // Page context
      submission_url = "",
      initial_utm_url = "",
    } = body || {};

    if (!fullName || !email || !phone) {
      return NextResponse.json(
        { success: false, message: "Missing required fields" },
        { status: 400 },
      );
    }

    const sfProjectName = resolveSalesforceProjectName(projectInterested);
    const secondarySource = bucketSecondarySource(utm_source);
    const tertiarySource = buildTertiarySource(sfProjectName);

    const { firstName, lastName } = splitName(fullName);
    const mobilePhone = normalizePhone(phone);
    const sourceUrl = submission_url || initial_utm_url || "";

    const salesforcePayload = {
      FirstName: firstName,
      LastName: lastName || "NA",
      // Salesforce Lead requires Company; mirror the PHP behaviour of
      // populating it with the last name when no company is collected.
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

      MobilePhone: mobilePhone,
      GCLID__c: gclid || "",
      website_id: "2",
      srd: "",
      Source_URL__c: sourceUrl,
      utm_placement: utm_placement || "NA",
      campaignid: campaignid || "NA",
      adgroupid: adgroupid || "NA",
    };

    const url = `${SALESFORCE_ENDPOINT}?APIKey=${SALESFORCE_API_KEY}`;

    const sfResponse = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(salesforcePayload),
    });

    const responseText = await sfResponse.text();

    if (!sfResponse.ok) {
      console.error(
        "[salesforce] Lead push failed:",
        sfResponse.status,
        sfResponse.statusText,
        responseText,
      );
      return NextResponse.json(
        {
          success: false,
          message: "Salesforce rejected the lead. Please try again.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Lead successfully pushed to CRM",
      project: sfProjectName,
      secondarySource,
      tertiarySource,
    });
  } catch (error) {
    console.error("[salesforce] API Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 },
    );
  }
}
