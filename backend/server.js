import cors from "cors";
import express from "express";
import { buildSalesforcePayload } from "./lib/salesforcePayload.js";

const app = express();
const port = process.env.PORT || 3001;
const allowedOrigin = process.env.CORS_ORIGIN || "*";

const SALESFORCE_ENDPOINT =
  process.env.SALESFORCE_LEADGEN_URL ||
  "https://casagrandbuilderprivatelimited.my.salesforce-sites.com/services/apexrest/LeadGen";
const SALESFORCE_API_KEY =
  process.env.SALESFORCE_API_KEY || "3939204163726510";

app.use(cors({ origin: '*' }));
app.use(express.json());

function log(event, details = {}) {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      event,
      ...details,
    }),
  );
}

app.get("/health", (_req, res) => {
  log("health_check");
  res.json({ ok: true });
});

app.post("/api/salesforce", async (req, res) => {
  let built;
  const requestId = crypto.randomUUID();
  const origin = req.get("origin") || "";
  const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "";

  log("lead_request_received", {
    requestId,
    origin,
    ip,
    projectInterested: req.body?.projectInterested || "",
    hasFullName: Boolean(req.body?.fullName),
    hasEmail: Boolean(req.body?.email),
    hasPhone: Boolean(req.body?.phone),
  });

  try {
    built = buildSalesforcePayload(req.body || {});
  } catch (error) {
    log("lead_request_invalid", {
      requestId,
      message: error.message || "Invalid request payload",
    });
    return res.status(400).json({
      success: false,
      message: error.message || "Invalid request payload",
    });
  }

  try {
    const url = `${SALESFORCE_ENDPOINT}?APIKey=${SALESFORCE_API_KEY}`;
    const sfResponse = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(built.payload),
    });

    const responseText = await sfResponse.text();

    if (!sfResponse.ok) {
      log("lead_push_failed", {
        requestId,
        status: sfResponse.status,
        statusText: sfResponse.statusText,
        responseText,
        project: built.meta.project,
      });
      return res.status(502).json({
        success: false,
        message: "Salesforce rejected the lead. Please try again.",
      });
    }

    log("lead_push_succeeded", {
      requestId,
      project: built.meta.project,
      secondarySource: built.meta.secondarySource,
      tertiarySource: built.meta.tertiarySource,
    });

    return res.json({
      success: true,
      message: "Lead successfully pushed to CRM",
      ...built.meta,
    });
  } catch (error) {
    log("lead_push_error", {
      requestId,
      message: error.message || "Internal server error",
      stack: error.stack || "",
    });
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

app.listen(port, () => {
  log("server_started", { port, allowedOrigin });
});
