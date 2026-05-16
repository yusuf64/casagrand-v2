import test from "node:test";
import assert from "node:assert/strict";

import { buildProjectLeadPayload } from "../lib/buildProjectLeadPayload.js";
import { resolveLeadProjectConfig } from "../lib/leadProjectConfigs.js";

test("buildProjectLeadPayload builds a Salesforce payload from frontend project config", () => {
  const config = {
    salesforceProjectName: "CG Caladium",
    tertiarySource: "PLACEHOLDER_CALADIUM_TERTIARY_SOURCE",
    websiteId: "42",
    leadSource: "Digital",
    unitType: "Residential",
  };

  const built = buildProjectLeadPayload({
    projectKey: "casagrand-caladium",
    config,
    body: {
      fullName: "Ada Lovelace",
      email: "ada@example.com",
      phone: "98765 43210",
      submission_url: "https://caladium.example.com/?utm_source=google",
      utm_source: "google",
    },
  });

  assert.equal(built.meta.projectKey, "casagrand-caladium");
  assert.equal(built.meta.project, "CG Caladium");
  assert.equal(
    built.meta.tertiarySource,
    "PLACEHOLDER_CALADIUM_TERTIARY_SOURCE",
  );
  assert.equal(built.payload.FirstName, "Ada");
  assert.equal(built.payload.LastName, "Lovelace");
  assert.equal(
    built.payload.Project_Interested_Digital__c,
    "CG Caladium",
  );
  assert.equal(built.payload.Secondary_source__c, "Google");
  assert.equal(
    built.payload.Tertiary_Source__c,
    "PLACEHOLDER_CALADIUM_TERTIARY_SOURCE",
  );
  assert.equal(built.payload.MobilePhone, "+919876543210");
  assert.equal(built.payload.Source_URL__c, "https://caladium.example.com/?utm_source=google");
  assert.equal(built.payload.website_id, "42");
  assert.equal(built.payload.utm_medium__c, "NA");
  assert.equal(built.payload.utm_source__c, "google");
});

test("buildProjectLeadPayload throws when required fields are missing", () => {
  const config = {
    salesforceProjectName: "CG Caladium",
    tertiarySource: "PLACEHOLDER_CALADIUM_TERTIARY_SOURCE",
  };

  assert.throws(
    () =>
      buildProjectLeadPayload({
        projectKey: "casagrand-caladium",
        config,
        body: {
          fullName: "Ada Lovelace",
          email: "",
          phone: "9876543210",
        },
      }),
    /Missing required fields/,
  );
});

test("buildProjectLeadPayload falls back to Organic and NA values", () => {
  const config = {
    salesforceProjectName: "CG Caladium",
    tertiarySource: "PLACEHOLDER_CALADIUM_TERTIARY_SOURCE",
  };
  const built = buildProjectLeadPayload({
    projectKey: "casagrand-caladium",
    config,
    body: {
      fullName: "Prince",
      email: "prince@example.com",
      phone: "+14155550123",
      initial_utm_url: "https://caladium.example.com/landing",
    },
  });

  assert.equal(built.payload.FirstName, "");
  assert.equal(built.payload.LastName, "Prince");
  assert.equal(built.payload.Secondary_source__c, "Organic");
  assert.equal(built.payload.utm_source__c, "Organic");
  assert.equal(built.payload.utm_campaign__c, "NA");
  assert.equal(built.payload.utm_term__c, "NA");
  assert.equal(built.payload.Source_URL__c, "https://caladium.example.com/landing");
  assert.equal(built.payload.MobilePhone, "+14155550123");
});

test("resolveLeadProjectConfig accepts frontend-supplied project config", () => {
  const config = resolveLeadProjectConfig({
    projectKey: "casagrand-caladium",
    projectConfig: {
      salesforceProjectName: "CG Caladium",
      tertiarySource: "CG Caladium - ALL PUNE Projects",
      websiteId: "7",
      leadSource: "Digital",
      unitType: "Residential",
    },
  });

  assert.deepEqual(config, {
    projectKey: "casagrand-caladium",
    salesforceProjectName: "CG Caladium",
    tertiarySource: "CG Caladium - ALL PUNE Projects",
    websiteId: "7",
    leadSource: "Digital",
    unitType: "Residential",
  });
});
