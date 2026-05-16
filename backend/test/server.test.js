import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

import { createApp } from "../server.js";

async function withServer(app, fn) {
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

test("OPTIONS preflight reflects an allowed Casablanca origin", async () => {
  const app = createApp({
    logger: () => {},
    corsOrigin:
      "https://www.casagrandchennai.com,https://casagrandcasablanca.com",
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/projects/casagrand-casablanca/leads/salesforce`,
      {
        method: "OPTIONS",
        headers: {
          Origin: "https://casagrandcasablanca.com",
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "content-type",
        },
      },
    );

    assert.equal(response.status, 204);
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      "https://casagrandcasablanca.com",
    );
    assert.equal(
      response.headers.get("access-control-allow-methods"),
      "GET,POST,OPTIONS",
    );
  });
});

test("POST /api/projects/:projectKey/leads/salesforce sends Caladium leads", async () => {
  let capturedUrl = "";
  let capturedPayload = null;

  const app = createApp({
    fetchImpl: async (url, options) => {
      capturedUrl = url;
      capturedPayload = JSON.parse(options.body);

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
    logger: () => {},
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/projects/casagrand-caladium/leads/salesforce`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Ada Lovelace",
          email: "ada@example.com",
          phone: "9876543210",
          utm_source: "google",
          projectConfig: {
            salesforceProjectName: "CG Caladium",
            tertiarySource: "PLACEHOLDER_CALADIUM_TERTIARY_SOURCE",
            websiteId: "2",
          },
        }),
      },
    );

    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.success, true);
    assert.equal(result.projectKey, "casagrand-caladium");
    assert.match(capturedUrl, /\/LeadGen\?APIKey=/);
    assert.equal(
      capturedPayload.Project_Interested_Digital__c,
      "CG Caladium",
    );
    assert.equal(capturedPayload.Secondary_source__c, "Google");
  });
});

test("POST /api/projects/:projectKey/leads/salesforce returns 400 when project config is missing", async () => {
  const app = createApp({
    fetchImpl: async () => new Response("ok", { status: 200 }),
    logger: () => {},
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/projects/casagrand-caladium/leads/salesforce`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Ada Lovelace",
          email: "ada@example.com",
          phone: "9876543210",
        }),
      },
    );

    const result = await response.json();

    assert.equal(response.status, 400);
    assert.equal(result.success, false);
    assert.match(result.message, /project config/i);
  });
});

test("POST /api/projects/:projectKey/leads/salesforce returns 502 when Salesforce rejects a lead", async () => {
  const app = createApp({
    fetchImpl: async () =>
      new Response("nope", {
        status: 500,
        statusText: "Bad Gateway",
      }),
    logger: () => {},
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/projects/casagrand-caladium/leads/salesforce`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Ada Lovelace",
          email: "ada@example.com",
          phone: "9876543210",
          projectConfig: {
            salesforceProjectName: "CG Caladium",
            tertiarySource: "PLACEHOLDER_CALADIUM_TERTIARY_SOURCE",
          },
        }),
      },
    );

    const result = await response.json();

    assert.equal(response.status, 502);
    assert.equal(result.success, false);
  });
});

test("POST /api/salesforce keeps the legacy casagrand-v2 contract", async () => {
  let capturedPayload = null;

  const app = createApp({
    fetchImpl: async (_url, options) => {
      capturedPayload = JSON.parse(options.body);

      return new Response("ok", { status: 200 });
    },
    logger: () => {},
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/salesforce`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Ada Lovelace",
        email: "ada@example.com",
        phone: "9876543210",
        projectInterested: "Casagrand Flagship",
      }),
    });

    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.success, true);
    assert.equal(result.project, "CG Flagship");
    assert.equal(capturedPayload.Project_Interested_Digital__c, "CG Flagship");
  });
});
