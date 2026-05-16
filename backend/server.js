import express from "express";
import { pathToFileURL } from "node:url";
import { buildSalesforcePayload } from "./lib/salesforcePayload.js";
import { buildProjectLeadPayload } from "./lib/buildProjectLeadPayload.js";
import { resolveLeadProjectConfig } from "./lib/leadProjectConfigs.js";

const port = process.env.PORT || 3001;
const allowedOrigin = process.env.CORS_ORIGIN || "*";

const SALESFORCE_ENDPOINT =
  process.env.SALESFORCE_LEADGEN_URL ||
  "https://casagrandbuilderprivatelimited.my.salesforce-sites.com/services/apexrest/LeadGen";
const SALESFORCE_API_KEY =
  process.env.SALESFORCE_API_KEY || "3939204163726510";

function parseAllowedOrigins(corsOrigin) {
  if (!corsOrigin || corsOrigin === "*") {
    return { allowAll: true, origins: [] };
  }

  const origins = String(corsOrigin)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    allowAll: false,
    origins,
  };
}

function resolveCorsOrigin({ requestOrigin, corsOrigin }) {
  const allowed = parseAllowedOrigins(corsOrigin);

  if (allowed.allowAll) {
    return "*";
  }

  if (!requestOrigin) {
    return allowed.origins[0] || "";
  }

  return allowed.origins.includes(requestOrigin) ? requestOrigin : "";
}

function writeLog(logger, event, details = {}) {
  logger(
    JSON.stringify({
      ts: new Date().toISOString(),
      event,
      ...details,
    }),
  );
}

function attachRequestMeta(req, details = {}) {
  const requestId = crypto.randomUUID();
  const origin = req.get("origin") || "";
  const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "";

  return {
    requestId,
    origin,
    ip,
    ...details,
  };
}

async function pushLeadToSalesforce({
  built,
  requestId,
  fetchImpl,
  logger,
  logContext = {},
}) {
  try {
    const url = `${SALESFORCE_ENDPOINT}?APIKey=${SALESFORCE_API_KEY}`;
    const sfResponse = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(built.payload),
    });

    const responseText = await sfResponse.text();

    if (!sfResponse.ok) {
      writeLog(logger, "lead_push_failed", {
        requestId,
        status: sfResponse.status,
        statusText: sfResponse.statusText,
        responseText,
        project: built.meta.project,
        ...logContext,
      });
      return {
        status: 502,
        body: {
          success: false,
          message: "Salesforce rejected the lead. Please try again.",
        },
      };
    }

    writeLog(logger, "lead_push_succeeded", {
      requestId,
      project: built.meta.project,
      secondarySource: built.meta.secondarySource,
      tertiarySource: built.meta.tertiarySource,
      ...logContext,
    });

    return {
      status: 200,
      body: {
        success: true,
        message: "Lead successfully pushed to CRM",
        ...built.meta,
      },
    };
  } catch (error) {
    writeLog(logger, "lead_push_error", {
      requestId,
      message: error.message || "Internal server error",
      stack: error.stack || "",
      ...logContext,
    });
    return {
      status: 500,
      body: {
        success: false,
        message: "Internal server error",
      },
    };
  }
}

export function createApp({
  fetchImpl = fetch,
  logger = console.log,
  corsOrigin = allowedOrigin,
} = {}) {
  const app = express();

  app.use((req, res, next) => {
    const requestOrigin = req.get("origin") || "";
    const resolvedOrigin = resolveCorsOrigin({
      requestOrigin,
      corsOrigin,
    });

    if (resolvedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", resolvedOrigin);
      res.setHeader("Vary", "Origin");
    }

    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      req.get("access-control-request-headers") ||
        "Content-Type, Authorization",
    );

    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }

    next();
  });
  app.use(express.json());

  app.get("/health", (_req, res) => {
    writeLog(logger, "health_check");
    res.json({ ok: true });
  });

  app.post("/api/salesforce", async (req, res) => {
    let built;
    const requestMeta = attachRequestMeta(req, {
      projectInterested: req.body?.projectInterested || "",
      hasFullName: Boolean(req.body?.fullName),
      hasEmail: Boolean(req.body?.email),
      hasPhone: Boolean(req.body?.phone),
    });

    writeLog(logger, "lead_request_received", requestMeta);

    try {
      built = buildSalesforcePayload(req.body || {});
    } catch (error) {
      writeLog(logger, "lead_request_invalid", {
        requestId: requestMeta.requestId,
        message: error.message || "Invalid request payload",
      });
      return res.status(400).json({
        success: false,
        message: error.message || "Invalid request payload",
      });
    }

    const result = await pushLeadToSalesforce({
      built,
      requestId: requestMeta.requestId,
      fetchImpl,
      logger,
    });

    return res.status(result.status).json(result.body);
  });

  app.post("/api/projects/:projectKey/leads/salesforce", async (req, res) => {
    const projectKey = req.params.projectKey;
    let built;

    const requestMeta = attachRequestMeta(req, {
      projectKey,
      hasFullName: Boolean(req.body?.fullName),
      hasEmail: Boolean(req.body?.email),
      hasPhone: Boolean(req.body?.phone),
    });

    writeLog(logger, "project_lead_request_received", requestMeta);

    try {
      const config = resolveLeadProjectConfig({
        projectKey,
        projectConfig: req.body?.projectConfig,
      });
      built = buildProjectLeadPayload({
        projectKey,
        config,
        body: req.body || {},
      });
    } catch (error) {
      writeLog(logger, "project_lead_request_invalid", {
        requestId: requestMeta.requestId,
        projectKey,
        message: error.message || "Invalid request payload",
      });
      return res.status(400).json({
        success: false,
        message: error.message || "Invalid request payload",
      });
    }

    const result = await pushLeadToSalesforce({
      built,
      requestId: requestMeta.requestId,
      fetchImpl,
      logger,
      logContext: { projectKey },
    });

    return res.status(result.status).json(result.body);
  });

  return app;
}

export function startServer() {
  const app = createApp();
  return app.listen(port, () => {
    writeLog(console.log, "server_started", { port, allowedOrigin });
  });
}

if (process.env.NODE_ENV !== "test") {
  startServer();
}

// const isDirectRun =
//   process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

// if (isDirectRun) {
//   const app = createApp();
//   app.listen(port, () => {
//     writeLog(console.log, "server_started", { port, allowedOrigin });
//   });
// }
